// 門檻卡規則的檢查：node test/rules.test.js
const assert = require('assert');
const R = require('../rules');

assert.strictEqual(R.zoneOf({ kind: 'bp', sys: 126, dia: 78 }), 'g');
assert.strictEqual(R.zoneOf({ kind: 'bp', sys: 138, dia: 80 }), 'y');
assert.strictEqual(R.zoneOf({ kind: 'bp', sys: 130, dia: 101 }), 'r');
assert.strictEqual(R.zoneOf({ kind: 'spo2', spo2: 91 }), 'r');
assert.strictEqual(R.zoneOf({ kind: 'spo2', spo2: 95 }), 'g');
assert.strictEqual(R.zoneOf({ kind: 'none' }), 'n');

assert.strictEqual(R.advise('high', { sym: 3, med: 0, re: 0 }).z, 'r');
assert.strictEqual(R.advise('high', { sym: 0, med: 0, re: 2 }).z, 'r');
assert.strictEqual(R.advise('high', { sym: 0, med: 0, re: 1 }).z, 'y');
assert.strictEqual(R.advise('high', { sym: 0, med: 0, re: 0 }).z, 'g');
assert.ok(R.advise('high', { sym: 0, med: 1, re: 0 }).extra);
assert.strictEqual(R.advise('spo2', { sym: 0, re: 0 }).z, 'g');
assert.strictEqual(R.advise('spo2', { sym: 2, re: 0 }).z, 'r');
assert.strictEqual(R.advise('none', { why: 3 }).z, 'r');

assert.ok(R.validAnswers('high', { sym: 0, med: 1, re: 2 }));
assert.ok(!R.validAnswers('high', { sym: 0, med: 1 }));
assert.ok(!R.validAnswers('high', { sym: 9, med: 1, re: 2 }));
assert.ok(!R.validAnswers('ok', {}));
assert.ok(!R.validAnswers('nope', { sym: 0 }));
assert.strictEqual(typeof R.advise('high', { sym: 0, med: 0, re: 0 }).t.en, 'string');
assert.strictEqual(typeof R.SCENARIOS.high.qs[0].opts[0].zh, 'string');
console.log('rules ok');
