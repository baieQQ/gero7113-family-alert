// 同學扮家人做測試時的作答。
// POST：存一筆（看到哪個版本、哪個情境、選了什麼、花幾秒）。
// GET：甲版和乙版的統計。
const { db, handler } = require('./_lib');
const Rules = require('../rules');

module.exports = handler({
  async POST({ body }, reply) {
    const { version, scenario } = body;
    const choice = Number(body.choice);
    const seconds = Math.round(Number(body.seconds));
    const ok =
      (version === 'a' || version === 'b') &&
      Object.prototype.hasOwnProperty.call(Rules.SCENARIOS, scenario) &&
      Number.isInteger(choice) && choice >= 0 && choice < Rules.TEST_OPTS.length &&
      Number.isFinite(seconds) && seconds >= 0;
    if (!ok) return reply(400, { error: 'invalid response' });

    const [row] = await db('test_responses', {
      method: 'POST',
      body: { version, scenario, choice, seconds: Math.min(seconds, 3600) },
    });
    reply(201, { id: row.id });
  },

  async GET(_, reply) {
    const rows = await db('test_responses?select=version,scenario,choice,seconds&order=created_at.desc&limit=2000');
    const stats = {};
    for (const v of ['a', 'b']) stats[v] = { n: 0, choices: Rules.TEST_OPTS.map(() => 0), avgSeconds: null };
    const sums = { a: 0, b: 0 };
    for (const r of rows) {
      const s = stats[r.version];
      s.n += 1; s.choices[r.choice] += 1; sums[r.version] += r.seconds;
    }
    for (const v of ['a', 'b']) if (stats[v].n) stats[v].avgSeconds = Math.round(sums[v] / stats[v].n);
    reply(200, { total: rows.length, options: Rules.TEST_OPTS, stats });
  },
});
