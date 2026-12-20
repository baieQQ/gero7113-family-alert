// 首頁的展示（量測之後嘟嘟接手）和延伸頁的展示（嘟嘟替阿嬤打電話、阿嬤交代別的事）。
// 流程和要通知誰來自 agent-flows.js（醫師的門檻卡）和 errands.js（任務清單）；模型只負責聽懂、扮演電話那一頭、整理摘要。
(function () {
  var F = window.AgentFlows, E = window.Errands, t = I18N.t, P = I18N.pick;
  var G = { sound: true, active: null, model: null };
  var ZONE = { g: { zh: '範圍內', en: 'In range' }, y: { zh: '要注意', en: 'Watch' }, r: { zh: '要處理', en: 'Act now' } };
  var SEAL = { g: { zh: '不用<br>處理', en: 'No<br>action' }, y: { zh: '先<br>觀察', en: 'Keep<br>watching' }, r: { zh: '要<br>處理', en: 'Act<br>now' } };
  var NUM = { phone: '0937-xxx-xxx', daughter: '0912-xxx-xxx', son: '0928-xxx-xxx', clinic: '06-2xx-xxxx', pharmacy: '06-2xx-xxxx', ac: '06-2xx-xxxx', care: '1966', scam: '0928-xxx-xxx', report: '165' };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function Abort() {}
  var later = function (hhmm, mins) { var p = hhmm.split(':').map(Number), m = p[0] * 60 + p[1] + mins; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
  var R = function (fn) { if (window.Robot) try { fn(window.Robot); } catch (e) {} };

  // ---- 聲音：嘟嘟和電話那一頭用不同音高 ----
  function voiceFor(lang) {
    var vs = (window.speechSynthesis && speechSynthesis.getVoices()) || [];
    var want = lang === 'en' ? /^en[-_](US|GB)/i : /^zh[-_](TW|Hant)/i;
    return vs.find(function (v) { return want.test(v.lang); }) || vs.find(function (v) { return v.lang.indexOf(lang === 'en' ? 'en' : 'zh') === 0; }) || null;
  }
  function speakRaw(text, kind, robot) {
    return new Promise(function (resolve) {
      if (!G.sound || !window.speechSynthesis || !window.SpeechSynthesisUtterance) return setTimeout(resolve, 450 + Math.min(text.length, 60) * 12);
      speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(text);
      u.lang = I18N.lang === 'en' ? 'en-US' : 'zh-TW';
      var v = voiceFor(I18N.lang); if (v) u.voice = v;
      u.rate = I18N.lang === 'en' ? 0.98 : 0.95;
      u.pitch = kind === 'callee' ? 0.75 : kind === 'family' ? 0.9 : 1.2;
      var cap = setTimeout(done, 1500 + text.length * 260);
      function done() { clearTimeout(cap); if (robot) R(function (r) { r.setTalking(false); }); resolve(); }
      u.onend = u.onerror = done;
      if (robot) R(function (r) { r.setTalking(true); });
      speechSynthesis.speak(u);
    });
  }

  function post(url, body) {
    return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.ok ? r.json() : { fallback: true }; })
      .catch(function () { return { fallback: true }; });
  }

  // ---- 一個展示區 ----
  function Stage(root, opt) {
    var q = function (s) { return root.querySelector(s); };
    var st = { run: 0, pending: null, robot: !!opt.robot };
    var my = 0;
    function alive(token) { if (token !== st.run) throw new Abort(); }

    function speak(text, kind, token) {
      var useRobot = st.robot && kind === 'agent';
      return speakRaw(text, kind, useRobot).then(function () { alive(token); });
    }
    function pause(ms, token) { return new Promise(function (r) { setTimeout(r, ms); }).then(function () { alive(token); }); }

    // 畫面
    function addLine(box, kind, who, text) {
      var el = document.createElement('div');
      el.className = 'line ' + kind;
      el.innerHTML = (who ? '<span class="who">' + esc(who) + '</span>' : '') + (kind === 'sys' ? esc(text) : '<p class="said">' + esc(text) + '</p>');
      box.appendChild(el); box.scrollTop = box.scrollHeight;
    }
    var line = function (kind, who, text) { addLine(q('.lines'), kind, who, text); };
    var cline = function (kind, who, text) { addLine(q('.clines'), kind, who, text); };
    function clock(v) { var c = q('.clock'); if (c) c.textContent = v; return v; }
    function now() { var c = q('.clock'); return c ? c.textContent : ''; }
    function step(text, src) {
      var li = document.createElement('li');
      li.innerHTML = (now() && now() !== '--:--' ? '<span class="t">' + esc(now()) + '</span>' : '') + esc(text) + (src ? '<span class="src">' + esc(src) + '</span>' : '');
      q('.steps').appendChild(li);
    }
    function robot(s, label) {
      if (!st.robot) return;
      R(function (r) { r.setState(s); });
      var el = q('.rstate'); if (el) el.textContent = label || '';
    }
    function dev(id, text, hot) {
      var el = q('[data-dev="' + id + '"]'); if (!el) return;
      el.textContent = text; el.classList.toggle('hot', !!hot);
    }
    function phone(state, name, number) {
      var box = q('.callee');
      box.classList.toggle('ring', state === 'dial' || state === 'ring');
      box.classList.toggle('talking', state === 'talk');
      if (name != null) { q('.cname').textContent = name; q('.cnum').textContent = number || ''; q('.clines').innerHTML = ''; }
      q('.cstate').textContent = { idle: t('待機', 'Idle'), dial: t('撥號中', 'Dialling'), ring: t('來電', 'Ringing'), talk: t('通話中', 'On the call'), end: t('已掛斷', 'Ended') }[state];
    }
    function src(text) { q('.csrc').textContent = text || ''; }
    function agentSay(text, token) {
      line('agent', t('嘟嘟', 'Dudu'), text);
      robot('idle', t('嘟嘟在說話', 'Dudu is talking'));
      return speak(text, 'agent', token);
    }

    // 等回應：阿嬤那邊（選項、打字、講話、按鈕）或電話那一頭的按鈕，誰先來就用誰
    function wait(cfg) {
      return new Promise(function (resolve, reject) {
        st.pending = { resolve: function (v) { hide(); resolve(v); }, reject: reject };
        var ans = q('.answer');
        q('.chips').innerHTML = ''; q('.btns').innerHTML = ''; q('.cbtns').innerHTML = '';
        var any = false;
        (cfg.opts || []).forEach(function (o, i) {
          var b = document.createElement('button');
          b.type = 'button'; b.className = 'pick'; b.setAttribute('aria-pressed', 'false');
          b.innerHTML = '<span class="box"></span><span class="word">' + esc(P(o)) + '</span>';
          b.onclick = function () { st.pending.resolve({ kind: 'opt', v: i, text: P(o) }); };
          q('.chips').appendChild(b); any = true;
        });
        (cfg.btns || []).forEach(function (bt) {
          var b = document.createElement('button');
          b.type = 'button'; b.className = 'act' + (bt.alt ? ' alt' : ''); b.textContent = bt.label;
          b.onclick = function () { st.pending.resolve({ kind: 'btn', id: bt.id, text: bt.label }); };
          q('.btns').appendChild(b); any = true;
        });
        (cfg.cbtns || []).forEach(function (bt) {
          var b = document.createElement('button');
          b.type = 'button'; b.className = 'act' + (bt.alt ? ' alt' : ''); b.textContent = bt.label;
          b.onclick = function () { st.pending.resolve({ kind: 'cbtn', id: bt.id, text: bt.label }); };
          q('.cbtns').appendChild(b);
        });
        q('.freeform').style.display = cfg.free ? '' : 'none';
        ans.hidden = !(any || cfg.free);
        q('.hint').textContent = cfg.hint || '';
        if (cfg.free) { q('.say').value = ''; robot('listen', t('嘟嘟在聽', 'Dudu is listening')); }
      });
    }
    function hide() { st.pending = null; q('.answer').hidden = true; q('.cbtns').innerHTML = ''; stopMic(); }
    function sendText() { var v = q('.say').value.trim(); if (v && st.pending) st.pending.resolve({ kind: 'text', text: v }); }
    q('.send').onclick = sendText;
    q('.say').addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing) sendText(); });

    var Rec = window.SpeechRecognition || window.webkitSpeechRecognition, rec = null;
    if (!Rec) q('.mic').style.display = 'none';
    function stopMic() { if (rec) { try { rec.abort(); } catch (e) {} rec = null; } q('.mic').setAttribute('aria-pressed', 'false'); }
    q('.mic').onclick = function () {
      if (rec) return stopMic();
      if (window.speechSynthesis) speechSynthesis.cancel();
      rec = new Rec(); rec.lang = I18N.lang === 'en' ? 'en-US' : 'zh-TW'; rec.interimResults = true;
      q('.mic').setAttribute('aria-pressed', 'true'); q('.hint').textContent = t('在聽了，請說…', 'Listening…');
      rec.onresult = function (e) { var r = e.results[e.results.length - 1]; q('.say').value = r[0].transcript; if (r.isFinal) { stopMic(); sendText(); } };
      rec.onerror = function (e) { stopMic(); q('.hint').textContent = t('沒聽到聲音，可以再按一次，或用打字。', 'Nothing heard. Press again or type instead.') + (e.error === 'not-allowed' ? t('（瀏覽器沒有開麥克風權限）', ' (microphone permission is off)') : ''); };
      rec.onend = function () { if (rec) stopMic(); };
      try { rec.start(); } catch (e) { stopMic(); }
    };

    // ---- 模型：聽懂、扮演、整理；不行就用關鍵字和劇本 ----
    function understandFlow(flow, k, text) {
      return post('api/agent', { action: 'understand', flow: flow, step: k, utterance: text, lang: I18N.lang }).then(function (d) {
        if (d.fallback) return { option: F.matchLocal(flow, k, text), red_flag: F.redFlag(text), say: null, src: t('關鍵字', 'keywords') };
        return { option: d.option, red_flag: d.red_flag, say: d.say, src: 'Claude Haiku' };
      });
    }
    function choose(question, options, text, local) {
      return post('api/errand', { action: 'choose', question: question, options: options, utterance: text, lang: I18N.lang }).then(function (d) {
        if (d.fallback) return { option: local(text), red_flag: F.redFlag(text), say: null, src: t('關鍵字', 'keywords') };
        return { option: d.option, red_flag: d.red_flag, say: d.say, src: 'Claude Haiku' };
      });
    }
    function calleeTurn(task, call, variant, history, turn) {
      return post('api/errand', { action: 'callee', task: task, call: call, variant: variant, history: history, lang: I18N.lang }).then(function (d) {
        if (d.fallback || !d.reply) return { text: E.script(task, call, turn, variant, I18N.lang), model: false };
        return { text: d.reply, model: true };
      });
    }
    function summarize(task, calls, vs) {
      return post('api/errand', { action: 'summary', task: task, calls: calls, lang: I18N.lang }).then(function (d) {
        if (d.fallback || !d.say) return { text: E.summary(task, vs, I18N.lang), src: t('範本', 'template') };
        return { text: d.say, src: 'Claude Haiku' };
      });
    }

    // 嘟嘟打出去的一通電話
    async function outCall(token, o) {
      phone('dial', o.who, o.number);
      robot('call', t('嘟嘟打給 ', 'Dudu is calling ') + o.who);
      step(t('打給', 'Calls ') + o.who + (o.why ? t('：', ': ') + o.why : ''));
      cline('sys', null, t('嘟…嘟…', 'Ringing…'));
      await pause(900, token);
      phone('talk');
      var hist = (o.prior || []).slice(), shown = [];
      for (var i = 0; i < o.turns.length; i++) {
        var a = o.turns[i];
        hist.push({ who: 'agent', text: a }); shown.push({ who: 'agent', text: a });
        cline('agent', t('嘟嘟', 'Dudu'), a);
        await speak(a, 'agent', token);
        var r = await calleeTurn(o.task, o.call, o.variant, hist, (o.turn0 || 0) + i);
        alive(token);
        src(r.model ? t('電話那一頭：由 Claude Haiku 扮演', 'Other end: played by Claude Haiku') : t('電話那一頭：照劇本（沒有設定模型金鑰）', 'Other end: scripted (no model key set)'));
        hist.push({ who: 'callee', text: r.text }); shown.push({ who: 'callee', text: r.text });
        cline('callee', o.who, r.text);
        await speak(r.text, 'callee', token);
      }
      phone('end');
      robot('idle', '');
      return { who: o.who, lines: hist, shown: shown };
    }

    // 打給家人。第一位沒接就打第二位，兩位都沒接就留言
    async function callFamily(token, message) {
      for (var n = 0; n < E.FAMILY.length; n++) {
        var fam = E.FAMILY[n], name = P(fam.name);
        phone('ring', name, NUM[fam.id]);
        robot('call', t('嘟嘟打給 ', 'Dudu is calling ') + name);
        step(t('打給', 'Calls ') + name);
        cline('sys', null, t('嘟…嘟…', 'Ringing…'));
        var a = await wait({ cbtns: [{ id: 'pick', label: t('接起來', 'Answer') }, { id: 'miss', label: t('沒接', 'No answer'), alt: true }], hint: '' });
        alive(token);
        if (a.id === 'miss') { cline('sys', null, t('沒有人接', 'No answer')); step(name + t('沒接', ' did not answer')); continue; }
        phone('talk');
        var who = I18N.lang === 'en' ? (fam.id === 'son' ? 'A-wei' : 'Mei-ling') : (fam.id === 'son' ? '阿偉' : '美玲');
        var intro = t(who + '你好，我是照顧媽媽的嘟嘟。', 'Hi ' + who + ', this is Dudu, your mother’s helper. ') + toFamily(message);
        cline('agent', t('嘟嘟', 'Dudu'), intro);
        await speak(intro, 'agent', token);
        var opts = [t('我現在打給媽', 'I’ll call Mom now'), t('我今天回去一趟', 'I’ll go over today'), fam.id === 'son' ? t('我請美玲幫忙', 'I’ll ask Mei-ling') : t('我請阿偉幫忙', 'I’ll ask A-wei')];
        var r = await wait({ cbtns: opts.map(function (o, i) { return { id: 'r' + i, label: o, alt: i > 0 }; }) });
        alive(token);
        cline('callee', name, r.text);
        step(name + t('回覆：', ' replied: ') + r.text);
        var ok = t('好，我跟媽媽說。', 'Okay, I will tell her.');
        cline('agent', t('嘟嘟', 'Dudu'), ok);
        await speak(ok, 'agent', token);
        phone('end'); robot('idle', '');
        return { who: name, reply: r.text };
      }
      phone('end');
      step(t('兩位家人都沒接，留言並傳文字訊息，30 分鐘後再打', 'Neither answered: left a voicemail and a text, will try again in 30 minutes'));
      cline('sys', null, t('已留言、傳文字訊息', 'Voicemail and text sent'));
      robot('idle', '');
      return { who: null, reply: null };
    }

    function toFamily(m) { return I18N.lang === 'en' ? m.replace(/Grandma’s/g, 'Your mother’s').replace(/Grandma/g, 'Your mother').replace(/ Your mother/g, ' your mother') : m.replace(/阿嬤/g, '媽'); }
    function reset(text) {
      if (G.active && G.active !== st) G.active.abort();
      G.active = st;
      var token = ++st.run;
      if (st.pending) { st.pending.reject(new Abort()); st.pending = null; }
      if (window.speechSynthesis) speechSynthesis.cancel();
      hide();
      q('.lines').innerHTML = ''; q('.steps').innerHTML = ''; q('.result').innerHTML = '';
      phone('idle', t('沒有通話', 'No call'), ''); src('');
      ['bp', 'pill', 'phone'].forEach(function (d) { dev(d, '—'); });
      robot('idle', '');
      return token;
    }
    st.abort = function () {
      st.run++;
      if (st.pending) { st.pending.reject(new Abort()); st.pending = null; }
      hide(); R(function (r) { r.setTalking(false); });
    };

    function ruling(z, to, sealHtml) {
      var who = to.filter(function (w) { return w !== 'log'; });
      return '<div class="ruling"><p class="do">' + esc(who.length ? t('通知', 'Notify ') + who.map(function (w) { return P(F.WHO[w]); }).join(t('和', ' and ')) : t('不通知任何人，只記在回診紀錄', 'No one is notified. It goes into the clinic visit record only')) + '</p>'
        + '<div class="to">' + to.map(function (w) { return '<span class="' + w + '">' + esc(P(F.WHO[w])) + '</span>'; }).join('') + '</div>'
        + '<span class="seal ' + z + '">' + (sealHtml || P(SEAL[z])) + '</span></div>';
    }
    function card(title, body) { return '<div class="note msg"><h3>' + esc(title) + '</h3><p>' + esc(body) + '</p></div>'; }

    // ================= 一、量測之後 =================
    async function runFlow(flowId) {
      var token = reset();
      var f = F.FLOWS[flowId], A = {}, turns = 0, modelTurns = 0, lastAt = '';
      try {
        for (var i = 0; i < f.timeline.length; i++) {
          var ev = f.timeline[i];
          clock(ev.at);
          if (i === 0 && f.reading && f.reading.kind === 'bp') {
            var z = Rules.zoneOf(f.reading);
            dev('bp', f.reading.sys + ' / ' + f.reading.dia + t('（剛量）', ' (just now)'), z === 'r');
            step(t('血壓計回報 ', 'Monitor reports ') + f.reading.sys + ' / ' + f.reading.dia + t('，門檻卡：', '. Threshold card: ') + P(ZONE[z]), t('裝置', 'device'));
          }
          if (flowId === 'none' && i === 0) { dev('bp', t('今天還沒量', 'No reading yet today'), true); step(t('該量血壓了，還沒有紀錄', 'Measuring time and no reading yet'), t('裝置', 'device')); }
          if (flowId === 'pill' && i === 0) { dev('pill', t('早上那一格：還沒打開', 'Morning slot: still closed'), true); step(t('吃藥時間到，藥盒那一格亮燈，嘟嘟提醒', 'Pill time: the slot lights up and Dudu reminds her'), t('裝置', 'device')); }

          if (ev.call) {
            var tries = 0, picked = false;
            while (!picked) {
              step(tries ? t('30 分鐘後再打一次', 'Calls again 30 minutes later') : t('提醒之後還是沒動靜，嘟嘟打到阿嬤手機問原因', 'Still nothing after the reminder: Dudu calls her phone to ask why'));
              phone('dial', t('阿嬤的手機', 'Grandma’s phone'), NUM.phone);
              dev('phone', t('嘟嘟打來，響鈴中', 'Dudu calling, ringing'), true);
              robot('call', t('嘟嘟打給阿嬤', 'Dudu is calling Grandma'));
              var a = await wait({ btns: [{ id: 'pick', label: t('阿嬤接起來', 'Grandma answers') }, { id: 'miss', label: t('沒接', 'No answer'), alt: true }] });
              alive(token);
              if (a.id === 'pick') { picked = true; phone('talk'); dev('phone', t('通話中', 'On the call')); break; }
              cline('sys', null, t('沒有人接', 'No answer'));
              if (++tries >= 2) {
                step(t('打了兩次都沒接，次數到上限，換家人接手', 'Two missed calls: the limit is reached, family takes over'));
                dev('phone', t('兩通未接', 'Two missed calls'), true);
                A[f.noAnswer.k] = f.noAnswer.value;
                return finishFlow(token, flowId, A, turns, modelTurns);
              }
              clock(later(now(), 30));
            }
          }

          await agentSay(P(ev.say), token);
          if (ev.idle) {
            var nxt = f.timeline[i + 1];
            var doneBtn = flowId === 'pill' ? { id: 'did', label: t('阿嬤打開藥盒', 'Grandma opens the pill box'), alt: true } : flowId === 'none' ? { id: 'did', label: t('阿嬤去量了', 'Grandma measures'), alt: true } : null;
            var b = await wait({ btns: [{ id: 'skip', label: t('快轉到 ', 'Skip to ') + nxt.at }].concat(doneBtn ? [doneBtn] : []), hint: t('阿嬤沒有反應的話，時間往前走。', 'If Grandma does nothing, time moves on.') });
            alive(token);
            if (b.id === 'did') return finishDone(token, flowId);
            line('sys', null, P(ev.idle));
          }
        }

        for (var j = 0; j < f.steps.length; j++) {
          var s = f.steps[j];
          if (s.auto) {
            A[s.k] = s.auto.value;
            dev('pill', t('早上那一格：還沒打開', 'Morning slot: still closed'), true);
            step(P(s.auto.note), t('問裝置', 'from the device'));
            await pause(700, token);
            continue;
          }
          if (s.ask) await agentSay(P(s.ask), token);
          if (s.measure) {
            await wait({ btns: [{ id: 'skip', label: t('快轉到 ', 'Skip to ') + s.wait }] });
            alive(token);
            clock(s.wait);
            await agentSay(P(s.again), token);
            var m = await wait({ opts: s.opts, hint: t('選阿嬤再量到的數字（血壓計會自己回報）。', 'Pick the re-check reading (the monitor reports it by itself).') });
            alive(token);
            A.re = m.v;
            if (m.v < 3) { A.re_value = s.opts[m.v].zh; dev('bp', m.text + t('（再量）', ' (re-check)'), m.v === 2); }
            step(t('血壓計回報再量：', 'Monitor reports re-check: ') + m.text, t('裝置', 'device'));
            continue;
          }
          while (true) {
            var r = await wait({ opts: s.opts, free: true, hint: t('可以用講的、打字，或直接點選答案。', 'Speak, type, or tap an answer.') });
            alive(token);
            line('elder', t('阿嬤', 'Grandma'), r.text);
            turns++;
            var last = j === f.steps.length - 1;
            if (r.kind === 'opt') {
              A[s.k] = r.v; step(t('阿嬤點選：', 'Grandma tapped: ') + r.text, t('點選', 'tap'));
              if (!last) await agentSay(t('好，我知道了。', 'Okay, I understand.'), token);
              break;
            }
            robot('think', t('嘟嘟在想', 'Dudu is thinking'));
            var u = await understandFlow(flowId, s.k, r.text);
            alive(token);
            if (u.src === 'Claude Haiku') modelTurns++;
            if (u.red_flag) {
              step(t('聽到緊急狀況的描述，直接走緊急流程', 'Heard an urgent symptom: straight to the emergency route'), u.src);
              return finishFlow(token, flowId, { red: true, said: r.text }, turns, modelTurns);
            }
            if (u.option < 0) {
              step(t('聽不懂「', 'Could not match “') + r.text + t('」，請阿嬤再說一次', '”: asking again'), u.src);
              await agentSay((u.say || t('我沒有聽清楚。', 'I didn’t quite catch that.')) + t('你可以說：', ' You can say: ') + s.opts.map(P).join(t('、', ', ')) + t('。', '.'), token);
              continue;
            }
            A[s.k] = u.option;
            step(t('「', '“') + r.text + t('」→ ', '” → ') + P(s.opts[u.option]), u.src);
            if (u.say) await agentSay(u.say, token); else if (!last) await agentSay(t('好，我知道了。', 'Okay, I understand.'), token);
            break;
          }
        }
        if (q('.callee').classList.contains('talking')) { phone('end'); dev('phone', t('通話結束', 'Call ended')); }
        return finishFlow(token, flowId, A, turns, modelTurns);
      } catch (e) { if (!(e instanceof Abort)) throw e; }
    }

    // 阿嬤在提醒之後就自己做了
    async function finishDone(token, flowId) {
      var rec;
      if (flowId === 'pill') { dev('pill', t('早上那一格：08:12 打開了', 'Morning slot: opened at 08:12')); clock('08:12'); rec = t('08:12 早上那一格打開了，記錄已吃。', '08:12 the morning slot was opened; logged as taken.'); step(t('藥盒回報：早上那一格打開了', 'Pill box reports: the morning slot was opened'), t('裝置', 'device')); }
      else { dev('bp', t('128 / 82（提醒後量的）', '128 / 82 (after the reminder)')); clock('07:41'); rec = t('07:41 提醒後量了血壓 128 / 82，在範圍內。', '07:41 measured after the reminder: 128 / 82, in range.'); step(t('血壓計回報 128 / 82，門檻卡：範圍內', 'Monitor reports 128 / 82. Threshold card: in range'), t('裝置', 'device')); }
      R(function (r) { r.happy(); });
      await agentSay(t('好，收到了，謝謝阿嬤。', 'Got it. Thank you, Grandma.'), token).catch(function () {});
      q('.result').innerHTML = ruling('g', ['log']) + card(t('回診紀錄', 'Clinic visit record'), rec) + '<p class="saved">' + esc(t('阿嬤自己做了，嘟嘟不打電話、不通知任何人。', 'She did it herself, so Dudu makes no calls and tells no one.')) + '</p>';
    }

    async function finishFlow(token, flowId, A, turns, modelTurns) {
      try {
        var d = F.decide(flowId, A);
        hide();
        step(t('門檻卡判定：', 'Threshold card: ') + P(ZONE[d.z]) + t('，通知：', '. Notify: ') + d.to.map(function (w) { return P(F.WHO[w]); }).join(t('、', ', ')));
        var follow = !root.hasAttribute('data-follow') ? null : flowId === 'high' && d.z === 'r' && d.to.indexOf('hospital') < 0 ? 'clinic' : flowId === 'pill' && A.why === 1 ? 'pharmacy' : null;
        var familyMsg = d.family ? P(d.family) : null, done = null, famReply = null;

        if (d.to.indexOf('hospital') >= 0) {
          robot('alert', t('緊急：通知醫院和家人', 'Urgent: alerting hospital and family'));
          step(t('傳給醫院個管師', 'Message sent to the hospital case manager'));
        }
        if (follow) {
          var fx = E.ERRANDS[follow];
          await agentSay(P(fx.ask), token);
          var c = await askChoice(token, P(fx.ask), fx.choices, function (text) { var s = String(text); return /不用|不要|no\b/i.test(s) ? 2 : /女兒|美玲|daughter/i.test(s) ? 1 : /好|打|可以|yes|ok/i.test(s) ? 0 : -1; });
          if (c === 0) {
            var call = fx.calls[0], v = Math.floor(Math.random() * call.variants.length);
            var detailT = { zh: (A.re === 3 ? '休息後沒有再量' : '休息後再量是 ' + (A.re_value || '')) + (A.sym === 1 ? '，有一點頭痛頭暈' : '，沒有其他不舒服'),
              en: (A.re === 3 ? 'she did not re-measure after resting' : 'after resting it was ' + (A.re_value || '')) + (A.sym === 1 ? ', with some headache or dizziness' : ', with no other symptoms') };
            var detail = t((A.re === 3 ? '休息後沒有再量' : '休息後再量是 ' + (A.re_value || '')) + (A.sym === 1 ? '，有一點頭痛頭暈' : '，沒有其他不舒服'),
              (A.re === 3 ? 'she did not re-measure after resting' : 'after resting it was ' + (A.re_value || '')) + (A.sym === 1 ? ', with some headache or dizziness' : ', with no other symptoms'));
            var turnsTxt = call.turns.map(function (x) { return P(x).replace('{detail}', detail); });
            step(t('阿嬤同意，嘟嘟打出去', 'Grandma agreed, so Dudu makes the call'));
            var res = await outCall(token, { task: follow, call: 0, variant: v, who: P(call.who), number: NUM[follow], turns: turnsTxt });
            var sum = await summarize(follow, [{ who: res.who, lines: res.lines }], [v]);
            alive(token);
            step(t('整理通話內容給阿嬤', 'Sums up the call for Grandma'), sum.src);
            R(function (r) { r.happy(); });
            await agentSay(sum.text, token);
            done = { who: res.who, text: sum.text };
            var x = call.variants[v];
            // 已經替阿嬤打過電話，就把「建議先打給診所」換成實際辦好的事
            familyMsg = follow === 'clinic'
              ? t('阿嬤今天 07:34 量到血壓 164 / 96，' + detailT.zh + '，藥盒顯示早上的藥還沒吃。嘟嘟經阿嬤同意，幫她掛了王內科' + x.slot.zh + '，要帶' + x.bring.zh + '。需要有人陪她去。', 'Grandma’s blood pressure at 07:34 was 164 / 96; ' + detailT.en + ', and the pill box shows this morning’s pills were not taken. With her consent Dudu booked Wang Clinic for ' + x.slot.en + '; bring ' + x.bring.en + '. Someone should go with her.')
              : t('阿嬤說早上的藥吃完了。嘟嘟經她同意打給仁愛藥局，' + x.ready.zh + '會備好，請帶' + x.bring.zh + '去幫她拿。', 'Grandma says she has run out of her morning pills. With her consent Dudu called Ren-ai Pharmacy; the refill will be ready ' + x.ready.en + '. Please bring ' + x.bring.en + ' and collect it for her.');
          } else if (c === 1) {
            await agentSay(t('好，我先問你女兒，她說好我再打。', 'Okay, I will ask your daughter first and call once she agrees.'), token);
            familyMsg = (familyMsg ? familyMsg + ' ' : '') + t('阿嬤想先聽你的意見，要嘟嘟幫她' + (follow === 'clinic' ? '掛號' : '領藥') + '的話跟我說一聲。', 'Grandma wants your opinion first. Tell Dudu if you want it to ' + (follow === 'clinic' ? 'book the clinic' : 'arrange the refill') + '.');
          } else {
            await agentSay(t('好，那我先不打。', 'All right, I won’t call for now.'), token);
          }
        } else if (d.elder) {
          await agentSay(P(d.elder), token);
        }
        if (d.to.indexOf('family') >= 0 && familyMsg) {
          famReply = await callFamily(token, familyMsg);
        }
        render(d, familyMsg, done, famReply, null);
        robot('idle', '');
        post('api/agent', { action: 'log', flow: flowId, answers: A, turns: turns, model_turns: modelTurns }).then(function (res) {
          if (token === st.run) render(d, familyMsg, done, famReply, !!(res && res.decision));
        });
      } catch (e) { if (!(e instanceof Abort)) throw e; }
    }

    function render(d, familyMsg, done, famReply, saved) {
      var html = ruling(d.z, d.to);
      if (done) html += card(t('嘟嘟替阿嬤打的電話：', 'Call Dudu made for Grandma: ') + done.who, done.text);
      if (familyMsg) html += card(t('告訴家人的', 'What the family was told'), toFamily(familyMsg));
      if (famReply) html += card(t('家人的回覆', 'Family reply'), famReply.reply ? famReply.who + t('：', ': ') + famReply.reply : t('兩位都沒接，已留言和傳文字訊息。', 'Neither answered; voicemail and text sent.'));
      if (d.hospital) html += card(t('傳給醫院個管師', 'Message to the hospital case manager'), P(d.hospital));
      if (d.record) html += card(t('回診紀錄', 'Clinic visit record'), P(d.record));
      if (saved != null) html += '<p class="saved">' + esc(saved ? t('後端照門檻卡重新判斷一次，已存進資料庫。', 'The backend re-checked this against the threshold card and saved it.') : t('連不到後端，這次沒有存進資料庫。', 'Could not reach the backend; this run was not saved.')) + '</p>';
      q('.result').innerHTML = html;
    }

    // 問阿嬤一個選擇題：可以點、打字或講話
    async function askChoice(token, question, choices, local) {
      while (true) {
        var r = await wait({ opts: choices, free: true, hint: t('可以用講的、打字，或直接點選。', 'Speak, type, or tap.') });
        alive(token);
        line('elder', t('阿嬤', 'Grandma'), r.text);
        if (r.kind === 'opt') { step(t('阿嬤選：', 'Grandma chose: ') + r.text, t('點選', 'tap')); return r.v; }
        robot('think', t('嘟嘟在想', 'Dudu is thinking'));
        var u = await choose(question, choices.map(P), r.text, local);
        alive(token);
        if (u.red_flag) { step(t('聽到緊急狀況的描述', 'Heard an urgent symptom'), u.src); return 'red:' + r.text; }
        if (u.option >= 0) { step(t('「', '“') + r.text + t('」→ ', '” → ') + P(choices[u.option]), u.src); return u.option; }
        step(t('聽不懂「', 'Could not match “') + r.text + t('」，再問一次', '”: asking again'), u.src);
        await agentSay((u.say || t('我沒有聽清楚。', 'I didn’t quite catch that.')) + t('你可以說：', ' You can say: ') + choices.map(P).join(t('、', ', ')) + t('。', '.'), token);
      }
    }

    // ================= 四、交代別的事 =================
    async function runErrand() {
      var token = reset();
      try {
        var tasks = ['ac', 'care', 'scam'];
        await agentSay(t('阿嬤，有什麼要我幫忙的嗎？', 'Grandma, is there anything I can help with?'), token);
        var r = await wait({ opts: tasks.map(function (k) { return E.ERRANDS[k].said; }), free: true, hint: t('點一個，或用講的、打字說別的事。', 'Tap one, or speak or type something else.') });
        alive(token);
        line('elder', t('阿嬤', 'Grandma'), r.text);
        var task;
        if (r.kind === 'opt') { task = tasks[r.v]; step(t('阿嬤交代：', 'Grandma asks: ') + P(E.ERRANDS[task].name), t('點選', 'tap')); }
        else {
          var names = tasks.map(function (k) { return P(E.ERRANDS[k].name); }).concat([t('其他事情', 'Something else')]);
          var u = await choose(t('阿嬤要嘟嘟幫什麼忙？', 'What does Grandma want help with?'), names, r.text, function (x) { var m = E.matchTask(x); return m === 'other' ? 3 : tasks.indexOf(m); });
          alive(token);
          if (u.red_flag) {
            step(t('聽到緊急狀況的描述，改走緊急流程', 'Heard an urgent symptom: switching to the emergency route'), u.src);
            var dr = F.decide('pill', { red: true, said: r.text });
            await agentSay(P(dr.elder), token);
            var fr = await callFamily(token, P(dr.family));
            q('.result').innerHTML = ruling('r', dr.to) + card(t('告訴家人的', 'What the family was told'), P(dr.family)) + (fr.reply ? card(t('家人的回覆', 'Family reply'), fr.who + t('：', ': ') + fr.reply) : '') + card(t('傳給醫院個管師', 'Message to the hospital case manager'), P(dr.hospital));
            return;
          }
          task = u.option >= 0 && u.option < 3 ? tasks[u.option] : 'other';
          step(t('「', '“') + r.text + t('」→ ', '” → ') + (task === 'other' ? t('其他事情', 'something else') : P(E.ERRANDS[task].name)), u.src);
        }
        if (task === 'other') {
          await agentSay(t('這件事我還不會做。我先記下來，晚上跟你女兒說，請她幫忙。', 'I can’t do that one yet. I will note it and ask your daughter tonight.'), token);
          q('.result').innerHTML = card(t('記下來，轉給家人', 'Noted for the family'), r.text);
          return;
        }
        var e = E.ERRANDS[task];
        if (e.urgent) step(t('跟錢有關：先擋下來，再查證', 'Money involved: stop first, then verify'));
        await agentSay(P(e.plan), token);

        var calls = [], vs = [];
        for (var i = 0; i < e.calls.length; i++) {
          var c = e.calls[i], v = Math.floor(Math.random() * c.variants.length);
          vs.push(v);
          var res = await outCall(token, { task: task, call: i, variant: v, who: P(c.who), number: NUM[task], turns: c.turns.map(P) });
          calls.push(res);
        }
        var sum = await summarize(task, calls.map(function (x) { return { who: x.who, lines: x.lines }; }), vs);
        alive(token);
        step(t('整理通話內容給阿嬤', 'Sums up the calls for Grandma'), sum.src);
        await agentSay(sum.text, token);

        var question = { ac: t('要我幫你約哪一家？', 'Which shop shall I book?'), care: t('要我現在幫你登記，請他們來家裡評估嗎？', 'Shall I sign you up now so they can come and assess you?'), scam: t('要我幫你打 165 反詐騙專線通報嗎？', 'Shall I report it to the 165 anti-fraud hotline?') }[task];
        await agentSay(question, token);
        var choice = await askChoice(token, question, e.choices, function (x) { return E.matchChoice(task, x); });
        if (typeof choice === 'string') choice = e.choices.length - 1;
        var a = E.after(task, choice, vs, I18N.lang);
        if (a.call) {
          if (a.call.idx >= 0) {
            await outCall(token, { task: task, call: a.call.idx, variant: vs[a.call.idx], who: a.call.who, number: NUM[task], turns: [a.call.agent], prior: calls[a.call.idx].lines, turn0: 2, why: t('阿嬤同意了', 'Grandma agreed') });
          } else {
            await outCall(token, { task: task, call: -1, variant: 0, who: a.call.who, number: NUM.report, turns: [a.call.agent], why: t('阿嬤同意了', 'Grandma agreed') });
          }
        }
        R(function (rb) { rb.happy(); });
        await agentSay(a.elder, token);
        if (a.family) step(t('傳文字訊息給女兒 美玲', 'Texts her daughter Mei-ling') + (e.alwaysFamily ? t('（跟錢有關，一定告訴家人）', ' (money involved: family is always told)') : ''));
        var html = card(t('帶回來的資訊', 'What Dudu found out'), sum.text) + card(t('阿嬤的決定', 'Grandma’s decision'), P(e.choices[choice]));
        if (a.family) html += card(t('傳給家人的訊息', 'Message to the family'), a.family);
        if (a.record) html += card(t('紀錄', 'Record'), a.record);
        q('.result').innerHTML = html;
      } catch (err) { if (!(err instanceof Abort)) throw err; }
    }

    st.runFlow = runFlow;
    st.runErrand = runErrand;
    return st;
  }

  // ---- 接上畫面 ----
  var mainRoot = document.getElementById('stage-main'), extRoot = document.getElementById('stage-ext');
  var main = mainRoot && Stage(mainRoot, { robot: true });
  var ext = extRoot && Stage(extRoot, { robot: false });
  if (main) {
    var pickFlow = function () { return mainRoot.querySelector('input[name="flow"]:checked').value; };
    mainRoot.querySelector('.start').onclick = function () { main.runFlow(pickFlow()); };
    mainRoot.querySelectorAll('input[name="flow"]').forEach(function (r) { r.addEventListener('change', function () { main.runFlow(r.value); }); });
  }
  if (ext) extRoot.querySelector('.start').onclick = function () { ext.runErrand(); };

  function soundLabel() {
    document.querySelectorAll('.sound').forEach(function (b) { b.setAttribute('aria-pressed', String(G.sound)); b.textContent = G.sound ? t('聲音開', 'Sound on') : t('聲音關', 'Sound off'); });
  }
  document.querySelectorAll('.sound').forEach(function (b) {
    b.onclick = function () { G.sound = !G.sound; soundLabel(); if (!G.sound && window.speechSynthesis) speechSynthesis.cancel(); };
  });

  function langBits() {
    soundLabel();
    document.querySelectorAll('.steps').forEach(function (o) { if (!o.getAttribute('data-zh-empty')) o.setAttribute('data-zh-empty', o.getAttribute('data-empty')); o.setAttribute('data-empty', I18N.lang === 'en' ? o.getAttribute('data-en-empty') : o.getAttribute('data-zh-empty')); });
    var img = document.getElementById('hwimg');
    if (img) { if (!img.getAttribute('data-alt-zh')) img.setAttribute('data-alt-zh', img.alt); img.src = 'assets/pill-box-flow-' + (I18N.lang === 'en' ? 'en' : 'zh') + '.svg'; img.alt = I18N.lang === 'en' ? img.getAttribute('data-alt-en') : img.getAttribute('data-alt-zh'); }
    document.querySelectorAll('.say').forEach(function (i) { i.placeholder = t('阿嬤說…', 'Grandma says…'); });
  }
  langBits();
  I18N.onChange(function () { langBits(); if (main) main.abort(); if (ext) ext.abort(); if (window.speechSynthesis) speechSynthesis.cancel(); });
  if (window.speechSynthesis) speechSynthesis.getVoices();
})();
