// 嘟嘟打電話辦事的後端。沒有設定 ANTHROPIC_API_KEY 時一律回 fallback，瀏覽器改用劇本和關鍵字。
// POST choose：阿嬤說的一句話，對到哪一個選項（也檢查有沒有講到緊急症狀）。
// POST callee：模型扮演電話那一頭（診所、藥局、店家、長照專線），只能用任務清單給的事實回答。
// POST summary：把電話內容整理成兩三句阿嬤聽得懂的話。
const Anthropic = require('@anthropic-ai/sdk').default;
const { handler } = require('./_lib');
const E = require('../errands');
const Flows = require('../agent-flows');

const MODEL = 'claude-haiku-5-5';
const client = process.env.ANTHROPIC_API_KEY ? new Anthropic() : null;
const langName = (l) => (l === 'en' ? 'English' : 'Traditional Chinese as spoken in Taiwan');

async function ask(system, messages, schema, maxTokens = 1500) {
  const res = await client.messages.create({
    model: MODEL,
    max_tokens: maxTokens,
    system,
    output_config: { effort: 'low', format: { type: 'json_schema', schema } },
    messages,
  });
  if (res.stop_reason !== 'end_turn') return null;
  const text = res.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  try { return JSON.parse(text); } catch (e) { return null; }
}

const str = (v, max) => typeof v === 'string' && v.trim() && v.length <= max;

async function choose({ question, options, utterance, lang }) {
  const system = `You help Dudu, a voice assistant for an older woman in Taiwan ("Grandma"), understand her reply.
Given the question Dudu asked, the numbered options and what Grandma said:
1. "option": the number of the option her words mean, or -1 if unclear or she is asking something else.
2. "red_flag": true if she describes chest pain or tightness, trouble breathing, slurred speech, one-sided weakness or numbness, fainting, or another emergency.
3. "say": one short warm spoken sentence in ${langName(lang)} acknowledging her (at most 22 Chinese characters or 18 English words). No medical advice. If option is -1, gently ask her to say it again.`;
  const prompt = `Question: ${question}\nOptions:\n${options.map((o, i) => `${i}. ${o}`).join('\n')}\nGrandma said: ${utterance}`;
  const out = await ask(system, [{ role: 'user', content: prompt }], {
    type: 'object',
    properties: { option: { type: 'integer' }, red_flag: { type: 'boolean' }, say: { type: 'string' } },
    required: ['option', 'red_flag', 'say'],
    additionalProperties: false,
  });
  if (!out) return null;
  return {
    option: Number.isInteger(out.option) && out.option >= -1 && out.option < options.length ? out.option : -1,
    red_flag: out.red_flag === true || Flows.redFlag(utterance),
    say: String(out.say || '').slice(0, 100),
  };
}

function calleeOf(task, call) {
  const t = E.ERRANDS[task];
  if (!t) return null;
  if (call === -1) return t.report || null;
  return t.calls[call] || null;
}

async function callee({ task, call, variant, history, lang }) {
  const c = calleeOf(task, call);
  const L = lang === 'en' ? 'en' : 'zh';
  const system = `You are role-playing ${c.persona} on a phone call. The caller is Dudu, an AI assistant phoning on behalf of an older woman, ${E.ELDER[L]}.
Stay in character as a real person on the phone. Use only these facts; if asked about anything they do not cover, say you are not sure or that it will be explained later. Never invent prices, times, rules or medical opinions beyond them.
Facts: ${E.factSheet(task, call, variant, L)}
Reply with one or two short spoken sentences, at most 45 Chinese characters or 35 English words, in ${langName(L)}. No emoji, no lists.`;
  const messages = history.map((h) => ({ role: h.who === 'agent' ? 'user' : 'assistant', content: h.text }));
  const out = await ask(system, messages, {
    type: 'object', properties: { reply: { type: 'string' } }, required: ['reply'], additionalProperties: false,
  });
  return out && str(out.reply, 400) ? { reply: out.reply.slice(0, 200) } : null;
}

async function summary({ task, calls, lang }) {
  const L = lang === 'en' ? 'en' : 'zh';
  const system = `You are Dudu, a voice assistant for an older woman in Taiwan. You just made phone calls for her. Tell her what you found out, in ${langName(L)}.
Rules: two or three short spoken sentences, at most 90 Chinese characters or 60 English words. Use plain words an 80-year-old understands. Keep every number, price, time and thing to bring exactly as the other side said it. Add nothing that was not said. Do not ask a question at the end; Dudu will ask next. No emoji, no lists.`;
  const text = calls.map((c, i) => `Call ${i + 1} with ${c.who}:\n` + c.lines.map((l) => `${l.who === 'agent' ? 'Dudu' : c.who}: ${l.text}`).join('\n')).join('\n\n');
  const out = await ask(system, [{ role: 'user', content: text }], {
    type: 'object', properties: { say: { type: 'string' } }, required: ['say'], additionalProperties: false,
  });
  return out && str(out.say, 600) ? { say: out.say.slice(0, 300) } : null;
}

function validHistory(h) {
  return Array.isArray(h) && h.length >= 1 && h.length <= 12 && h[0].who === 'agent' && h[h.length - 1].who === 'agent'
    && h.every((x, i) => x && (x.who === (i % 2 ? 'callee' : 'agent')) && str(x.text, 400));
}

module.exports = handler({
  async POST({ body }, reply) {
    const run = async (fn) => {
      if (!client) return reply(200, { fallback: true, reason: 'no model key' });
      try {
        const out = await fn();
        return reply(200, out || { fallback: true, reason: 'model gave no usable answer' });
      } catch (e) {
        console.error(e);
        return reply(200, { fallback: true, reason: 'model error' });
      }
    };

    if (body.action === 'choose') {
      const { question, options, utterance } = body;
      if (!str(question, 300) || !Array.isArray(options) || options.length < 2 || options.length > 6 || !options.every((o) => str(o, 80)) || !str(utterance, 300)) {
        return reply(400, { error: 'invalid question, options or utterance' });
      }
      return run(() => choose(body));
    }

    if (body.action === 'callee') {
      const { task, call, variant, history } = body;
      const c = calleeOf(task, call);
      if (!c || !Number.isInteger(variant) || variant < 0 || variant > 5 || !validHistory(history)) {
        return reply(400, { error: 'invalid task, call or history' });
      }
      return run(() => callee(body));
    }

    if (body.action === 'summary') {
      const { task, calls } = body;
      if (!E.ERRANDS[task] || !Array.isArray(calls) || calls.length < 1 || calls.length > 3
        || !calls.every((c) => c && str(c.who, 60) && Array.isArray(c.lines) && c.lines.length <= 12 && c.lines.every((l) => l && (l.who === 'agent' || l.who === 'callee') && str(l.text, 400)))) {
        return reply(400, { error: 'invalid task or calls' });
      }
      return run(() => summary(body));
    }

    return reply(400, { error: 'unknown action' });
  },
  async GET(_, reply) {
    reply(200, { model: client ? MODEL : null });
  },
});
