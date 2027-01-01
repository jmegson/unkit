// Decides what this visitor sees: the email box, the croutons offer, or both.
// Runs in <head> and only adds classes to <html>, so nothing flashes on load.
// Preview any version with ?t=email, ?t=croutons or ?t=both.
(function () {
  var C = window.UNKIT || {};
  var VERSIONS = ["email", "croutons", "both"];
  var store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };

  var forced = new URLSearchParams(location.search).get("t");
  if (VERSIONS.indexOf(forced) >= 0) { try { sessionStorage.setItem("unkit_t", forced); } catch (e) {} }
  try { forced = sessionStorage.getItem("unkit_t"); } catch (e) {}

  var version = forced || C.TEST_MODE;
  if (version === "split") {
    version = store.get("unkit_split");
    if (version !== "email" && version !== "croutons") {
      version = Math.random() < 0.5 ? "email" : "croutons";
      store.set("unkit_split", version);
    }
  }
  if (VERSIONS.indexOf(version) < 0) version = "off";

  var offer = (version === "croutons" || version === "both") && Date.now() < Date.parse(C.OFFER_ENDS);
  var email = version === "email" || version === "both";
  var root = document.documentElement.classList;
  if (offer) root.add("has-offer");
  if (email) root.add("has-email");
  window.UNKIT_TEST = { version: version, offer: offer, email: email };
})();
