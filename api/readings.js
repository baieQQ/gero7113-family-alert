// GET：最近 14 筆量測，首頁那一排燈和回診摘要用。
const { db, handler } = require('./_lib');

module.exports = handler({
  async GET(_, reply) {
    const rows = await db('readings?select=id,measured_at,kind,sys,dia,spo2,zone&order=measured_at.desc&limit=14');
    reply(200, { readings: rows });
  },
});
