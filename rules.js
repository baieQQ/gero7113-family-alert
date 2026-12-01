// 門檻卡與建議規則。瀏覽器和後端共用同一份；真正下判斷的是後端（api/reports.js）。
// 內容是示意，不是醫療建議。
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Rules = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  var MED = '藥的部分照藥袋上寫的方式處理，不確定就打電話問藥局，不要自己加倍吃。';
  var SCENARIOS = {
    high: {
      name: '血壓偏高', time: '07:34', reading: { kind: 'bp', sys: 164, dia: 96 },
      a: ['阿嬤今天 07:34 量血壓', '164 / 96'],
      lead: '阿嬤今天早上的血壓是 164 / 96，比醫師設的範圍高。', ask: '請現在打電話給她，問這三件事：',
      qs: [
        { k: 'sym', q: '她有沒有這些狀況？', opts: ['都沒有', '頭很痛或頭暈', '胸悶、喘', '講話不清楚或手腳沒力'] },
        { k: 'med', q: '今天的藥吃了嗎？', opts: ['吃了', '還沒吃', '不確定'] },
        { k: 're', q: '休息 15 分鐘再量，上面的數字是？', opts: ['135 以下', '135 到 159', '160 以上', '沒辦法再量'] }
      ]
    },
    spo2: {
      name: '血氧偏低', time: '20:10', reading: { kind: 'spo2', spo2: 91 },
      a: ['阿嬤今天 20:10 量血氧', '91%'],
      lead: '阿嬤今天晚上的血氧是 91%，比醫師設的範圍低。她這幾天感冒。', ask: '請現在打電話給她，問這兩件事：',
      qs: [
        { k: 'sym', q: '她現在的狀況？', opts: ['都還好', '比平常喘', '講話要一直換氣', '反應變慢'] },
        { k: 're', q: '請她把手搓暖、坐著再量一次，數字是？', opts: ['95 以上', '92 到 94', '91 以下', '沒辦法再量'] }
      ]
    },
    none: {
      name: '今天沒量', time: '12:00', reading: { kind: 'none' },
      a: null,
      lead: '阿嬤今天到中午都還沒量血壓。鬧鐘在 07:30 和 08:00 各叫過一次。', ask: '請打電話問一下：',
      qs: [{ k: 'why', q: '沒量的原因？', opts: ['忘記了', '人不舒服', '機器有問題', '電話沒接'] }]
    },
    ok: {
      name: '都正常', time: '07:32', reading: { kind: 'bp', sys: 126, dia: 78 },
      a: ['阿嬤今天 07:32 量血壓', '126 / 78'],
      lead: '阿嬤今天量了血壓，在醫師設的範圍內。今天沒有需要你做的事。', ask: null, qs: []
    }
  };
  var TEST_OPTS = ['現在打電話給阿嬤', '晚一點有空再問', '先不處理，再觀察看看', '直接帶她去看醫師或急診', '不知道該怎麼辦'];

  // 門檻卡：把一筆量測分成 g（範圍內）、y（要注意）、r（要處理）、n（沒量）
  function zoneOf(r) {
    if (!r || r.kind === 'none') return 'n';
    if (r.kind === 'spo2') return r.spo2 <= 91 ? 'r' : (r.spo2 <= 94 ? 'y' : 'g');
    if (r.sys >= 160 || r.dia >= 100) return 'r';
    if (r.sys >= 135 || r.dia >= 85) return 'y';
    return 'g';
  }

  // 家人回報之後該做什麼。a 是每一題選到第幾個選項。
  function advise(scenario, a) {
    var out;
    if (scenario === 'high') {
      if (a.sym >= 2) out = { z: 'r', t: '現在打 119，或馬上送她去急診。', why: '門檻卡：胸悶、喘，或講話不清楚、手腳沒力，不看數字，馬上就醫。' };
      else if (a.re === 2 || a.sym === 1) out = { z: 'r', t: '今天就帶她去看醫師，先打電話給原本看診的診所。', why: '門檻卡：休息後還在 160 以上，或有頭痛頭暈，屬於要處理。' };
      else if (a.re === 1 || a.re === 3) out = { z: 'y', t: '今天先觀察，傍晚請她再量一次。明天早上還是高，就聯絡診所。', why: '門檻卡：135 到 159 屬於要注意。' };
      else out = { z: 'g', t: '休息後回到範圍內了。今天不用處理，明天照常量。', why: '門檻卡：135 / 85 以下在範圍內。' };
      if (a.med >= 1) out.extra = MED;
      return out;
    }
    if (scenario === 'spo2') {
      if (a.sym >= 2 || a.re === 2) return { z: 'r', t: '現在送她去急診。', why: '門檻卡：再量還在 91% 以下，或講話要換氣、反應變慢，馬上就醫。' };
      if (a.sym === 1 || a.re === 1 || a.re === 3) return { z: 'y', t: '睡前請她再量一次，明天早上帶去看醫師。中間變喘就直接去急診。', why: '門檻卡：92% 到 94% 屬於要注意。' };
      return { z: 'g', t: '手搓暖之後回到範圍內了。睡前請她再量一次就好。', why: '門檻卡：95% 以上在範圍內。第一次可能是手太冰量不準。' };
    }
    if (scenario === 'none') {
      if (a.why === 3) return { z: 'r', t: '半小時後再打一次。還是沒接，就請住附近的人過去看。', why: '沒量加上聯絡不到，要當成有狀況處理。' };
      if (a.why === 1) return { z: 'y', t: '請她現在量一次，並問清楚哪裡不舒服。數字出來我會再通知你。', why: '人不舒服的時候更需要數字。' };
      if (a.why === 2) return { z: 'y', t: '這幾天先請她把數字寫在本子上，找時間回去看機器。', why: '機器的問題要有人到場處理。' };
      return { z: 'g', t: '請她現在補量就好。', why: '只是忘記，補量即可。' };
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
