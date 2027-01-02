// ===== Fill these in before launching ads =====
window.UNKIT = {
  // Stripe Payment Link for the $89 box (Stripe dashboard > Payment Links).
  // LIVE link (plink_1Un6pMRxs04zuuExPqmCY79i). Sandbox: https://buy.stripe.com/test_14A3cx3VQgErflU6MN7AI00
  // Redirects to https://unkit.co/thanks/?paid=1
  // Backup only: buyers go here if the form on /checkout/ can't load.
  STRIPE_LINK: "https://buy.stripe.com/00wdRb2SL5ls7yF5A00Ba00",
  // Meta Pixel ID (Events Manager > Data sources). Leave "" to disable.
  META_PIXEL_ID: "1844407480221777",
  // Ship date shown to buyers on every page, e.g. "by mid-February 2027".
  // "" = no date anywhere. Only leave it blank if boxes can ship within 30 days
  // of each order (FTC mail order rule). Also set SHIP_WINDOW in api/checkout.js,
  // the live Payment Link invoice memo and the Stripe product name.
  SHIP_WINDOW: "",
  PRICE: 89,
  // Email box on /checkout/ vs "free croutons for life" (see js/test.js).
  // "both" = everyone sees both. "split" = half see one, half see the other. "off" = neither.
  TEST_MODE: "both",
  // Midnight ET at the end of January 7. Also set in api/checkout.js.
  OFFER_ENDS: "2027-01-08T00:00:00-05:00"
};
