// 門檻卡與建議規則。瀏覽器和後端共用同一份；真正下判斷的是後端（api/reports.js）。
// 內容是示意，不是醫療建議。
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Rules = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  var MED = { zh: '藥的部分照藥袋上寫的方式處理，不確定就打電話問藥局，不要自己加倍吃。', en: 'For the pills, follow the instructions on the medicine bag. If unsure, call the pharmacy. Do not double the dose.' };
  var SCENARIOS = {
    high: {
      name: { zh: '血壓偏高', en: 'High blood pressure' }, time: '07:34', reading: { kind: 'bp', sys: 164, dia: 96 },
      a: [{ zh: '阿嬤今天 07:34 量血壓', en: 'Grandma measured her blood pressure at 07:34' }, '164 / 96'],
      lead: { zh: '阿嬤今天早上的血壓是 164 / 96，比醫師設的範圍高。', en: 'Grandma’s blood pressure this morning is 164 / 96, above the range her doctor set.' },
      ask: { zh: '請現在打電話給她，問這三件事：', en: 'Call her now and ask these three things:' },
      qs: [
        { k: 'sym', q: { zh: '她有沒有這些狀況？', en: 'Does she have any of these?' }, opts: [{ zh: '都沒有', en: 'None' }, { zh: '頭很痛或頭暈', en: 'Bad headache or dizzy' }, { zh: '胸悶、喘', en: 'Chest tight, short of breath' }, { zh: '講話不清楚或手腳沒力', en: 'Slurred speech or weak limbs' }] },
        { k: 'med', q: { zh: '今天的藥吃了嗎？', en: 'Did she take today’s pills?' }, opts: [{ zh: '吃了', en: 'Taken' }, { zh: '還沒吃', en: 'Not yet' }, { zh: '不確定', en: 'Not sure' }] },
        { k: 're', q: { zh: '休息 15 分鐘再量，上面的數字是？', en: 'After 15 minutes of rest, what is the top number?' }, opts: [{ zh: '135 以下', en: 'Below 135' }, { zh: '135 到 159', en: '135 to 159' }, { zh: '160 以上', en: '160 or above' }, { zh: '沒辦法再量', en: 'Cannot re-measure' }] }
      ]
    },
    spo2: {
      name: { zh: '血氧偏低', en: 'Low blood oxygen' }, time: '20:10', reading: { kind: 'spo2', spo2: 91 },
      a: [{ zh: '阿嬤今天 20:10 量血氧', en: 'Grandma measured her blood oxygen at 20:10' }, '91%'],
      lead: { zh: '阿嬤今天晚上的血氧是 91%，比醫師設的範圍低。她這幾天感冒。', en: 'Grandma’s blood oxygen tonight is 91%, below the range her doctor set. She has had a cold for a few days.' },
      ask: { zh: '請現在打電話給她，問這兩件事：', en: 'Call her now and ask these two things:' },
      qs: [
        { k: 'sym', q: { zh: '她現在的狀況？', en: 'How is she right now?' }, opts: [{ zh: '都還好', en: 'Fine' }, { zh: '比平常喘', en: 'More breathless than usual' }, { zh: '講話要一直換氣', en: 'Has to pause for breath while talking' }, { zh: '反應變慢', en: 'Slow to respond' }] },
        { k: 're', q: { zh: '請她把手搓暖、坐著再量一次，數字是？', en: 'Ask her to warm her hands, sit down and measure again. What is the number?' }, opts: [{ zh: '95 以上', en: '95 or above' }, { zh: '92 到 94', en: '92 to 94' }, { zh: '91 以下', en: '91 or below' }, { zh: '沒辦法再量', en: 'Cannot re-measure' }] }
      ]
    },
    none: {
      name: { zh: '今天沒量', en: 'No reading today' }, time: '12:00', reading: { kind: 'none' },
      a: null,
      lead: { zh: '阿嬤今天到中午都還沒量血壓。鬧鐘在 07:30 和 08:00 各叫過一次。', en: 'No blood pressure reading from Grandma by noon. The alarm rang at 07:30 and 08:00.' },
      ask: { zh: '請打電話問一下：', en: 'Please call and ask:' },
      qs: [{ k: 'why', q: { zh: '沒量的原因？', en: 'Why was there no reading?' }, opts: [{ zh: '忘記了', en: 'Forgot' }, { zh: '人不舒服', en: 'Feeling unwell' }, { zh: '機器有問題', en: 'Device problem' }, { zh: '電話沒接', en: 'No answer' }] }]
    },
    ok: {
      name: { zh: '都正常', en: 'All in range' }, time: '07:32', reading: { kind: 'bp', sys: 126, dia: 78 },
      a: [{ zh: '阿嬤今天 07:32 量血壓', en: 'Grandma measured her blood pressure at 07:32' }, '126 / 78'],
      lead: { zh: '阿嬤今天量了血壓，在醫師設的範圍內。今天沒有需要你做的事。', en: 'Grandma measured her blood pressure today. It is within the range her doctor set. Nothing for you to do today.' },
      ask: null, qs: []
    }
  };
  var TEST_OPTS = [
    { zh: '現在打電話給阿嬤', en: 'Call Grandma now' }, { zh: '晚一點有空再問', en: 'Ask later when I have time' }, { zh: '先不處理，再觀察看看', en: 'Do nothing for now and keep watching' },
    { zh: '直接帶她去看醫師或急診', en: 'Take her to a doctor or the ER right away' }, { zh: '不知道該怎麼辦', en: 'Not sure what to do' }
  ];
  function A(z, zhT, enT, zhWhy, enWhy) { return { z: z, t: { zh: zhT, en: enT }, why: { zh: zhWhy, en: enWhy } }; }

  // 門檻卡：把一筆量測分成 g（範圍內）、y（要注意）、r（要處理）、n（沒量）
  function zoneOf(r) {
    if (!r || r.kind === 'none') return 'n';
    if (r.kind === 'spo2') return r.spo2 <= 91 ? 'r' : (r.spo2 <= 94 ? 'y' : 'g');
    if (r.sys >= 160 || r.dia >= 100) return 'r';
    if (r.sys >= 135 || r.dia >= 85) return 'y';
    return 'g';
  }

  // 家人回報之後該做什麼。a 是每一題選到第幾個選項。每段文字都有中英兩版。
  function advise(scenario, a) {
    var out;
    if (scenario === 'high') {
      if (a.sym >= 2) out = A('r', '現在打 119，或馬上送她去急診。', 'Call 119 now, or take her to the ER immediately.', '門檻卡：胸悶、喘，或講話不清楚、手腳沒力，不看數字，馬上就醫。', 'Threshold card: chest tightness, breathlessness, slurred speech or weak limbs mean go now, whatever the numbers say.');
      else if (a.re === 2 || a.sym === 1) out = A('r', '今天就帶她去看醫師，先打電話給原本看診的診所。', 'Take her to see a doctor today. Call her usual clinic first.', '門檻卡：休息後還在 160 以上，或有頭痛頭暈，屬於要處理。', 'Threshold card: still 160 or above after rest, or headache or dizziness, counts as act now.');
      else if (a.re === 1 || a.re === 3) out = A('y', '今天先觀察，傍晚請她再量一次。明天早上還是高，就聯絡診所。', 'Watch her today and ask her to measure again this evening. If it is still high tomorrow morning, contact the clinic.', '門檻卡：135 到 159 屬於要注意。', 'Threshold card: 135 to 159 counts as watch.');
      else out = A('g', '休息後回到範圍內了。今天不用處理，明天照常量。', 'Back in range after rest. Nothing to do today. Measure as usual tomorrow.', '門檻卡：135 / 85 以下在範圍內。', 'Threshold card: below 135 / 85 is in range.');
      if (a.med >= 1) out.extra = MED;
      return out;
    }
    if (scenario === 'spo2') {
      if (a.sym >= 2 || a.re === 2) return A('r', '現在送她去急診。', 'Take her to the ER now.', '門檻卡：再量還在 91% 以下，或講話要換氣、反應變慢，馬上就醫。', 'Threshold card: still 91% or below on re-check, or pausing for breath, or slow to respond, means go now.');
      if (a.sym === 1 || a.re === 1 || a.re === 3) return A('y', '睡前請她再量一次，明天早上帶去看醫師。中間變喘就直接去急診。', 'Ask her to measure again before bed and take her to a doctor tomorrow morning. If she gets more breathless, go straight to the ER.', '門檻卡：92% 到 94% 屬於要注意。', 'Threshold card: 92% to 94% counts as watch.');
      return A('g', '手搓暖之後回到範圍內了。睡前請她再量一次就好。', 'Back in range after warming her hands. Just ask her to measure once more before bed.', '門檻卡：95% 以上在範圍內。第一次可能是手太冰量不準。', 'Threshold card: 95% or above is in range. The first reading was probably off because her hands were cold.');
    }
    if (scenario === 'none') {
      if (a.why === 3) return A('r', '半小時後再打一次。還是沒接，就請住附近的人過去看。', 'Call again in half an hour. If there is still no answer, ask someone who lives nearby to check on her.', '沒量加上聯絡不到，要當成有狀況處理。', 'No reading and no contact is treated as a possible problem.');
      if (a.why === 1) return A('y', '請她現在量一次，並問清楚哪裡不舒服。數字出來我會再通知你。', 'Ask her to measure now and find out exactly how she feels. You will be notified again when the number comes in.', '人不舒服的時候更需要數字。', 'A reading matters most when she feels unwell.');
      if (a.why === 2) return A('y', '這幾天先請她把數字寫在本子上，找時間回去看機器。', 'Ask her to write the numbers in her logbook for now, and plan a visit to check the device.', '機器的問題要有人到場處理。', 'A device problem needs someone on site.');
      return A('g', '請她現在補量就好。', 'Just ask her to measure now.', '只是忘記，補量即可。', 'She simply forgot. A late reading is enough.');
    }
    return null;
  }

  // 檢查回報是否每一題都有答、而且選項存在
  function validAnswers(scenario, a) {
    var sc = SCENARIOS[scenario];
    if (!sc || !sc.qs.length || !a || typeof a !== 'object') return false;
    return sc.qs.every(function (q) { return Number.isInteger(a[q.k]) && a[q.k] >= 0 && a[q.k] < q.opts.length; });
  }

  return { SCENARIOS: SCENARIOS, TEST_OPTS: TEST_OPTS, zoneOf: zoneOf, advise: advise, validAnswers: validAnswers };
});
