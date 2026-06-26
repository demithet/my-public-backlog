// Serverless proxy for the RAWG Games API.
// Keeps RAWG_API_KEY server-side so it never ships to the browser.

export default async function handler(req, res) {
  const query = (req.query.q || req.query.search || "").toString().trim();

  if (!query) {
    return res.status(400).json({ error: "Missing search query (?q=...)" });
  }

  const key = process.env.RAWG_API_KEY;
  if (!key) {
    return res
      .status(500)
      .json({ error: "Server is missing RAWG_API_KEY environment variable." });
  }

  const url =
    `https://api.rawg.io/api/games?key=${key}` +
    `&search=${encodeURIComponent(query)}&page_size=6`;

  try {
    const rawgRes = await fetch(url);
    if (!rawgRes.ok) {
      return res
        .status(rawgRes.status)
        .json({ error: `RAWG responded with ${rawgRes.status}` });
    }

    const data = await rawgRes.json();

    // Trim to just what the frontend needs.
    const results = (data.results || []).map((g) => ({
      id: g.id,
      name: g.name,
      background_image: g.background_image || null,
      released: g.released || null,
      platforms: (g.platforms || [])
        .map((p) => p && p.platform && p.platform.name)
        .filter(Boolean),
    }));

    // Search results can be cached briefly at the edge — they rarely change.
    res.setHeader("Cache-Control", "s-maxage=600, stale-while-revalidate=86400");
    return res.status(200).json({ results });
  } catch (err) {
    return res.status(502).json({ error: "Failed to reach RAWG.", detail: String(err) });
  }
}
