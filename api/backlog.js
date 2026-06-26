// Backlog storage backed by Upstash Redis.
//   GET  -> returns the public backlog (open to everyone)
//   POST -> overwrites the backlog (requires the shared edit secret)
//
// Reads UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN from the environment.

import { Redis } from "@upstash/redis";

// Works with either the Vercel Marketplace integration (KV_REST_API_*)
// or a direct Upstash setup (UPSTASH_REDIS_REST_*).
const redis = new Redis({
  url: process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL,
  token: process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN,
});

const KEY = "public_backlog";
const BACKUP_KEY = "public_backlog:backup"; // last-known-good snapshot
const BACKUP_AT_KEY = "public_backlog:backup_at";

export default async function handler(req, res) {
  if (req.method === "GET") {
    try {
      const backlog = (await redis.get(KEY)) || [];
      return res.status(200).json({ backlog });
    } catch (err) {
      return res.status(502).json({ error: "Failed to read backlog.", detail: String(err) });
    }
  }

  if (req.method === "POST") {
    // --- Write gate: require the shared edit secret ---
    const provided = req.headers["x-edit-secret"];
    const expected = process.env.EDIT_SECRET;

    if (!expected) {
      return res
        .status(500)
        .json({ error: "Server is missing EDIT_SECRET environment variable." });
    }
    if (!provided || provided !== expected) {
      return res.status(401).json({ error: "Invalid or missing edit secret." });
    }

    // --- Validate payload ---
    // Body is auto-parsed by Vercel when Content-Type is application/json.
    const body = typeof req.body === "string" ? safeParse(req.body) : req.body;
    const backlog = body && body.backlog;

    if (!Array.isArray(backlog)) {
      return res.status(400).json({ error: "Expected { backlog: [...] }." });
    }
    if (backlog.length > 500) {
      return res.status(413).json({ error: "Backlog too large (max 500 items)." });
    }

    try {
      // Back up the current state before overwriting, so a bad write is recoverable.
      const previous = await redis.get(KEY);
      if (previous != null) {
        await redis.set(BACKUP_KEY, previous);
        await redis.set(BACKUP_AT_KEY, new Date().toISOString());
      }

      await redis.set(KEY, backlog);
      return res.status(200).json({ ok: true, count: backlog.length });
    } catch (err) {
      return res.status(502).json({ error: "Failed to save backlog.", detail: String(err) });
    }
  }

  res.setHeader("Allow", "GET, POST");
  return res.status(405).json({ error: "Method not allowed." });
}

function safeParse(s) {
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
}
