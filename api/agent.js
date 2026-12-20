// 嘟嘟的後端。
// POST understand：把長輩說的一句話對到這一題的選項，再寫一句簡短的回應。模型只做這件事，不下醫療判斷。
// POST log：對話結束，後端照門檻卡重新判斷一次（不信任瀏覽器送來的結果），存進資料庫。
// GET：最近的對話紀錄。
// 沒有設定 ANTHROPIC_API_KEY 的時候，understand 回 fallback，瀏覽器改用關鍵字比對。
const Anthropic = require('@anthropic-ai/sdk').default;
const { db, handler } = require('./_lib');
const Flows = require('../agent-flows');

const MODEL = 'claude-haiku-5-5';
const client = process.env.ANTHROPIC_API_KEY ? new Anthropic() : null;

const SYSTEM = `You are the voice of a small helper built into an older adult's home devices (a blood pressure monitor, a pill box, a phone). You are talking with Grandma, an older woman in Taiwan.

Each request gives you one question the device just asked her, the numbered answer options, and what she said. Your job:
1. Decide which option her words mean. Use -1 if her words do not clearly match any option, or if she is asking something else.
2. Set red_flag to true if anything she said describes chest pain or tightness, trouble breathing, slurred speech, weakness or numbness on one side, fainting, or another sign of an emergency, even if it does not answer the question.
3. Write "say": one short, warm spoken sentence that acknowledges what she said, in the language given. At most 25 Chinese characters, or 20 English words.

Rules for "say":
- Never give medical advice, never diagnose, never tell her to take more or fewer pills, never say whether a number is dangerous. Another part of the system decides all of that.
- Do not ask the next question; the device will ask it.
- If option is -1, gently ask her to say it again in simple words.
- Plain spoken Mandarin as used in Taiwan, Traditional characters, no emoji, no lists.`;

const SCHEMA = {
  type: 'object',
  properties: {
    option: { type: 'integer' },
    red_flag: { type: 'boolean' },
    say: { type: 'string' },
  },
  required: ['option', 'red_flag', 'say'],
  additionalProperties: false,
};

async function understand({ flow, step, utterance, lang }) {
  const s = Flows.stepOf(flow, step);
  const f = Flows.FLOWS[flow];
  const L = lang === 'en' ? 'en' : 'zh';
  const asked = s.ask ? s.ask[L] : f.timeline[f.timeline.length - 1].say[L];
  const options = s.opts.map((o, i) => `${i}. ${o[L]}`).join('\n');
  const prompt = `Language for "say": ${L === 'en' ? 'English' : 'Traditional Chinese (Taiwan)'}\nQuestion the device asked: ${asked}\nOptions:\n${options}\nWhat Grandma said: ${utterance}`;

  const res = await client.messages.create({
    model: MODEL,
    max_tokens: 2000,
    system: SYSTEM,
    output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
    messages: [{ role: 'user', content: prompt }],
  });
  if (res.stop_reason !== 'end_turn') return null;
  const text = res.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  let out;
  try { out = JSON.parse(text); } catch (e) { return null; }
  const option = Number.isInteger(out.option) && out.option >= -1 && out.option < s.opts.length ? out.option : -1;
  return {
    option,
    red_flag: out.red_flag === true || Flows.redFlag(utterance),
    say: String(out.say || '').slice(0, 120),
    usage: { input: res.usage.input_tokens, output: res.usage.output_tokens },
  };
}

module.exports = handler({
  async POST({ body }, reply) {
    if (body.action === 'understand') {
      const { flow, step, utterance } = body;
      if (!Flows.stepOf(flow, step) || typeof utterance !== 'string' || !utterance.trim() || utterance.length > 300) {
        return reply(400, { error: 'invalid flow, step or utterance' });
      }
      if (!client) return reply(200, { fallback: true, reason: 'no model key' });
      try {
        const out = await understand(body);
        if (!out) return reply(200, { fallback: true, reason: 'model gave no usable answer' });
        return reply(200, out);
      } catch (e) {
        console.error(e);
        return reply(200, { fallback: true, reason: 'model error' });
      }
    }

    if (body.action === 'log') {
      const { flow, answers, turns, model_turns } = body;
      if (!Flows.validAnswers(flow, answers)) return reply(400, { error: 'invalid flow or answers' });
      const said = answers.red ? String(answers.said || '').slice(0, 120) : undefined;
      const clean = { ...answers, said };
      const d = Flows.decide(flow, clean);
      const [row] = await db('agent_events', {
        method: 'POST',
        body: {
          flow,
          answers: clean,
          red_flag: !!d.red,
          zone: d.z,
          notified: d.to,
          family_message: d.family ? d.family.zh : null,
          hospital_message: d.hospital ? d.hospital.zh : null,
          record: d.record ? d.record.zh : '',
          turns: Number.isInteger(turns) ? Math.min(turns, 50) : 0,
          model_turns: Number.isInteger(model_turns) ? Math.min(model_turns, 50) : 0,
        },
      });
      return reply(201, { decision: d, id: row.id });
    }

    return reply(400, { error: 'unknown action' });
  },

  async GET(_, reply) {
    const rows = await db('agent_events?select=id,created_at,flow,zone,notified,red_flag,family_message,hospital_message,record,turns,model_turns&order=created_at.desc&limit=20');
    reply(200, { events: rows, model: client ? MODEL : null });
  },
});
