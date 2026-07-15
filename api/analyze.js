// Vercel serverless function — runs on the server, NOT in the browser.
// Your Anthropic key lives here as an env var and never reaches the phone.
// The client sends only the photo + goal + target; this builds the prompt,
// calls Claude, and returns clean JSON.

const GOALS = {
  cut: "Cutting (losing fat, keeping muscle)",
  maintain: "Maintain (holding steady)",
  bulk: "Bulking (building muscle)",
};

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Use POST." });
  }
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) {
    return res.status(500).json({ error: "Server missing ANTHROPIC_API_KEY." });
  }

  try {
    const { base64, media_type, goal = "cut", target = 2000 } = req.body || {};
    if (!base64 || !media_type) {
      return res.status(400).json({ error: "Missing image data." });
    }

    const prompt =
      `You are a nutrition estimator for a post-gym meal tracker. The user's goal is ` +
      `"${GOALS[goal] || GOALS.cut}", daily calorie target ~${target} kcal. ` +
      `Look at the plate and estimate its nutrition. Respond with ONLY raw JSON, no markdown, ` +
      `in exactly this shape:\n` +
      `{"items":[{"name":"string","calories":number}],` +
      `"total":{"calories":number,"protein":number,"carbs":number,"fat":number,"fiber":number,"sugar":number},` +
      `"balanced":boolean,"balanceReason":"one short sentence",` +
      `"goalFit":"good|ok|off","goalReason":"one short sentence on fit with the goal",` +
      `"confidence":"high|medium|low"}\n` +
      `Grams for protein/carbs/fat/fiber/sugar. Estimate portions from visual size. Always give best numeric estimates.`;

    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": key,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-6",
        max_tokens: 1000,
        messages: [{
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type, data: base64 } },
            { type: "text", text: prompt },
          ],
        }],
      }),
    });

    if (!r.ok) {
      const detail = await r.text();
      return res.status(502).json({ error: "Claude API error.", detail });
    }

    const data = await r.json();
    const text = (data.content || []).map((b) => b.text || "").join("").trim();
    const clean = text.replace(/```json|```/g, "").trim();
    const match = clean.match(/\{[\s\S]*\}/);
    const parsed = JSON.parse(match ? match[0] : clean);
    return res.status(200).json(parsed);
  } catch (e) {
    return res.status(502).json({ error: "Couldn't read that plate.", detail: String(e) });
  }
}
