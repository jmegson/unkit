// Shared tracking + ad-angle variants for the Unkit preorder test.
(function () {
  var C = window.UNKIT || {};
  var params = new URLSearchParams(location.search);

  // Remember the ad angle (?v=...) and UTMs for the whole visit.
  ["v", "utm_source", "utm_campaign", "utm_content"].forEach(function (k) {
    if (params.get(k)) sessionStorage.setItem("unkit_" + k, params.get(k));
  });
  var variant = sessionStorage.getItem("unkit_v") || "core";

  // Only the real site reports to Meta and GA4, so test orders on Vercel
  // previews never count as sales.
  var live = location.hostname === "unkit.co";

  // Meta Pixel
  if (live && C.META_PIXEL_ID) {
    !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
    n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
    n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
    t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,
    document,'script','https://connect.facebook.net/en_US/fbevents.js');
    fbq("init", C.META_PIXEL_ID);
    fbq("track", "PageView");
  }

  // GA4 recommended names, so GA4 fills its funnel and revenue reports.
  var GA4_NAMES = { ViewContent: "view_item", InitiateCheckout: "begin_checkout", Purchase: "purchase", Lead: "generate_lead" };

  // done() runs once GA4 has sent the event (or after 600ms), so a click that
  // leaves the page does not drop the GA4 hit. The pixel sends immediately.
  function track(name, data, done) {
    data = Object.assign({ variant: variant, test: (window.UNKIT_TEST || {}).version }, data || {});
    if (window.fbq) fbq("track", name, data);
    var called = false;
    function finish() { if (!called) { called = true; if (done) done(); } }
    if (live && window.gtag) {
      gtag("event", GA4_NAMES[name] || name, Object.assign({}, data, {
        event_callback: finish
      }));
    }
    setTimeout(finish, live && window.gtag ? 600 : 0);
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
    // Lines that mention the ship date stay hidden while no date is set.
    document.querySelectorAll("[data-ship-line]").forEach(function (el) {
      el.hidden = !C.SHIP_WINDOW;
    });

    // Order buttons go to /checkout/, tagged with the ad angle.
    document.querySelectorAll("[data-reserve]").forEach(function (el) {
      // client_reference_id = angle + ad (utm_content), so each Stripe payment
      // can be tied to the ad that drove it. Stripe allows [A-Za-z0-9_-], 200 max.
      var ref = [variant, sessionStorage.getItem("unkit_utm_content") || ""]
        .join("__").replace(/[^A-Za-z0-9_-]/g, "-").slice(0, 200);
      el.href = "/checkout/?ref=" + encodeURIComponent(ref);
      el.addEventListener("click", function (e) {
        if (e.metaKey || e.ctrlKey || e.shiftKey) {
          track("InitiateCheckout", { value: C.PRICE, currency: "USD" });
          return;
        }
        e.preventDefault();
        var href = el.href;
        sessionStorage.setItem("unkit_ref", ref);
        track("InitiateCheckout", { value: C.PRICE, currency: "USD" }, function () {
          location.href = href;
        });
      });
    });

    // "Get your box" links into /build/ count as the first funnel step.
    document.querySelectorAll("a[href='/build/']").forEach(function (el) {
      el.addEventListener("click", function (e) {
        if (e.metaKey || e.ctrlKey || e.shiftKey) { track("ViewContent", { content_name: "box" }); return; }
        e.preventDefault();
        track("ViewContent", { content_name: "box" }, function () { location.href = el.href; });
      });
    });

    if (location.pathname.indexOf("/thanks") === 0 && params.get("paid") === "1"
        && !sessionStorage.getItem("unkit_purchased")) {
      sessionStorage.setItem("unkit_purchased", "1");
      track("Purchase", {
        value: C.PRICE, currency: "USD",
        transaction_id: params.get("session_id") || undefined
      });
    }
  });
})();
