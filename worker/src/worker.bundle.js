
const ALLOWED_ORIGINS = [
  'https://mtigang.github.io',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
];
const COLORS = ['#e74c3c', '#f1c40f', '#3498db', '#9b59b6', '#e67e22', '#1abc9c', '#ff6b9d', '#ffffff'];
const SHAPES = ['sphere', 'bauble', 'diamond'];
const rateMap = new Map();

function corsHeaders(origin) {
  const allow = origin && ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}
function json(data, status = 200, origin = null) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...corsHeaders(origin) },
  });
}
function clampText(s, max) {
  return String(s || '').replace(/\s+/g, ' ').trim().slice(0, max);
}
function isSpammy(text) {
  const t = String(text).toLowerCase();
  if ((t.match(/https?:\/\//g) || []).length > 2) return true;
  if (/(.)\1{8,}/.test(t)) return true;
  return false;
}
function rateLimit(ip, limit = 8, windowMs = 60000) {
  const now = Date.now();
  const cur = rateMap.get(ip);
  if (!cur || now - cur.t > windowMs) {
    rateMap.set(ip, { n: 1, t: now });
    return true;
  }
  if (cur.n >= limit) return false;
  cur.n += 1;
  return true;
}
function parseDevice(ua) {
  const s = String(ua || '');
  let os = 'Unknown';
  let device = 'Desktop';
  if (/android/i.test(s)) { os = 'Android'; device = 'Mobile'; }
  else if (/iphone|ipad|ipod/i.test(s)) { os = 'iOS'; device = /ipad/i.test(s) ? 'Tablet' : 'Mobile'; }
  else if (/windows/i.test(s)) os = 'Windows';
  else if (/mac os|macintosh/i.test(s)) os = 'macOS';
  else if (/linux/i.test(s)) os = 'Linux';
  let browser = 'Unknown';
  if (/edg\//i.test(s)) browser = 'Edge';
  else if (/chrome\//i.test(s)) browser = 'Chrome';
  else if (/safari/i.test(s) && !/chrome/i.test(s)) browser = 'Safari';
  else if (/firefox\//i.test(s)) browser = 'Firefox';
  return device + ' / ' + os + ' / ' + browser;
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin');
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }
    try {
      if (url.pathname === '/api/health' && request.method === 'GET') {
        return json({ ok: true, service: 'treely-api', time: new Date().toISOString() }, 200, origin);
      }
      if (url.pathname === '/api/config' && request.method === 'GET') {
        const treeId = url.searchParams.get('tree_id') || 'main';
        const row = await env.DB.prepare('SELECT * FROM trees WHERE id = ?').bind(treeId).first();
        return json({ tree: row || null }, 200, origin);
      }
      if (url.pathname === '/api/messages' && request.method === 'GET') {
        const treeId = url.searchParams.get('tree_id') || 'main';
        const page = Math.max(1, Number(url.searchParams.get('page') || 1));
        const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit') || 50)));
        const offset = (page - 1) * limit;
        const totalRow = await env.DB.prepare(
          "SELECT COUNT(*) AS c FROM messages WHERE tree_id = ? AND status = 'visible'"
        ).bind(treeId).first();
        const { results } = await env.DB.prepare(
          `SELECT id, tree_id, sender_name, message, created_at, status, ornament_color, ornament_shape
           FROM messages WHERE tree_id = ? AND status = 'visible'
           ORDER BY created_at DESC LIMIT ? OFFSET ?`
        ).bind(treeId, limit, offset).all();
        return json({ messages: results || [], total: Number(totalRow?.c || 0), page, limit }, 200, origin);
      }
      if (url.pathname === '/api/messages' && request.method === 'POST') {
        const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
        if (!rateLimit(ip)) return json({ error: 'تعداد درخواست‌ها زیاد است. کمی بعد تلاش کنید.' }, 429, origin);
        const body = await request.json().catch(() => null);
        if (!body) return json({ error: 'بدنه درخواست نامعتبر است' }, 400, origin);
        const treeId = clampText(body.tree_id || 'main', 64) || 'main';
        const sender = clampText(body.sender_name || '', 40);
        const message = clampText(body.message || '', 280);
        if (!sender || !message) return json({ error: 'نام و پیام الزامی است' }, 400, origin);
        if (sender.length < 2) return json({ error: 'نام خیلی کوتاه است' }, 400, origin);
        if (message.length < 2) return json({ error: 'پیام خیلی کوتاه است' }, 400, origin);
        if (isSpammy(sender) || isSpammy(message)) return json({ error: 'پیام نامعتبر تشخیص داده شد' }, 400, origin);
        const ua = request.headers.get('User-Agent') || '';
        const deviceInfo = parseDevice(ua);
        const id = crypto.randomUUID();
        const color = COLORS[Math.floor(Math.random() * COLORS.length)];
        const shape = SHAPES[Math.floor(Math.random() * SHAPES.length)];
        const createdAt = new Date().toISOString();
        await env.DB.prepare(
          `INSERT INTO messages (id, tree_id, sender_name, message, created_at, status, ornament_color, ornament_shape, client_ip, user_agent, device_info)
           VALUES (?, ?, ?, ?, ?, 'visible', ?, ?, ?, ?, ?)`
        ).bind(id, treeId, sender, message, createdAt, color, shape, String(ip).slice(0, 64), String(ua).slice(0, 400), deviceInfo.slice(0, 120)).run();
        return json({
          message: {
            id, tree_id: treeId, sender_name: sender, message,
            created_at: createdAt, status: 'visible', ornament_color: color, ornament_shape: shape,
          },
        }, 201, origin);
      }
      return json({ error: 'یافت نشد' }, 404, origin);
    } catch (e) {
      return json({ error: 'خطای داخلی سرور' }, 500, origin);
    }
  },
};
