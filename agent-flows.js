// 嘟嘟和長輩之間的對話流程（量測之後）。瀏覽器和後端共用。
// 模型只負責聽懂長輩的話、說一句回應；每一題問什麼、最後要不要通知家人或醫院，全部由這份流程和 rules.js 的門檻卡決定。
// 內容是示意，不是醫療建議。
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./rules'));
  else root.AgentFlows = factory(root.Rules);
})(typeof self !== 'undefined' ? self : this, function (Rules) {
  function T(zh, en) { return { zh: zh, en: en }; }

  var DEVICES = {
    bp: T('血壓計', 'Blood pressure monitor'),
    pill: T('藥盒', 'Pill box'),
    phone: T('阿嬤的手機', 'Grandma’s phone')
  };
  var WHO = {
    family: T('家人', 'Family'),
    hospital: T('醫院個管師', 'Hospital case manager'),
    log: T('回診紀錄', 'Clinic visit record')
  };

  // 不管在哪一題，長輩講到這些就直接走緊急流程
  var RED_FLAGS = ['胸', '喘不過', '呼吸困難', '講話不清', '說話不清', '手腳沒力', '半邊', '昏', 'chest', 'breathe', 'slurred', 'numb', 'faint', 'weak on one side'];

  var high = Rules.SCENARIOS.high;

  var FLOWS = {
    high: {
      name: T('血壓偏高', 'High blood pressure'),
      reading: high.reading,
      timeline: [
        { at: '07:34', device: 'bp', say: T('阿嬤，今天的血壓是 164 / 96，比醫師說的範圍高一點。我問你一件事喔。', 'Grandma, your blood pressure today is 164 over 96, a little above the range your doctor set. Let me ask you one thing.') }
      ],
      steps: [
        { k: 'sym', device: 'bp',
          ask: T('你現在有沒有頭很痛、頭暈，或是胸口悶、喘，講話不清楚、手腳沒力？', 'Right now, do you have a bad headache or dizziness, chest tightness or shortness of breath, slurred speech or weak arms or legs?'),
          opts: [T('都沒有', 'None of those'), T('頭痛或頭暈', 'Headache or dizzy'), T('胸口悶、喘', 'Chest tight, short of breath'), T('講話不清楚或手腳沒力', 'Slurred speech or weak limbs')],
          kw: [[3, ['講話', '說話', '手腳', '沒力', '麻', 'speech', 'slurred', 'weak', 'numb']], [2, ['胸', '悶', '喘', 'chest', 'breath']], [1, ['頭', '暈', 'headache', 'dizzy']], [0, ['沒有', '都沒', '還好', '不會', '很好', '好好', 'no', 'none', 'fine', 'okay']]] },
        { k: 'med', device: 'pill',
          auto: { value: 1, note: T('問藥盒：早上那一格還沒打開，所以藥還沒吃。這題不用問阿嬤。', 'Asked the pill box: this morning’s compartment is still closed, so the pills were not taken. No need to ask Grandma.') },
          ask: T('今天早上的藥吃了嗎？', 'Did you take this morning’s pills?'),
          opts: [T('吃了', 'Yes, taken'), T('還沒吃', 'Not yet'), T('不確定', 'Not sure')],
          kw: [[2, ['不確定', '不知道', '忘了有沒有', '記不得', 'not sure', 'don’t know', "don't know", 'can’t remember']], [1, ['還沒', '沒吃', '沒有吃', 'not yet', 'no']], [0, ['吃了', '有吃', '吃過', '已經吃', 'yes', 'took', 'taken']]] },
        { k: 're', device: 'bp', measure: true,
          ask: T('好，那你先坐著休息十五分鐘，等一下我再叫你量一次。', 'Okay. Please sit and rest for fifteen minutes. I will ask you to measure again after that.'),
          wait: '07:50',
          again: T('十五分鐘到了，阿嬤再量一次。', 'Fifteen minutes are up. Grandma, please measure again.'),
          opts: [T('128 / 80', '128 / 80'), T('148 / 90', '148 / 90'), T('168 / 98', '168 / 98'), T('阿嬤沒再量', 'Grandma did not re-measure')] }
      ]
    },
    ok: {
      name: T('都正常', 'All in range'),
      reading: Rules.SCENARIOS.ok.reading,
      timeline: [
        { at: '07:32', device: 'bp', say: T('阿嬤早安，今天的血壓是 126 / 78，在醫師說的範圍裡。今天不用做別的事。', 'Good morning, Grandma. Your blood pressure today is 126 over 78, within the range your doctor set. Nothing else to do today.') }
      ],
      steps: []
    },
    none: {
      name: T('今天沒量', 'No reading today'),
      reading: Rules.SCENARIOS.none.reading,
      timeline: [
        { at: '07:30', device: 'bp', say: T('阿嬤早安，該量血壓囉。', 'Good morning, Grandma. Time to measure your blood pressure.'), idle: T('（阿嬤沒有量）', '(Grandma did not measure)') },
        { at: '08:00', device: 'bp', say: T('阿嬤，還沒量血壓喔，量完我就不吵你了。', 'Grandma, you have not measured yet. Once you do, I will stop reminding you.'), idle: T('（還是沒有量）', '(Still no reading)') },
        { at: '12:00', device: 'phone', call: true, say: T('阿嬤，我是嘟嘟。今天到現在還沒量到血壓，是怎麼了嗎？', 'Grandma, this is Dudu. There is no reading yet today. Is something wrong?') }
      ],
      noAnswer: { k: 'why', value: 3 },
      steps: [
        { k: 'why', device: 'phone',
          ask: null,
          opts: [T('忘記了', 'I forgot'), T('人不舒服', 'I don’t feel well'), T('機器有問題', 'The device has a problem')],
          kw: [[2, ['機器', '壞', '電池', '量不出', '不會用', 'device', 'broken', 'battery', 'machine']], [1, ['不舒服', '不太舒服', '痛', '暈', '累', '沒力', 'sick', 'unwell', 'tired', 'not feeling']], [0, ['忘', '沒注意', 'forgot', 'forget']]] }
      ]
    },
    pill: {
      name: T('藥沒吃', 'Pills not taken'),
      reading: null,
      timeline: [
        { at: '08:00', device: 'pill', say: T('阿嬤，早上的藥時間到了，是藥盒亮燈的那一格。', 'Grandma, it is time for your morning pills. They are in the slot that is lit up.'), idle: T('（藥盒沒有打開）', '(The pill box was not opened)') },
        { at: '08:30', device: 'phone', call: true, say: T('阿嬤，我是嘟嘟。早上的藥盒還沒打開，是怎麼了嗎？', 'Grandma, this is Dudu. This morning’s box has not been opened. Is something wrong?') }
      ],
      noAnswer: { k: 'why', value: 4 },
      steps: [
        { k: 'why', device: 'phone',
          ask: null,
          opts: [T('忘記了', 'I forgot'), T('藥吃完了', 'I ran out of pills'), T('吃了不舒服，不想吃', 'They make me feel bad, I don’t want them'), T('已經吃了', 'I already took them')],
          kw: [[1, ['吃完', '沒藥', '沒有藥', '沒了', 'ran out', 'out of', 'none left']], [2, ['不舒服', '不想', '副作用', '不要吃', 'don’t want', "don't want", 'side effect', 'feel bad']], [0, ['忘', 'forgot', 'forget']], [3, ['吃了', '吃過', '已經', 'already', 'took']]] }
      ]
    }
  };

  // 聽不懂的時候先用關鍵字猜（沒有模型或模型出錯時用）
  function matchLocal(flowId, k, text) {
    var step = stepOf(flowId, k);
    if (!step || !step.kw) return -1;
    var s = String(text || '').toLowerCase();
    for (var i = 0; i < step.kw.length; i++) {
      var words = step.kw[i][1];
      for (var j = 0; j < words.length; j++) if (s.indexOf(words[j].toLowerCase()) !== -1) return step.kw[i][0];
    }
    return -1;
  }
  function redFlag(text) {
    var s = String(text || '').toLowerCase();
    return RED_FLAGS.some(function (w) { return s.indexOf(w.toLowerCase()) !== -1; });
  }
  function stepOf(flowId, k) {
    var f = FLOWS[flowId];
    if (!f) return null;
    for (var i = 0; i < f.steps.length; i++) if (f.steps[i].k === k) return f.steps[i];
    return null;
  }

  // 裝置自己回報的答案（例如藥盒有沒有打開），一律用裝置的，不用問長輩
  function withAuto(flowId, a) {
    var f = FLOWS[flowId], out = {};
    Object.keys(a || {}).forEach(function (k) { out[k] = a[k]; });
    if (f && !out.red) f.steps.forEach(function (s) { if (s.auto) out[s.k] = s.auto.value; });
    return out;
  }

  function validAnswers(flowId, a) {
    var f = FLOWS[flowId];
    if (!f || !a || typeof a !== 'object') return false;
    if (a.red) return true;
    a = withAuto(flowId, a);
    return f.steps.every(function (s) {
      var max = s.opts.length + (f.noAnswer && f.noAnswer.k === s.k ? 1 : 0);
      return Number.isInteger(a[s.k]) && a[s.k] >= 0 && a[s.k] < max;
    });
  }

  function label(flowId, k, v, lang) {
    var s = stepOf(flowId, k);
    var f = FLOWS[flowId];
    if (f.noAnswer && f.noAnswer.k === k && v === f.noAnswer.value) return lang === 'en' ? 'did not answer twice' : '打了兩次都沒接';
    return s && s.opts[v] ? s.opts[v][lang] : '';
  }

  // 最後的判斷：通知誰、跟長輩說什麼、傳給家人和醫院的訊息。回傳每段都有中英兩版。
  function decide(flowId, a) {
    a = withAuto(flowId, a);
    var out = { z: 'g', to: ['log'], elder: null, family: null, hospital: null, record: null, red: false };
    var L = function (k, v) { return { zh: label(flowId, k, v, 'zh'), en: label(flowId, k, v, 'en') }; };

    if (a.red) {
      out.z = 'r'; out.red = true; out.to = ['hospital', 'family', 'log'];
      out.elder = T('這個要馬上處理。我已經通知你的家人，也聯絡了醫院。你先坐著不要動，不要自己出門。', 'This needs attention right away. I have told your family and contacted the hospital. Please sit still and do not go out alone.');
      out.family = T('阿嬤在跟嘟嘟說話時提到「' + (a.said || '') + '」，屬於門檻卡上要馬上就醫的狀況。醫院個管師已收到通知，請立刻打給阿嬤，必要時打 119。', 'While talking to Dudu, Grandma said “' + (a.said || '') + '”. On the threshold card this means go now. The hospital case manager has been notified. Call Grandma now and call 119 if needed.');
      out.hospital = T('個案阿嬤，對話中出現緊急狀況描述：「' + (a.said || '') + '」。家屬已通知，請立即評估是否需要送急診。', 'Patient: Grandma. During the call she described an urgent symptom: “' + (a.said || '') + '”. Family has been notified. Please assess right away whether she needs the ER.');
      out.record = T('對話中阿嬤提到「' + (a.said || '') + '」，已通知醫院個管師和家人。', 'During the call Grandma said “' + (a.said || '') + '”. The hospital case manager and family were notified.');
      return out;
    }

    if (flowId === 'ok') {
      out.elder = null;
      out.record = T('07:32 血壓 126 / 78，範圍內。沒有通知任何人。', '07:32 blood pressure 126 / 78, in range. No one was notified.');
      return out;
    }

    if (flowId === 'high') {
      var adv = Rules.advise('high', a);
      out.z = adv.z;
      var re = a.re_value ? a.re_value : L('re', a.re);
      var facts = T('症狀：' + L('sym', a.sym).zh + '；藥（藥盒回報）：' + L('med', a.med).zh + '；休息後再量：' + (typeof re === 'string' ? re : re.zh) + '。',
        'Symptoms: ' + L('sym', a.sym).en + '; pills (from the pill box): ' + L('med', a.med).en + '; re-check after rest: ' + (typeof re === 'string' ? re : re.en) + '.');
      out.record = T('07:34 血壓 164 / 96。' + facts.zh + '建議：' + adv.t.zh, '07:34 blood pressure 164 / 96. ' + facts.en + ' Advice: ' + adv.t.en);
      if (a.sym >= 2) {
        out.to = ['hospital', 'family', 'log'];
        out.elder = T('這個要馬上處理。我已經通知你的家人，也聯絡了醫院。你先坐著不要動，不要自己出門。', 'This needs attention right away. I have told your family and contacted the hospital. Please sit still and do not go out alone.');
        out.family = T('阿嬤今天 07:34 量到血壓 164 / 96，嘟嘟問過她。' + facts.zh + '門檻卡判定要馬上就醫，醫院個管師已收到通知。請現在打給阿嬤，必要時打 119。', 'Grandma’s blood pressure at 07:34 was 164 / 96. Dudu asked her. ' + facts.en + ' The threshold card says go now, and the hospital case manager has been notified. Call Grandma now and call 119 if needed.');
        out.hospital = T('個案阿嬤，07:34 血壓 164 / 96。' + facts.zh + '家屬已通知，請立即評估。', 'Patient: Grandma. 07:34 blood pressure 164 / 96. ' + facts.en + ' Family notified. Please assess right away.');
      } else if (adv.z === 'r') {
        out.to = ['family', 'log'];
        out.elder = T('我會請家人今天帶你去看醫生，等一下他們會打給你。', 'I will ask your family to take you to the doctor today. They will call you soon.');
        out.family = T('阿嬤今天 07:34 量到血壓 164 / 96，嘟嘟問過她。' + facts.zh + '建議：' + adv.t.zh, 'Grandma’s blood pressure at 07:34 was 164 / 96. Dudu asked her. ' + facts.en + ' Advice: ' + adv.t.en);
      } else if (adv.z === 'y') {
        out.to = ['log'];
        out.elder = T('先觀察就好，傍晚我再提醒你量一次。', 'Let’s just keep an eye on it. I will remind you to measure again this evening.');
      } else {
        out.to = ['log'];
        out.elder = T('休息之後回到範圍裡了，很好。明天照常量就好。', 'It is back in range after resting. Good. Measure as usual tomorrow.');
      }
      if (a.med >= 1) {
        out.elder = T(out.elder.zh + '還有，藥盒早上那一格還沒打開，記得照藥袋上寫的吃，不要自己多吃。', out.elder.en + ' Also, this morning’s pill box is still closed. Take your pills as the medicine bag says, and do not take extra.');
      }
      return out;
    }

    if (flowId === 'none') {
      var advN = Rules.advise('none', a);
      out.z = advN.z;
      var why = L('why', a.why);
      out.record = T('到中午沒有量血壓，原因：' + why.zh + '。處理：' + advN.t.zh, 'No blood pressure reading by noon. Reason: ' + why.en + '. Action: ' + advN.t.en);
      if (a.why === 0) {
        out.elder = T('沒關係，那我們現在量一下，量好我就知道了。', 'That’s all right. Let’s measure now, and I will know once you are done.');
      } else if (a.why === 1) {
        out.to = ['family', 'log'];
        out.elder = T('不舒服的時候更要量一下。我先跟家人說一聲，等一下他們會打給你。', 'When you feel unwell, a reading matters even more. I will let your family know, and they will call you soon.');
        out.family = T('阿嬤到中午沒量血壓，嘟嘟打電話問，她說人不舒服。建議：' + advN.t.zh, 'No reading from Grandma by noon. Dudu called and she said she feels unwell. Advice: ' + advN.t.en);
      } else if (a.why === 2) {
        out.to = ['family', 'log'];
        out.elder = T('好，我請家人找時間回來看看機器。這幾天先把數字寫在本子上。', 'Okay. I will ask your family to come and check the device. For now, please write the numbers in your logbook.');
        out.family = T('阿嬤到中午沒量血壓，嘟嘟打電話問，她說機器有問題。建議：' + advN.t.zh, 'No reading from Grandma by noon. Dudu called and she said the device has a problem. Advice: ' + advN.t.en);
      } else {
        out.to = ['family', 'log'];
        out.family = T('阿嬤到中午沒量血壓，嘟嘟 12:00 和 12:30 各打了一次電話都沒接。建議：' + advN.t.zh, 'No reading from Grandma by noon. Dudu called at 12:00 and 12:30 and got no answer. Advice: ' + advN.t.en);
      }
      return out;
    }

    if (flowId === 'pill') {
      var w = L('why', a.why);
      out.record = T('08:30 藥盒沒有打開，原因：' + w.zh + '。', '08:30 the pill box had not been opened. Reason: ' + w.en + '.');
      if (a.why === 0) {
        out.elder = T('沒關係，那現在吃，是藥盒亮燈的那一格。', 'That’s all right. Take them now, from the slot that is lit up.');
      } else if (a.why === 1) {
        out.z = 'y'; out.to = ['family', 'log'];
        out.elder = T('好，我請家人這兩天幫你去領藥。', 'Okay. I will ask your family to pick up your pills in the next day or two.');
        out.family = T('阿嬤說早上的藥吃完了。請這兩天幫她用慢性病連續處方箋領藥。', 'Grandma says she has run out of her morning pills. Please pick up her refill in the next day or two.');
      } else if (a.why === 2) {
        out.z = 'y'; out.to = ['family', 'log'];
        out.elder = T('我知道了，不會逼你吃。我會記下來，下次看醫生的時候請醫生看看要不要換藥，也跟家人說一聲。', 'I understand, and I won’t push you. I will note it so the doctor can consider a change at your next visit, and I will let your family know.');
        out.family = T('阿嬤說早上的藥吃了不舒服、不想吃。嘟嘟沒有勸她吃，已記在回診紀錄。建議回診時跟醫師討論，或先打給原本的診所問。', 'Grandma says this morning’s pills make her feel bad and she does not want to take them. Dudu did not push her and has noted it for the clinic visit. Consider raising it with the doctor, or call her usual clinic.');
        out.record = T(out.record.zh + '長輩表示吃了不舒服，請醫師評估是否調整。', out.record.en + ' She reports feeling unwell after taking them. Please review whether to adjust.');
      } else if (a.why === 3) {
        out.elder = T('好，那我記下來。下次記得從盒子裡拿，我才知道你吃了。', 'Okay, I will note it. Next time, take them from the box so I know you have.');
        out.record = T(out.record.zh + '長輩說已經吃了，但藥盒沒打開，回診時請確認。', out.record.en + ' She says she took them, but the box was not opened. Please check at the visit.');
      } else {
        out.z = 'r'; out.to = ['family', 'log'];
        out.family = T('早上的藥盒到 08:30 都沒打開，嘟嘟 08:30 和 09:00 各打一次電話都沒接。請聯絡阿嬤，聯絡不到就請住附近的人過去看。', 'The morning pill box was still closed at 08:30, and Dudu called at 08:30 and 09:00 with no answer. Please contact Grandma. If you cannot reach her, ask someone nearby to check on her.');
      }
      return out;
    }
    return out;
  }

  return { DEVICES: DEVICES, WHO: WHO, FLOWS: FLOWS, matchLocal: matchLocal, redFlag: redFlag, stepOf: stepOf, validAnswers: validAnswers, decide: decide, withAuto: withAuto };
});
