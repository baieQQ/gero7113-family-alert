// 嘟嘟替阿嬤打電話辦事：任務清單。瀏覽器和後端共用。
// 嘟嘟要問什麼、打給誰、什麼事要先問阿嬤、什麼事一定告訴家人，都寫在這裡；模型只負責扮演電話那一頭，和把通話內容整理成阿嬤聽得懂的話。
// 店家、價錢、人名都是虛構的示意。長照補助的數字取自長照 2.0 的公開說明，實際以照管中心說明為準。
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Errands = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  function T(zh, en) { return { zh: zh, en: en }; }

  var ELDER = T('陳奶奶', 'Mrs. Chen');
  var FAMILY = [
    { id: 'daughter', name: T('女兒 美玲', 'Daughter, Mei-ling') },
    { id: 'son', name: T('兒子 阿偉', 'Son, A-wei') }
  ];

  var ERRANDS = {
    // ---- 主線：量測之後，嘟嘟經阿嬤同意打出去的電話 ----
    clinic: {
      follow: true,
      name: T('打給診所掛號', 'Call the clinic'),
      ask: T('要我現在幫你打給王內科診所，問今天能不能看嗎？', 'Shall I call Wang Clinic now and ask if you can be seen today?'),
      calls: [
        {
          who: T('王內科診所', 'Wang Internal Medicine Clinic'),
          persona: 'the receptionist at a neighbourhood internal medicine clinic in Tainan, Taiwan, where Mrs. Chen is a regular patient',
          turns: [
            T('您好，我是 AI 助理嘟嘟，替您們的老病人陳奶奶打來。她今天早上血壓 164 / 96，{detail}。請問今天能看診嗎？', 'Hello, I am Dudu, an AI assistant calling for your regular patient Mrs. Chen. Her blood pressure this morning was 164 / 96; {detail}. Could she be seen today?'),
            T('看診要帶什麼？', 'What should she bring?')
          ],
          variants: [
            { slot: T('今天下午三點', '3 p.m. today'), bring: T('健保卡和這幾天的血壓紀錄', 'her health insurance card and her recent blood pressure readings') },
            { slot: T('今天晚上六點半', '6:30 this evening'), bring: T('健保卡和這幾天的血壓紀錄', 'her health insurance card and her recent blood pressure readings') }
          ]
        }
      ],
      choices: [T('好，幫我打', 'Yes, please call'), T('先問我女兒', 'Ask my daughter first'), T('不用', 'No')]
    },
    pharmacy: {
      follow: true,
      name: T('打給藥局領藥', 'Call the pharmacy'),
      ask: T('要我現在幫你打給仁愛藥局，請他們先把下一次的藥準備好嗎？', 'Shall I call Ren-ai Pharmacy now and ask them to get your next refill ready?'),
      calls: [
        {
          who: T('仁愛社區藥局', 'Ren-ai Community Pharmacy'),
          persona: 'a friendly pharmacist at a community pharmacy in Tainan, Taiwan, who fills Mrs. Chen’s chronic-condition refill prescription',
          turns: [
            T('您好，我是 AI 助理嘟嘟，替陳奶奶打來。她的慢性病連續處方箋，早上的藥吃完了，請問可以領下一次的藥嗎？', 'Hello, I am Dudu, an AI assistant calling for Mrs. Chen. She has run out of the morning pills on her chronic-condition refill prescription. Can she pick up the next refill?'),
            T('要帶什麼？可以先幫她準備嗎？', 'What should she bring, and could you get it ready?')
          ],
          variants: [
            { ready: T('明天上午', 'tomorrow morning'), bring: T('健保卡和連續處方箋', 'her health insurance card and the refill prescription') },
            { ready: T('今天下午四點以後', 'after 4 p.m. today'), bring: T('健保卡和連續處方箋', 'her health insurance card and the refill prescription') }
          ]
        }
      ],
      choices: [T('好，幫我打', 'Yes, please call'), T('先問我女兒', 'Ask my daughter first'), T('不用', 'No')]
    },

    // ---- 延伸：阿嬤交代的其他事 ----
    ac: {
      name: T('修冷氣問價錢', 'Air-con repair quote'),
      said: T('冷氣都不冷，幫我問人來修要多少錢', 'The air-con isn’t cooling. Find out what a repair costs.'),
      kw: ['冷氣', '修', '價錢', '多少錢', '問價', 'air', 'repair', 'quote', 'price', 'cost'],
      plan: T('好，我幫你打給附近兩家冷氣行，問檢查要多少錢、最快什麼時候能來。打完再跟你說。', 'Okay. I will call two air-con shops nearby, ask what a check-up costs and how soon they can come, then tell you.'),
      calls: [
        {
          who: T('順風冷氣行', 'Shunfeng Air-Con'),
          persona: 'the owner of a small, friendly air-conditioner repair shop in Tainan, Taiwan',
          turns: [
            T('您好，我是 AI 助理嘟嘟，替住在東區的陳奶奶打來。她家的分離式冷氣開了不冷，想請師傅來看，請問檢查費多少？最快什麼時候可以來？', 'Hello, I am Dudu, an AI assistant calling for Mrs. Chen in the East District. Her split air-con is running but not cooling. What does a check-up cost, and how soon could someone come?'),
            T('如果要補冷媒或換零件，會另外收多少？', 'If it needs refrigerant or a part, how much extra would that be?')
          ],
          variants: [
            { fee: 600, when: T('明天下午', 'tomorrow afternoon'), extra: T('補冷媒另外算，大約一千五，換零件要看了才知道', 'refrigerant is extra, about NT$1,500; parts depend on what we find') },
            { fee: 500, when: T('後天早上', 'the day after tomorrow, in the morning'), extra: T('補冷媒一千二，檢查費可以抵', 'refrigerant is NT$1,200, and the check-up fee is credited toward it') }
          ]
        },
        {
          who: T('阿明冷氣工程', 'A-ming Air-Con Service'),
          persona: 'a busy but polite air-conditioner technician who runs a one-man business in Tainan, Taiwan',
          turns: [
            T('您好，我是 AI 助理嘟嘟，替住在東區的陳奶奶打來。她家的分離式冷氣開了不冷，想請師傅來看，請問檢查費多少？最快什麼時候可以來？', 'Hello, I am Dudu, an AI assistant calling for Mrs. Chen in the East District. Her split air-con is running but not cooling. What does a check-up cost, and how soon could someone come?'),
            T('如果要補冷媒或換零件，會另外收多少？', 'If it needs refrigerant or a part, how much extra would that be?')
          ],
          variants: [
            { fee: 800, when: T('今天傍晚', 'this evening'), extra: T('出車費含在裡面，補冷媒另外一千八', 'the call-out fee is included; refrigerant is another NT$1,800') },
            { fee: 700, when: T('明天早上', 'tomorrow morning'), extra: T('補冷媒一千五，換電容大概八百', 'refrigerant is NT$1,500; a new capacitor is about NT$800') }
          ]
        }
      ],
      choices: [T('約第一家', 'Book the first shop'), T('約第二家', 'Book the second shop'), T('先問我女兒', 'Ask my daughter first'), T('都先不要', 'Not now')],
      // 有人要到家裡，或要花錢的決定，都要阿嬤親口同意
      needsYes: true
    },

    care: {
      name: T('問長照補助', 'Ask about long-term care help'),
      said: T('浴室想裝扶手，有沒有補助？', 'I want grab bars in the bathroom. Is there a subsidy?'),
      kw: ['補助', '扶手', '長照', '申請', '輔具', '浴室', 'subsidy', 'grab', 'rail', 'care', 'apply'],
      plan: T('好，我幫你打 1966 長照專線，問有沒有補助、怎麼申請、自己要出多少錢。', 'Okay. I will call the 1966 long-term care line and ask whether there is a subsidy, how to apply and how much you would pay.'),
      calls: [
        {
          who: T('1966 長照服務專線', '1966 Long-Term Care Line'),
          persona: 'a patient staff member at Taiwan’s 1966 long-term care service hotline',
          turns: [
            T('您好，我是 AI 助理嘟嘟，替 82 歲的陳奶奶打來。她想在浴室裝扶手，請問有補助嗎？要怎麼申請？', 'Hello, I am Dudu, an AI assistant calling for Mrs. Chen, who is 82. She wants grab bars in her bathroom. Is there a subsidy, and how does she apply?'),
            T('補助大概多少？她自己要出多少錢？', 'Roughly how much is covered, and how much would she pay herself?')
          ],
          variants: [
            { facts: T('扶手屬於長照的居家無障礙環境改善。要先申請長照服務，照管中心會請照顧管理專員到家裡評估，評估符合長照需要等級就可以使用。輔具和居家無障礙改善合計每三年最多補助四萬元。一般戶自己負擔三成，中低收入戶一成，低收入戶不用負擔。實際項目和金額，照專評估時會說明。', 'Grab bars fall under home accessibility improvements in long-term care. She first applies for long-term care services; the care management centre sends a care manager to assess her at home, and if she qualifies she can use it. Assistive devices and home accessibility improvements together are covered up to NT$40,000 every three years. Ordinary households pay 30%, low-to-middle income households 10%, low-income households nothing. The care manager explains the exact items and amounts at the assessment.') }
          ]
        }
      ],
      choices: [T('好，幫我登記評估', 'Yes, sign me up for an assessment'), T('先跟我女兒商量', 'Talk to my daughter first'), T('不用了', 'No, thanks')],
      needsYes: true
    },

    scam: {
      name: T('查證可疑電話', 'Check a suspicious call'),
      said: T('剛剛有人打來，說我兒子出車禍，要我匯錢', 'Someone just called saying my son was in a car accident and I need to send money.'),
      kw: ['匯', '錢', '車禍', '綁', '詐騙', '轉帳', '出事', '警察', '法院', 'wire', 'money', 'accident', 'scam', 'transfer', 'send money'],
      urgent: true,
      plan: T('先不要匯錢，那個電話先掛掉。我現在打給你兒子本人確認。', 'Do not send any money, and hang up that call. I am calling your son right now to check.'),
      calls: [
        {
          who: T('兒子 阿偉', 'Son, A-wei'),
          persona: 'Mrs. Chen’s adult son A-wei, who is at work and perfectly fine; he is alarmed to hear someone tried to scam his mother',
          turns: [
            T('阿偉你好，我是嘟嘟。剛剛有人打給你媽媽，說你出事了要她匯錢。你現在人還好嗎？', 'Hi A-wei, this is Dudu. Someone just called your mother saying you were in trouble and she needs to send money. Are you all right?'),
            T('好，那我跟媽媽說這是詐騙。', 'Okay. I will tell your mother it is a scam.')
          ],
          variants: [
            { facts: T('阿偉人在公司上班，完全沒事，也沒有出事。他要媽媽千萬不要匯錢，下班會打給媽媽。', 'A-wei is at work and completely fine; nothing has happened to him. He wants his mother not to send any money and will call her after work.') }
          ]
        }
      ],
      report: {
        who: T('165 反詐騙專線', '165 Anti-Fraud Hotline'),
        persona: 'a calm officer answering Taiwan’s 165 anti-fraud hotline',
        facts: T('通報會登記下來。提醒家人，接到自稱家人出事要匯款的電話，先掛掉，再打給家人本人確認。', 'The report is logged. Remind the family: if someone calls claiming a relative is in trouble and asks for money, hang up and call the relative directly.')
      },
      choices: [T('好，幫我打 165', 'Yes, call 165 for me'), T('不用了', 'No need')],
      // 跟錢有關的可疑電話，一律告訴家人
      alwaysFamily: true
    }
  };

  // 沒有模型時，電話那一頭照這份劇本回答
  function script(task, callIdx, turn, v, lang) {
    var L = lang === 'en' ? 'en' : 'zh';
    if (callIdx === -1) return L === 'en' ? 'Thank you, it is logged. Please remind her to hang up on calls like this.' : '收到，謝謝通報，已經登記了。請家人多提醒長輩，接到這種電話直接掛掉。';
    var c = ERRANDS[task].calls[callIdx], x = c.variants[v] || c.variants[0];
    if (task === 'clinic') {
      if (turn === 0) return L === 'en' ? 'Yes, I’ll book her for ' + x.slot.en + '.' : '可以，幫奶奶掛' + x.slot.zh + '的號。';
      if (turn === 1) return L === 'en' ? 'Just ' + x.bring.en + '. If her chest feels tight or she gets short of breath before then, go straight to the ER.' : '帶' + x.bring.zh + '就好。如果在那之前胸悶或喘，就直接去急診。';
      return L === 'en' ? 'Got it.' : '好，知道了。';
    }
    if (task === 'pharmacy') {
      if (turn === 0) return L === 'en' ? 'Yes, the next refill can be picked up now.' : '可以，慢箋下一次的藥現在就可以領。';
      return L === 'en' ? 'Bring ' + x.bring.en + '. We’ll have it ready ' + x.ready.en + '.' : '帶' + x.bring.zh + '來，我們先幫她備好，' + x.ready.zh + '來拿就可以。';
    }
    if (task === 'ac') {
      if (turn >= 2) return L === 'en' ? 'Sure, we’ll call her before we come.' : '好，沒問題，到之前會先打電話給她。';
      if (turn === 0) return L === 'en' ? 'A check-up is NT$' + x.fee + '. We can come ' + x.when.en + '.' : '檢查費 ' + x.fee + ' 元，' + x.when.zh + '可以過去。';
      return L === 'en' ? 'Well, ' + x.extra.en + '.' : '這樣喔，' + x.extra.zh + '。';
    }
    if (task === 'care') {
      if (turn >= 2) return L === 'en' ? 'Done, she is registered. The care manager will call her to arrange a visit.' : '好，已經幫她登記了，照專會再打電話跟她約時間到家裡。';
      if (turn === 0) return L === 'en' ? 'Yes. Grab bars count as home accessibility improvements. She applies for long-term care first, and a care manager visits to assess her. If she qualifies, she can use it.' : '有的，扶手算居家無障礙環境改善。要先申請長照服務，會有照顧管理專員到家裡評估，符合資格就可以用。';
      return L === 'en' ? 'Devices and home improvements together are covered up to NT$40,000 every three years. Ordinary households pay 30%, low-to-middle income 10%, low income nothing. The care manager will explain the details.' : '輔具和居家無障礙合計，三年最多補助四萬。一般戶自己出三成，中低收入戶一成，低收入戶不用出。細節照專去評估時會說明。';
    }
    if (task === 'scam') {
      if (turn === 0) return L === 'en' ? 'What? I’m fine, I’m at work! Tell Mom not to send anything!' : '什麼？我沒事啊，我在公司上班。叫媽千萬不要匯！';
      return L === 'en' ? 'Thank you. I’ll call her after work.' : '好，謝謝你，我下班就打給她。';
    }
    return '';
  }

  // 給模型扮演電話那一頭用的事實
  function factSheet(task, callIdx, v, lang) {
    var L = lang === 'en' ? 'en' : 'zh';
    if (callIdx === -1) return ERRANDS[task].report.facts[L];
    var c = ERRANDS[task].calls[callIdx], x = c.variants[v] || c.variants[0];
    if (task === 'clinic') return L === 'en' ? 'Open slot: ' + x.slot.en + '. She should bring ' + x.bring.en + '. If her chest feels tight or she becomes short of breath before the visit, she should go to the ER. You cannot judge her condition by phone.' : '可以掛的時段：' + x.slot.zh + '。要帶：' + x.bring.zh + '。看診前如果胸悶或喘，請直接去急診。電話裡不能判斷病情。';
    if (task === 'pharmacy') return L === 'en' ? 'The second and third fills of a chronic-condition refill prescription can be picked up within ten days before the previous supply runs out, so she can collect it now. She should bring ' + x.bring.en + '. The pharmacy can have it ready ' + x.ready.en + '. You do not change doses.' : '慢性病連續處方箋的第二、三次，可以在上一次的藥吃完前十天內領，所以現在就能領。要帶：' + x.bring.zh + '。藥局可以' + x.ready.zh + '備好。藥量不能在電話裡改。';
    if (task === 'ac') return (L === 'en' ? 'Check-up fee: NT$' + x.fee + '. Earliest visit: ' + x.when.en + '. Extra costs: ' + x.extra.en + '.' : '檢查費：' + x.fee + ' 元。最快：' + x.when.zh + '。額外費用：' + x.extra.zh + '。');
    return x.facts[L];
  }

  // 打完電話，嘟嘟帶回來給阿嬤的話（沒有模型時用這份）
  function summary(task, vs, lang) {
    var L = lang === 'en' ? 'en' : 'zh', e = ERRANDS[task];
    if (task === 'clinic') { var k = e.calls[0].variants[vs[0]] || e.calls[0].variants[0]; return L === 'en' ? 'Wang Clinic booked you for ' + k.slot.en + '. Bring ' + k.bring.en + '. If your chest feels tight or you get short of breath before then, we go to the ER.' : '王內科幫你掛了' + k.slot.zh + '，要帶' + k.bring.zh + '。在那之前如果胸悶或喘，就直接去急診。'; }
    if (task === 'pharmacy') { var p = e.calls[0].variants[vs[0]] || e.calls[0].variants[0]; return L === 'en' ? 'Ren-ai Pharmacy will have your pills ready ' + p.ready.en + '. Someone needs to bring ' + p.bring.en + '.' : '仁愛藥局' + p.ready.zh + '會把藥備好，要帶' + p.bring.zh + '去拿。'; }
    if (task === 'ac') {
      var a = e.calls[0].variants[vs[0]] || e.calls[0].variants[0], b = e.calls[1].variants[vs[1]] || e.calls[1].variants[0];
      return L === 'en'
        ? 'I called two shops. ' + e.calls[0].who.en + ' charges NT$' + a.fee + ' for a check-up and can come ' + a.when.en + '. ' + e.calls[1].who.en + ' charges NT$' + b.fee + ' and can come ' + b.when.en + '. Refrigerant is extra at both.'
        : '我問了兩家。' + e.calls[0].who.zh + '檢查 ' + a.fee + ' 元，' + a.when.zh + '能來；' + e.calls[1].who.zh + '檢查 ' + b.fee + ' 元，' + b.when.zh + '能來。補冷媒兩家都要另外算。';
    }
    if (task === 'care') return L === 'en' ? 'The 1966 line says there is help. A care manager first visits to check if you qualify. Every three years up to NT$40,000 is covered, and an ordinary household pays 30%.' : '1966 說有補助。要先請照顧管理專員到家裡看，符合資格就能用。三年最多補四萬，一般家庭自己出三成。';
    if (task === 'scam') return L === 'en' ? 'Your son says he is fine and at work. That call was a scam. Please do not send any money.' : '你兒子說他沒事，在公司上班，那通電話是詐騙。錢千萬不要匯。';
    return '';
  }

  // 阿嬤做了決定之後：要不要再打一通、跟阿嬤說什麼、要不要告訴家人
  function after(task, choice, vs, lang) {
    var L = lang === 'en' ? 'en' : 'zh', e = ERRANDS[task], out = { call: null, elder: '', family: null, record: '' };
    var en = L === 'en';
    if (task === 'ac') {
      if (choice === 0 || choice === 1) {
        var c = e.calls[choice], x = c.variants[vs[choice]] || c.variants[0];
        out.call = { idx: choice, who: c.who[L],
          agent: en ? 'Hello again, this is Dudu. Mrs. Chen would like you to come ' + x.when.en + '. Please call her before you arrive.' : '您好，我是嘟嘟，剛剛問過的陳奶奶決定請您' + x.when.zh + '過來，到之前麻煩先打給她。',
          reply: en ? 'Sure, we’ll call her before we come.' : '好，沒問題，到之前會先打電話給她。' };
        out.elder = en ? 'Booked. ' + c.who.en + ' will come ' + x.when.en + ' and call you first. I will let your daughter know too.' : '約好了，' + c.who.zh + x.when.zh + '會來，到之前會先打給你。我也跟你女兒說一聲。';
        out.family = en ? 'Mom asked Dudu to find an air-con repair. Two quotes: ' + summary('ac', vs, 'en') + ' She chose ' + c.who.en + ', coming ' + x.when.en + ' (check-up NT$' + x.fee + ').' : '媽請嘟嘟問冷氣維修。' + summary('ac', vs, 'zh') + '她選了' + c.who.zh + '，' + x.when.zh + '到家裡，檢查 ' + x.fee + ' 元。';
        out.record = en ? 'Booked ' + c.who.en + ' for ' + x.when.en + ' with her consent.' : '經阿嬤同意，約了' + c.who.zh + x.when.zh + '到府檢查。';
      } else if (choice === 2) {
        out.elder = en ? 'Okay. I will send both quotes to your daughter and tell you what she says.' : '好，我把兩家的價錢傳給你女兒，她回了我再跟你說。';
        out.family = en ? 'Mom asked Dudu to find an air-con repair. ' + summary('ac', vs, 'en') + ' She wants to hear what you think before booking.' : '媽請嘟嘟問冷氣維修。' + summary('ac', vs, 'zh') + '她想先聽你的意見再約。';
        out.record = en ? 'Quotes sent to her daughter; nothing booked.' : '兩家報價傳給女兒，還沒有預約。';
      } else {
        out.elder = en ? 'All right, nothing booked. If you change your mind, just tell me.' : '好，先不約。想約的時候再跟我說就好。';
        out.record = en ? 'Quotes collected; she chose not to book.' : '問到兩家報價，阿嬤決定先不約。';
      }
    }
    if (task === 'care') {
      if (choice === 0) {
        out.call = { idx: 0, who: e.calls[0].who[L],
          agent: en ? 'Mrs. Chen agrees to apply for an assessment. Please have the care manager call her to set a time.' : '陳奶奶同意申請長照評估，麻煩請照顧管理專員打電話跟她約時間。',
          reply: en ? 'Done, she is registered. The care manager will call her to arrange a visit.' : '好，已經幫她登記了，照專會再打電話跟她約時間到家裡。' };
        out.elder = en ? 'You are signed up. A care manager will call you to set a time to visit. I told your daughter so she can be there too.' : '登記好了，會有照顧管理專員打電話跟你約時間來家裡看。我也跟你女兒說，到時候她可以一起在。';
        out.family = en ? 'Mom asked about grab bars for the bathroom. Dudu called 1966: a care manager will visit to assess her, then up to NT$40,000 every three years is covered (ordinary households pay 30%). She agreed to apply; the care manager will call her to set a time.' : '媽想在浴室裝扶手。嘟嘟打了 1966：要先由照管專員到家裡評估，符合資格後三年最多補助四萬（一般戶自付三成）。她同意申請，照專會打給她約時間，你方便的話可以一起在。';
        out.record = en ? 'Applied for a long-term care assessment with her consent.' : '經阿嬤同意，申請長照評估。';
      } else if (choice === 1) {
        out.elder = en ? 'Okay. I will tell your daughter what 1966 said, and you two can decide together.' : '好，我把 1966 說的跟你女兒講，你們商量好再跟我說。';
        out.family = en ? 'Mom asked about grab bars for the bathroom. Dudu called 1966: a care manager visits first, then up to NT$40,000 every three years is covered (ordinary households pay 30%). She wants to talk it over with you before applying.' : '媽想在浴室裝扶手。嘟嘟打了 1966：要先由照管專員到家裡評估，符合資格後三年最多補助四萬（一般戶自付三成）。她想先跟你商量再申請。';
        out.record = en ? 'Information passed to her daughter; no application yet.' : '資訊轉給女兒，還沒有申請。';
      } else {
        out.elder = en ? 'All right. I have written down what they said in case you need it later.' : '好，我把他們說的記下來了，以後需要再拿出來。';
        out.record = en ? 'Information collected; she chose not to apply.' : '問到補助資訊，阿嬤決定先不申請。';
      }
    }
    if (task === 'scam') {
      if (choice === 0) {
        out.call = { idx: -1, who: en ? '165 Anti-Fraud Hotline' : '165 反詐騙專線',
          agent: en ? 'Hello, I am Dudu, an AI assistant reporting for Mrs. Chen. Someone called her today pretending her son was in trouble and asked for money. She did not send any.' : '您好，我是 AI 助理嘟嘟，替陳奶奶通報：今天有人打給她，假冒她兒子出事要她匯錢，她沒有匯。',
          reply: en ? 'Thank you, it is logged. Please remind her to hang up on calls like this.' : '收到，謝謝通報，已經登記了。請家人多提醒長輩，接到這種電話直接掛掉。' };
        out.elder = en ? 'I reported it to 165. You did the right thing by telling me. I have told your daughter as well.' : '已經幫你跟 165 通報了。你先跟我說是對的。我也跟你女兒說了。';
      } else {
        out.elder = en ? 'All right. You did the right thing by telling me. I have told your daughter as well.' : '好。你先跟我說是對的。我也跟你女兒說了。';
      }
      out.family = en ? 'Someone called Mom today pretending A-wei was in trouble and asked her to send money. Dudu called A-wei, who is fine. Mom did not send anything' + (choice === 0 ? ', and Dudu reported it to 165.' : '.') : '今天有人打給媽，假冒阿偉出事要她匯錢。嘟嘟打給阿偉確認他沒事，媽沒有匯錢' + (choice === 0 ? '，也已經通報 165。' : '。');
      out.record = en ? 'Suspected scam call; verified with her son; no money sent.' : '疑似詐騙電話，已跟兒子確認，沒有匯款。';
    }
    return out;
  }

  // 聽不懂阿嬤要做什麼時，先用關鍵字猜
  function matchTask(text) {
    var s = String(text || '').toLowerCase();
    var order = ['scam', 'care', 'ac'];
    for (var i = 0; i < order.length; i++) {
      var kw = ERRANDS[order[i]].kw;
      for (var j = 0; j < kw.length; j++) if (s.indexOf(kw[j].toLowerCase()) !== -1) return order[i];
    }
    return 'other';
  }
  function matchChoice(task, text) {
    var s = String(text || '').toLowerCase();
    var k = {
      ac: [[0, ['第一', '順風', 'first']], [1, ['第二', '阿明', 'second']], [2, ['女兒', '美玲', '問一下', 'daughter']], [3, ['不要', '先不', '算了', 'not now', 'no']]],
      care: [[1, ['商量', '女兒', 'daughter', 'talk']], [2, ['不用', '算了', 'no']], [0, ['好', '登記', '申請', 'yes', 'sign']]],
      scam: [[1, ['不用', '算了', 'no']], [0, ['好', '165', '報案', 'yes', 'report']]]
    }[task] || [];
    for (var i = 0; i < k.length; i++) for (var j = 0; j < k[i][1].length; j++) if (s.indexOf(k[i][1][j]) !== -1) return k[i][0];
    return -1;
  }

  return { ELDER: ELDER, FAMILY: FAMILY, ERRANDS: ERRANDS, script: script, factSheet: factSheet, summary: summary, after: after, matchTask: matchTask, matchChoice: matchChoice };
});
