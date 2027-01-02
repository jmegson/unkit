// Creates (POST) and checks (GET) the Stripe Checkout Session behind /checkout/.
//
// STRIPE_SECRET_KEY and STRIPE_PUBLISHABLE_KEY are Vercel environment variables:
// live keys for Production, sandbox keys for Preview. For live, a restricted key
// with just "Checkout Sessions: Write" is enough. Never put keys in this repo.
// With no keys set, /checkout/ sends buyers to the Payment Link.
//
// Settings here mirror the live Payment Link (plink_1Un6pMRxs04zuuExPqmCY79i),
// which stays on as the fallback. If the ship date or refund terms change,
// update both.
const STRIPE_VERSION = "2026-12-16.endive";
// Ship date on the invoice, e.g. "by mid-February 2027". "" = no date. Same as js/config.js.
const SHIP_WINDOW = "";
const LIVE_PRICE = "price_1Ukc2VRxs04zuuExk9LG68Rk";
const SANDBOX_PRICE = "price_1UkawTRsAkgVL1OWnQRgW0kr";

// "Free croutons for life" ends at midnight ET after January 7 (also in js/config.js).
const OFFER_ENDS = Date.parse("2027-01-08T00:00:00-05:00");

function stripe(path, form) {
  return fetch("https://api.stripe.com/v1/checkout/sessions" + path, {
    method: form ? "POST" : "GET",
    headers: {
      Authorization: "Bearer " + process.env.STRIPE_SECRET_KEY,
      "Stripe-Version": STRIPE_VERSION
    },
    body: form ? new URLSearchParams(form) : undefined,
    signal: AbortSignal.timeout(8000)
  }).then(async function (r) {
    const data = await r.json();
    if (!r.ok) throw new Error((data.error && data.error.message) || "Stripe " + r.status);
    return data;
  });
}

function origin(req) {
  const host = String(req.headers.host || "");
  return /^[a-z0-9-]+\.vercel\.app$/.test(host) ? "https://" + host : "https://unkit.co";
}

// Says which key is missing or in the wrong place, never its value.
function keyProblem(secret, publishable) {
  const s = /^(sk|rk)_(live|test)_/.exec(secret);
  const p = /^pk_(live|test)_/.exec(publishable);
  if (!s) return "STRIPE_SECRET_KEY is " + (secret ? "not a secret key" : "missing");
  if (!p) return "STRIPE_PUBLISHABLE_KEY is " + (publishable ? "not a publishable key" : "missing");
  if (s[2] !== p[1]) return "the two keys are from different Stripe accounts";
  if (process.env.VERCEL_ENV === "preview" && s[2] === "live") return "live keys are set on Preview";
  if (process.env.VERCEL_ENV === "production" && s[2] === "test") return "sandbox keys are set on Production";
  return "";
}

module.exports = async function (req, res) {
  res.setHeader("Cache-Control", "no-store");
  const key = process.env.STRIPE_SECRET_KEY || "";
  const publishableKey = process.env.STRIPE_PUBLISHABLE_KEY || "";
  const problem = keyProblem(key, publishableKey);
  if (problem) return res.status(503).json({ error: "not_configured", problem: problem });

  try {
    if (req.method === "GET") {
      const id = String((req.query && req.query.session_id) || "");
      if (!/^cs_(live|test)_[A-Za-z0-9]+$/.test(id)) return res.status(400).json({ error: "bad_session" });
      const s = await stripe("/" + id);
      return res.status(200).json({ status: s.status });
    }
    if (req.method !== "POST") return res.status(405).json({ error: "method" });

    // Ad angle + ad name, same format the Payment Link used.
    const ref = String((req.query && req.query.ref) || "").replace(/[^A-Za-z0-9_-]/g, "-").slice(0, 200);
    const offer = (req.query && req.query.offer) === "1" && Date.now() < OFFER_ENDS;
    const test = String((req.query && req.query.test) || "");
    const form = {
      ui_mode: "embedded_page",
      mode: "payment",
      "line_items[0][price]": /_test_/.test(key) ? SANDBOX_PRICE : LIVE_PRICE,
      "line_items[0][quantity]": "1",
      "automatic_tax[enabled]": "true",
      billing_address_collection: "required",
      "shipping_address_collection[allowed_countries][0]": "US",
      "invoice_creation[enabled]": "true",
      "invoice_creation[invoice_data][description]": (SHIP_WINDOW ? "Ships " + SHIP_WINDOW + ". " : "") + "Fully refundable until it ships.",
      "custom_text[submit][message]": "Full refund anytime before it ships. Ships to the lower 48 states.",
      "branding_settings[background_color]": "#FFFCF5",
      "branding_settings[button_color]": "#1F4D3A",
      "branding_settings[border_style]": "rounded",
      // Cards finish on the page. Methods that leave the site (Klarna, Cash App)
      // come back here, and the page checks they really paid before /thanks/.
      redirect_on_completion: "if_required",
      return_url: origin(req) + "/checkout/?session_id={CHECKOUT_SESSION_ID}"
    };
    if (["email", "croutons", "both"].includes(test)) form["metadata[test]"] = test;
    if (offer) {
      // On the order and the emailed invoice, so the promise is on record.
      form["metadata[offer]"] = "croutons_for_life";
      form["invoice_creation[invoice_data][description]"] +=
        " Includes free croutons in this box and every box you order after it.";
    }
    if (ref) form.client_reference_id = ref;
    const s = await stripe("", form);
    return res.status(200).json({
      id: s.id,
      offer: offer,
      clientSecret: s.client_secret,
      publishableKey: publishableKey
    });
  } catch (e) {
    console.error("checkout:", e.message);
    return res.status(502).json({ error: "stripe" });
  }
};
