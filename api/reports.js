// POST：家人回報電話裡問到的答案，後端照門檻卡給建議，並把量測和回報存進資料庫。
// GET：最近的回報紀錄（回診時給醫師看的那份）。
const { db, handler } = require('./_lib');
const Rules = require('../rules');

module.exports = handler({
  async POST({ body }, reply) {
    const { scenario, answers } = body;
    if (!Rules.validAnswers(scenario, answers)) return reply(400, { error: 'invalid scenario or answers' });

    const sc = Rules.SCENARIOS[scenario];
    const advice = Rules.advise(scenario, answers);
    const clean = {};
    sc.qs.forEach((q) => { clean[q.k] = answers[q.k]; });

    const [reading] = await db('readings', {
      method: 'POST',
      body: { ...sc.reading, zone: Rules.zoneOf(sc.reading), source: 'demo' },
    });
    const [report] = await db('family_reports', {
      method: 'POST',
      body: { reading_id: reading.id, scenario, answers: clean, advice_zone: advice.z, advice: advice.t.zh },
    });
    reply(201, { advice, reading_id: reading.id, report_id: report.id });
  },

  async GET(_, reply) {
    const rows = await db(
      'family_reports?select=id,created_at,scenario,answers,advice_zone,advice,readings(kind,sys,dia,spo2,zone)&order=created_at.desc&limit=20'
    );
    reply(200, { reports: rows });
  },
});
