// Saves the "Not ready? Tell me when it ships" form from /checkout/.
//
// It goes into the metadata of the Stripe Checkout Session that page already
// opened, so no extra database or key is needed: the same restricted key
// ("Checkout Sessions: Write") covers it.
const STRIPE_VERSION = "2026-12-16.endive";
const REASONS = ["price", "wait", "new_brand", "too_many", "food"];

module.exports = async function (req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "method" });
  const key = process.env.STRIPE_SECRET_KEY || "";
  if (!key) return res.status(503).json({ error: "not_configured" });

  let body;
  try { body = req.body || {}; } catch (e) { return res.status(400).json({ error: "bad_json" }); }
  const id = String(body.session_id || "");
  const email = String(body.email || "").trim();
  if (!/^cs_(live|test)_[A-Za-z0-9]+$/.test(id)) return res.status(400).json({ error: "bad_session" });
  if (email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: "bad_email" });

  const reasons = (Array.isArray(body.reasons) ? body.reasons : []).filter(function (r) { return REASONS.includes(r); });
  const form = {
    "metadata[notify_email]": email,
    "metadata[notify_reasons]": Array.from(new Set(reasons)).join(","),
    "metadata[notify_note]": String(body.note || "").trim().slice(0, 400),
    "metadata[notify_at]": new Date().toISOString()
  };
  try {
    const r = await fetch("https://api.stripe.com/v1/checkout/sessions/" + id, {
      method: "POST",
      headers: { Authorization: "Bearer " + key, "Stripe-Version": STRIPE_VERSION },
      body: new URLSearchParams(form),
      signal: AbortSignal.timeout(8000)
    });
    if (!r.ok) {
      const data = await r.json().catch(function () { return {}; });
      throw new Error((data.error && data.error.message) || "Stripe " + r.status);
    }
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error("notify:", e.message);
    return res.status(502).json({ error: "stripe" });
  }
};
