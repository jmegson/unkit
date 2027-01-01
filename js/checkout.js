// Mounts Stripe's payment form on /checkout/. If anything fails to load, the
// buyer goes to the Stripe-hosted Payment Link instead, so no sale is lost.
(function () {
  var C = window.UNKIT || {};
  var params = new URLSearchParams(location.search);
  var ref = (params.get("ref") || "").replace(/[^A-Za-z0-9_-]/g, "-").slice(0, 200);
  var box = document.getElementById("checkout-form");
  var note = document.getElementById("checkout-note");
  var settled = false;
  var test = window.UNKIT_TEST || {};
  var sessionId = "";

  function fallback() {
    if (settled) return;
    settled = true;
    var url = new URL(C.STRIPE_LINK);
    // The Payment Link can't carry the offer, so mark it in front of the ad tag.
    var tag = test.offer ? ("croutons-" + (ref || "core__")).slice(0, 200) : ref;
    if (tag) url.searchParams.set("client_reference_id", tag);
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
    fetch("/api/checkout?ref=" + encodeURIComponent(ref) + "&test=" + encodeURIComponent(test.version || "off") + (test.offer ? "&offer=1" : ""), { method: "POST" })
      .then(json)
      .then(function (s) {
        sessionId = s.id;
        // The server has the last word on whether the offer is still on.
        test.offer = s.offer;
        document.documentElement.classList.toggle("has-offer", s.offer);
        sessionStorage.setItem("unkit_offer", s.offer ? "1" : "");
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

  // "Not ready?" box: saved on this visit's Stripe session, nowhere public.
  var form = document.getElementById("notify-form");
  var status = document.getElementById("notify-status");
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var button = form.querySelector("button");
    button.disabled = true;
    status.textContent = "";
    fetch("/api/notify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        session_id: sessionId,
        email: form.email.value,
        reasons: Array.from(form.querySelectorAll("[name=reason]:checked"), function (el) { return el.value; }),
        note: form.note.value
      })
    })
      .then(json)
      .then(function () {
        form.hidden = true;
        status.textContent = "Got it! We'll email you when it ships.";
        status.focus();
        window.unkitTrack("Lead", { content_name: "ship_email" });
      })
      .catch(function () {
        button.disabled = false;
        status.textContent = "That didn't save. Please try again, or email hello@unkit.co.";
      });
  });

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
