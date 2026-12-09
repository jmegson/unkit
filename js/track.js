// Shared tracking + ad-angle variants for the Unkit preorder test.
(function () {
  var C = window.UNKIT || {};
  var params = new URLSearchParams(location.search);

  // Remember the ad angle (?v=...) and UTMs for the whole visit.
  ["v", "utm_source", "utm_campaign", "utm_content"].forEach(function (k) {
    if (params.get(k)) sessionStorage.setItem("unkit_" + k, params.get(k));
  });
  var variant = sessionStorage.getItem("unkit_v") || "core";

  // Meta Pixel
  if (C.META_PIXEL_ID) {
    !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
    n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
    n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
    t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,
    document,'script','https://connect.facebook.net/en_US/fbevents.js');
    fbq("init", C.META_PIXEL_ID);
    fbq("track", "PageView");
  }

  function track(name, data) {
    data = Object.assign({ variant: variant }, data || {});
    if (window.fbq) fbq("track", name, data);
    if (window.gtag) gtag("event", name, data);
  }
  window.unkitTrack = track;

  document.addEventListener("DOMContentLoaded", function () {
    // Headline variants: any element with data-v-<variant> swaps its text.
    document.querySelectorAll("[data-v-" + variant + "]").forEach(function (el) {
      el.textContent = el.getAttribute("data-v-" + variant);
    });

    document.querySelectorAll("[data-ship]").forEach(function (el) {
      el.textContent = C.SHIP_WINDOW;
    });

    // Reserve buttons go to Stripe, tagged with the ad angle.
    document.querySelectorAll("[data-reserve]").forEach(function (el) {
      var url = new URL(C.STRIPE_LINK);
      url.searchParams.set("client_reference_id", variant);
      el.href = url.toString();
      el.addEventListener("click", function () {
        track("InitiateCheckout", { value: C.PRICE, currency: "USD" });
      });
    });

    // "Get your box" links into /build/ count as the first funnel step.
    document.querySelectorAll("a[href='/build/']").forEach(function (el) {
      el.addEventListener("click", function () { track("ViewContent", { content_name: "box" }); });
    });

    if (location.pathname.indexOf("/thanks") === 0 && params.get("paid") === "1"
        && !sessionStorage.getItem("unkit_purchased")) {
      sessionStorage.setItem("unkit_purchased", "1");
      track("Purchase", { value: C.PRICE, currency: "USD" });
    }
  });
})();
