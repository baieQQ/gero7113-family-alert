// 後端共用：連 Supabase 的 REST API。金鑰只放在伺服器的環境變數，瀏覽器拿不到。
const BASE = process.env.SUPABASE_URL;
const KEY = process.env.SUPABASE_KEY;

async function db(path, { method = 'GET', body } = {}) {
  if (!BASE || !KEY) throw new Error('missing SUPABASE_URL or SUPABASE_KEY');
  const r = await fetch(`${BASE}/rest/v1/${path}`, {
    method,
    headers: { apikey: KEY, 'Content-Type': 'application/json', Prefer: 'return=representation' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await r.text();
  if (!r.ok) throw new Error(`database ${r.status}: ${text.slice(0, 200)}`);
  return text ? JSON.parse(text) : null;
}

function send(res, status, data) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data));
}

// 把每支 API 包起來：只收指定的方法，出錯一律回 JSON
function handler(routes) {
  return async (req, res) => {
    const fn = routes[req.method];
    if (!fn) return send(res, 405, { error: 'method not allowed' });
    try {
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      await fn({ body, query: req.query || {} }, (status, data) => send(res, status, data));
    } catch (e) {
      console.error(e);
      send(res, 500, { error: 'server error' });
    }
  };
}

module.exports = { db, handler };
