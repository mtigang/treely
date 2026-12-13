# TREELY

درخت مجازی شخصی زمستانی با پیام‌های مهمان‌ها.

## لینک‌ها
- فرانت: https://mtigang.github.io/treely/
- API: https://treely-api.omidrad1379620.workers.dev
- Health: https://treely-api.omidrad1379620.workers.dev/api/health

## تکنولوژی
- Frontend: React, TypeScript, Vite, Three.js, R3F
- Backend: Cloudflare Workers + D1
- Hosting: GitHub Pages

## API
- `GET /api/health`
- `GET /api/config?tree_id=main`
- `GET /api/messages?tree_id=main&page=1&limit=50`
- `POST /api/messages` با `{ tree_id, sender_name, message }`

## توسعه
```bash
npm install
npm run dev
```

## سفارشی‌سازی درخت
فایل `src/config/tree.ts`
