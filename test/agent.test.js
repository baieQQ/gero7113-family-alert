// 檢查插件的判斷：誰會被通知
const assert = require('assert');
const F = require('../agent-flows');
const to = (flow, a) => F.decide(flow, a).to.join(',');

assert.strictEqual(to('high', { sym: 2, med: 0, re: 0 }), 'hospital,family,log');
assert.strictEqual(to('high', { sym: 0, med: 0, re: 2, re_value: '168 / 98' }), 'family,log');
assert.strictEqual(to('high', { sym: 0, re: 1 }), 'log');
assert.ok(F.validAnswers('high', { sym: 0, re: 1 }), 'med comes from the pill box');
assert.strictEqual(F.withAuto('high', { sym: 0, re: 1, med: 0 }).med, 1, 'browser cannot override the pill box');
assert.ok(F.decide('high', { sym: 0, re: 0 }).elder.zh.indexOf('藥盒') !== -1);
assert.strictEqual(to('high', { sym: 0, med: 0, re: 0 }), 'log');
assert.strictEqual(to('ok', {}), 'log');
assert.strictEqual(to('none', { why: 0 }), 'log');
assert.strictEqual(to('none', { why: 1 }), 'family,log');
assert.strictEqual(to('none', { why: 3 }), 'family,log');
assert.strictEqual(to('pill', { why: 1 }), 'family,log');
assert.strictEqual(to('pill', { why: 3 }), 'log');
assert.strictEqual(to('pill', { why: 4 }), 'family,log');
assert.strictEqual(to('pill', { red: true, said: '胸口好悶' }), 'hospital,family,log');

assert.ok(F.validAnswers('pill', { why: 4 }));
assert.ok(!F.validAnswers('pill', { why: 5 }));
assert.ok(!F.validAnswers('none', { why: 4 }));
assert.ok(F.validAnswers('high', { sym: 0, med: 2, re: 3 }));

assert.strictEqual(F.matchLocal('high', 'sym', '有一點頭暈'), 1);
assert.strictEqual(F.matchLocal('high', 'sym', '沒有啦都很好'), 0);
assert.strictEqual(F.matchLocal('high', 'med', '還沒吃'), 1);
assert.strictEqual(F.matchLocal('pill', 'why', '藥已經吃完了'), 1);
assert.strictEqual(F.matchLocal('pill', 'why', '吃了會不舒服不想吃'), 2);
assert.ok(F.redFlag('我胸口好悶'));
assert.ok(!F.redFlag('今天還好'));
// 每段給長輩和家人的話都要有中英兩版
for (const [flow, a] of [['high', { sym: 0, med: 1, re: 2 }], ['none', { why: 2 }], ['pill', { why: 2 }], ['high', { red: true, said: 'x' }]]) {
  const d = F.decide(flow, a);
  for (const k of ['elder', 'family', 'hospital', 'record']) if (d[k]) assert.ok(d[k].zh && d[k].en, flow + ' ' + k);
}
console.log('agent ok');
