// 檢查嘟嘟的代辦任務：劇本、摘要、阿嬤做決定之後要不要告訴家人
const assert = require('assert');
const E = require('../errands');

assert.strictEqual(E.matchTask('冷氣都不冷'), 'ac');
assert.strictEqual(E.matchTask('浴室想裝扶手有補助嗎'), 'care');
assert.strictEqual(E.matchTask('有人說我兒子出事要我匯錢'), 'scam');
assert.strictEqual(E.matchTask('幫我唱首歌'), 'other');
assert.strictEqual(E.matchChoice('ac', '約第二家'), 1);
assert.strictEqual(E.matchChoice('scam', '不用了'), 1);

// 每個任務、每通電話、每個版本，劇本和事實都要有中英兩版
for (const [task, t] of Object.entries(E.ERRANDS)) {
  t.calls.forEach((c, i) => c.variants.forEach((_, v) => {
    for (const lang of ['zh', 'en']) {
      assert.ok(E.script(task, i, 0, v, lang), `${task} script ${lang}`);
      assert.ok(E.factSheet(task, i, v, lang), `${task} facts ${lang}`);
    }
  }));
  assert.ok(E.summary(task, t.calls.map(() => 0), 'zh'), task + ' summary');
}

// 有人要到家裡、跟錢有關的事，一定告訴家人
assert.ok(E.after('ac', 0, [0, 0], 'zh').family, 'booking a visit tells the family');
assert.ok(!E.after('ac', 3, [0, 0], 'zh').family, 'not booking tells no one');
assert.ok(E.after('scam', 1, [0], 'zh').family, 'scam always tells the family');
assert.ok(E.after('scam', 0, [0], 'en').call, 'reporting calls 165');
console.log('errands ok');
