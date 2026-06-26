# My Public Backlog

A lightweight, cloud-synced video game backlog. **Reading is public** — anyone can
browse the grid. **Editing is gated** behind a shared secret you set once per device.

- **Frontend:** vanilla HTML/JS + Tailwind (CDN) + FontAwesome
- **Hosting:** Vercel
- **Database:** Upstash Redis (a single JSON array under the `public_backlog` key)
- **Game data + art:** [RAWG Video Games Database API](https://rawg.io/apidocs)

Features: search + add games, drag-and-drop / arrow reordering, a live backlog
count, a per-game free-text note shown on the card, a single platform badge
(hierarchy: **PC → Switch 2 → Switch → others A–Z**), on-the-fly RAWG image
resizing, and **installable PWA** support (offline launch via service worker).

---

## How it works

| File | Role |
|------|------|
| `index.html` | The whole UI: search, grid, drag-and-drop, mobile arrows, sync indicator |
| `api/search.js` | Serverless proxy to RAWG (hides your API key) |
| `api/backlog.js` | `GET` returns the backlog (public); `POST` overwrites it (needs the edit secret) |

Every write first snapshots the previous state to `public_backlog:backup` in Redis,
so a bad overwrite is recoverable.

---

## Deploy (≈10 minutes)

### 1. Get your keys
- **RAWG:** sign up at <https://rawg.io/apidocs> → copy your API key.
- **Upstash:** create a free Redis database at <https://upstash.com> →
  from the database page copy the **REST URL** and **REST token**.

### 2. Import to Vercel
- Go to <https://vercel.com>, log in with GitHub, **Import** this repo.
- Add these **Environment Variables** (Settings → Environment Variables):

  | Name | Value |
  |------|-------|
  | `RAWG_API_KEY` | your RAWG key |
  | `EDIT_SECRET` | **any strong random string you choose** — this is the edit password |

  The Redis credentials are added automatically by the **Vercel Marketplace → Upstash**
  integration as `KV_REST_API_URL` / `KV_REST_API_TOKEN`. `api/backlog.js` reads those,
  and falls back to `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` if you wire
  Upstash up manually instead.

- Deploy. Done.

> ⚠️ **Never commit these values.** They live only in Vercel. If one leaks, rotate it.

### 3. Edit from any device
The first time you add/remove/reorder a game, the app prompts for the edit secret
and stores it in that browser's `localStorage`. Browsing needs nothing.

---

## Notes & limitations
- **Last-writer-wins:** the whole backlog is overwritten on each save. Editing the
  same backlog from two devices simultaneously can clobber one set of changes.
  Fine for a personal backlog.
- **Max 500 items** per backlog (guard in `api/backlog.js`).
- RAWG free tier is ~20k requests/month; search results are edge-cached for 10 minutes.
