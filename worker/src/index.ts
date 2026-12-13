export interface Env {
  DB: D1Database
  ADMIN_TOKEN: string
}

const ALLOWED_ORIGINS = [
  'https://mtigang.github.io',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
]

// Canonical ornament palette (server is source of truth)
const COLORS = ['#c0392b', '#d4a017', '#2e86de', '#2f855a', '#8b5cf6']
const SHAPES = ['sphere', 'bauble', 'diamond']

const MAX_NAME = 40
const MAX_MSG = 1000
const MAX_BODY_BYTES = 16384
const POST_LIMIT = 8
const POST_WINDOW_MS = 60_000
const GET_LIMIT = 120
const GET_WINDOW_MS = 60_000

function corsHeaders(origin: string | null): HeadersInit {
  const allow =
    origin && ALLOWED_ORIGINS.some((o) => origin === o || origin.startsWith(o))
      ? origin
      : ALLOWED_ORIGINS[0]
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  }
}

function json(data: unknown, status = 200, origin: string | null = null) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...corsHeaders(origin),
    },
  })
}

function isOwner(request: Request, env: Env): boolean {
  const authorization = request.headers.get('Authorization') || ''
  return Boolean(env.ADMIN_TOKEN) && authorization === `Bearer ${env.ADMIN_TOKEN}`
}

function clientIp(request: Request): string {
  return (
    request.headers.get('CF-Connecting-IP') ||
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'unknown'
  )
}

function clampText(s: string, max: number) {
  return s.replace(/\s+/g, ' ').trim().slice(0, max)
}

function normalizeForFingerprint(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
}

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input)
  const buf = await crypto.subtle.digest('SHA-256', data)
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

