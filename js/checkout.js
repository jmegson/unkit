// Mounts Stripe's payment form on /checkout/. If anything fails to load, the
// buyer goes to the Stripe-hosted Payment Link instead, so no sale is lost.
(function () {
  var C = window.UNKIT || {};
  var params = new URLSearchParams(location.search);
  var ref = (params.get("ref") || "").replace(/[^A-Za-z0-9_-]/g, "-").slice(0, 200);
  var box = document.getElementById("checkout-form");
  var note = document.getElementById("checkout-note");
  var settled = false;

  function fallback() {
    if (settled) return;
    settled = true;
    var url = new URL(C.STRIPE_LINK);
    if (ref) url.searchParams.set("client_reference_id", ref);
    location.replace(url.toString());
  }

  function thanks(id) {
    location.replace("/thanks/?paid=1&session_id=" + encodeURIComponent(id));
  }

  function say(text) {
    note.textContent = text;
    note.hidden = false;
  }

  function json(r) {
    if (!r.ok) throw new Error("checkout " + r.status);
    return r.json();
  }

  function start() {
    var timer = setTimeout(fallback, 12000);
    fetch("/api/checkout?ref=" + encodeURIComponent(ref), { method: "POST" })
      .then(json)
      .then(function (s) {
        var stripe = window.Stripe(s.publishableKey);
        return stripe.createEmbeddedCheckoutPage({
          clientSecret: s.clientSecret,
          onComplete: function () { thanks(s.id); }
        });
      })
      .then(function (checkout) {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        box.textContent = "";
        box.removeAttribute("aria-busy");
        checkout.mount(box);
      })
      .catch(function () { clearTimeout(timer); fallback(); });
  }

  // Back from Klarna, Cash App and similar: only a finished payment is a sale.
  var back = params.get("session_id");
  if (!back) return start();
  ref = sessionStorage.getItem("unkit_ref") || ref;
  fetch("/api/checkout?session_id=" + encodeURIComponent(back))
    .then(json)
    .then(function (s) {
      if (s.status === "complete") return thanks(back);
      say("That payment didn't go through. Please try again.");
      start();
    })
    .catch(function () {
      // Unknown state: don't invite a second payment.
      box.textContent = "";
      box.removeAttribute("aria-busy");
      say("We couldn't confirm your payment here. If it went through, a receipt is on its way to your inbox. Questions? hello@unkit.co");
    });
})();