function isSpammy(text: string): boolean {
  const t = text.toLowerCase()
  if ((t.match(/https?:\/\//g) || []).length > 2) return true
  if (/(.)\1{8,}/.test(t)) return true
  if (/[\u0400-\u04FF]{20,}/.test(text) && !/[\u0600-\u06FF]/.test(text)) {
    // optional: don't hard-block
  }
  return false
}

function parseDevice(ua: string): string {
  const s = ua || ''
  let os = 'Unknown'
  let device = 'Desktop'
  if (/android/i.test(s)) {
    os = 'Android'
    device = 'Mobile'
  } else if (/iphone|ipad|ipod/i.test(s)) {
    os = 'iOS'
    device = /ipad/i.test(s) ? 'Tablet' : 'Mobile'
  } else if (/windows/i.test(s)) os = 'Windows'
  else if (/mac os|macintosh/i.test(s)) os = 'macOS'
  else if (/linux/i.test(s)) os = 'Linux'
  let browser = 'Unknown'
  if (/edg\//i.test(s)) browser = 'Edge'
  else if (/chrome\//i.test(s)) browser = 'Chrome'
  else if (/safari/i.test(s) && !/chrome/i.test(s)) browser = 'Safari'
  else if (/firefox\//i.test(s)) browser = 'Firefox'
  return `${device} / ${os} / ${browser}`
}

function pickFromId(id: string, list: string[]): string {
  let h = 2166136261
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return list[(h >>> 0) % list.length]
}

/** Durable rate limit in D1. failOpen=true → allow on DB errors (availability). */
async function rateLimitDurable(
  env: Env,
  key: string,
  limit: number,
  windowMs: number,
  failOpen = true,
): Promise<{ ok: boolean; remaining: number }> {
  const now = Date.now()
  const windowStart = now - (now % windowMs)
  const k = `${key}:${windowStart}`
  try {
    await env.DB.prepare(
      `CREATE TABLE IF NOT EXISTS rate_limits (
        key TEXT PRIMARY KEY,
        count INTEGER NOT NULL,
        window_start INTEGER NOT NULL
      )`,
    ).run()

    // cleanup old windows occasionally (best-effort)
    if (Math.random() < 0.02) {
      await env.DB.prepare(`DELETE FROM rate_limits WHERE window_start < ?`)
        .bind(now - windowMs * 3)
        .run()
    }

    const row = await env.DB.prepare(`SELECT count, window_start FROM rate_limits WHERE key = ?`)
      .bind(k)
      .first<{ count: number; window_start: number }>()

    if (!row) {
      await env.DB.prepare(
        `INSERT INTO rate_limits (key, count, window_start) VALUES (?, 1, ?)`,
      )
        .bind(k, windowStart)
        .run()
      return { ok: true, remaining: limit - 1 }
    }

    if (row.count >= limit) {
      return { ok: false, remaining: 0 }
    }

    await env.DB.prepare(`UPDATE rate_limits SET count = count + 1 WHERE key = ?`).bind(k).run()
    return { ok: true, remaining: Math.max(0, limit - row.count - 1) }
  } catch (e) {
    console.error('rate_limit_error')
    if (failOpen) return { ok: true, remaining: limit }
    return { ok: false, remaining: 0 }
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get('Origin')
    const url = new URL(request.url)

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(origin) })
    }

    try {
      if (url.pathname === '/api/health' && request.method === 'GET') {
        return json({ ok: true, service: 'treely-api', time: new Date().toISOString() }, 200, origin)
      }

      if (url.pathname === '/api/config' && request.method === 'GET') {
        const treeId = url.searchParams.get('tree_id') || 'main'
        const row = await env.DB.prepare('SELECT * FROM trees WHERE id = ?').bind(treeId).first()
        const countRow = await env.DB.prepare(
          `SELECT COUNT(*) AS c FROM messages WHERE tree_id = ? AND status = 'visible'`,
        )
          .bind(treeId)
          .first<{ c: number }>()
        return json(
          {
            tree: row || null,
            messageCount: Number(countRow?.c || 0),
            limits: { maxName: MAX_NAME, maxMessage: MAX_MSG },
          },
          200,
          origin,
        )
      }

      if (url.pathname === '/api/owner/messages' && request.method === 'GET') {
        if (!isOwner(request, env)) {
          return json({ error: 'دسترسی غیرمجاز' }, 401, origin)
        }
        const res = await env.DB.prepare(
          `SELECT id, tree_id, sender_name, message, created_at, status, ornament_color, ornament_shape
           FROM messages ORDER BY created_at DESC LIMIT 300`,
        ).all()
        return json({ messages: res.results || [] }, 200, origin)
      }

      if (url.pathname === '/api/messages' && request.method === 'GET') {
        const ip = clientIp(request)
        const rl = await rateLimitDurable(env, `get:${ip}`, GET_LIMIT, GET_WINDOW_MS, true)
        if (!rl.ok) {
          return json({ error: 'تعداد درخواست‌ها زیاد است. کمی بعد تلاش کنید.' }, 429, origin)
        }

        const treeId = url.searchParams.get('tree_id') || 'main'
        const limit = Math.min(50, Math.max(1, Number(url.searchParams.get('limit') || 40)))
        // Cursor: created_at ISO of last item (older than this)
        const before = url.searchParams.get('before')
        const page = Math.max(1, Number(url.searchParams.get('page') || 1))

        const totalRow = await env.DB.prepare(
          `SELECT COUNT(*) AS c FROM messages WHERE tree_id = ? AND status = 'visible'`,
        )
          .bind(treeId)
          .first<{ c: number }>()

        let results: Record<string, unknown>[] = []
        if (before) {
          const res = await env.DB.prepare(
            `SELECT id, tree_id, sender_name, message, created_at, status, ornament_color, ornament_shape
             FROM messages
             WHERE tree_id = ? AND status = 'visible' AND created_at < ?
             ORDER BY created_at DESC
             LIMIT ?`,
          )
            .bind(treeId, before, limit)
            .all()
          results = (res.results || []) as Record<string, unknown>[]
        } else if (page > 1) {
          const offset = (page - 1) * limit
          const res = await env.DB.prepare(
            `SELECT id, tree_id, sender_name, message, created_at, status, ornament_color, ornament_shape
             FROM messages
             WHERE tree_id = ? AND status = 'visible'
             ORDER BY created_at DESC
             LIMIT ? OFFSET ?`,
          )
            .bind(treeId, limit, offset)
            .all()
          results = (res.results || []) as Record<string, unknown>[]
        } else {
          const res = await env.DB.prepare(
            `SELECT id, tree_id, sender_name, message, created_at, status, ornament_color, ornament_shape
             FROM messages
             WHERE tree_id = ? AND status = 'visible'
             ORDER BY created_at DESC
             LIMIT ?`,
          )
            .bind(treeId, limit)
            .all()
          results = (res.results || []) as Record<string, unknown>[]
        }

        const nextCursor =
          results.length === limit
            ? String(results[results.length - 1]?.created_at || '')
            : null

        return json(
          {
            messages: results,
            total: Number(totalRow?.c || 0),
            limit,
            next_cursor: nextCursor,
            has_more: Boolean(nextCursor),
          },
          200,
          origin,
        )
      }

      if (url.pathname === '/api/messages' && request.method === 'POST') {
        const ip = clientIp(request)
        const rl = await rateLimitDurable(env, `post:${ip}`, POST_LIMIT, POST_WINDOW_MS, true)
        if (!rl.ok) {
          return json({ error: 'تعداد درخواست‌ها زیاد است. کمی بعد تلاش کنید.' }, 429, origin)
        }

        const contentType = request.headers.get('content-type') || ''
        if (!contentType.includes('application/json')) {
          return json({ error: 'نوع محتوا نامعتبر است' }, 415, origin)
        }

        const raw = await request.text()
        if (raw.length > MAX_BODY_BYTES) {
          return json({ error: 'حجم درخواست بیش از حد مجاز است' }, 413, origin)
        }

        let body: { tree_id?: string; sender_name?: string; message?: string; ornament_color?: string } | null = null
        try {
          body = JSON.parse(raw)
        } catch {
          return json({ error: 'بدنه درخواست نامعتبر است' }, 400, origin)
        }
        if (!body || typeof body !== 'object') {
          return json({ error: 'بدنه درخواست نامعتبر است' }, 400, origin)
        }

        const treeId = clampText(String(body.tree_id || 'main'), 64) || 'main'
        const sender = clampText(String(body.sender_name || ''), MAX_NAME)
        const message = clampText(String(body.message || ''), MAX_MSG)

        if (!sender || !message) return json({ error: 'نام و پیام الزامی است' }, 400, origin)
        if (sender.length < 2) return json({ error: 'نام خیلی کوتاه است' }, 400, origin)
        if (message.length < 2) return json({ error: 'پیام خیلی کوتاه است' }, 400, origin)
        if (isSpammy(sender) || isSpammy(message)) {
          return json({ error: 'پیام نامعتبر تشخیص داده شد' }, 400, origin)
        }

        // Near-duplicate protection (same IP + same normalized text within 10 minutes)
        const fp = await sha256Hex(`${ip}|${normalizeForFingerprint(message)}`)
        try {
          await env.DB.prepare(
            `CREATE TABLE IF NOT EXISTS message_fingerprints (
              fingerprint TEXT PRIMARY KEY,
              created_at TEXT NOT NULL
            )`,
          ).run()
          const recent = await env.DB.prepare(
            `SELECT fingerprint FROM message_fingerprints WHERE fingerprint = ? AND created_at > ?`,
          )
            .bind(fp, new Date(Date.now() - 10 * 60 * 1000).toISOString())
            .first()
          if (recent) {
            return json({ error: 'پیام مشابه اخیراً ثبت شده است' }, 409, origin)
          }
        } catch {
          console.error('fingerprint_check_error')
        }

        const id = crypto.randomUUID()
        const requestedColor = String(body.ornament_color || '').toLowerCase()
        const color = COLORS.includes(requestedColor) ? requestedColor : pickFromId(id, COLORS)
        const shape = pickFromId(id, SHAPES)
        const createdAt = new Date().toISOString()
        const ua = request.headers.get('User-Agent') || ''
        const deviceInfo = parseDevice(ua)

        await env.DB.prepare(
          `INSERT INTO messages (id, tree_id, sender_name, message, created_at, status, ornament_color, ornament_shape, client_ip, user_agent, device_info)
           VALUES (?, ?, ?, ?, ?, 'hidden', ?, ?, ?, ?, ?)`,
        )
          .bind(
            id,
            treeId,
            sender,
            message,
            createdAt,
            color,
            shape,
            String(ip).slice(0, 64),
            String(ua).slice(0, 400),
            deviceInfo.slice(0, 120),
          )
          .run()

        try {
          await env.DB.prepare(
            `INSERT OR REPLACE INTO message_fingerprints (fingerprint, created_at) VALUES (?, ?)`,
          )
            .bind(fp, createdAt)
            .run()
        } catch {
          /* non-fatal */
        }

        return json(
          {
            message: {
              id,
              tree_id: treeId,
              sender_name: sender,
              message,
              created_at: createdAt,
              status: 'hidden',
              ornament_color: color,
              ornament_shape: shape,
            },
          },
          201,
          origin,
        )
      }

      return json({ error: 'یافت نشد' }, 404, origin)
    } catch (e) {
      console.error('server_error')
      return json({ error: 'خطای داخلی سرور' }, 500, origin)
    }
  },
}
