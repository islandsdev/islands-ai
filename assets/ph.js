/* PostHog for islands-ai.com outreach pages: audits and websites. Each page's tag says which
   (data-kind, data-company); .github/inject_posthog.py adds it on every push.
   Sends named events only (no generic pageviews or autocapture), so they stay separate from islandshq.xyz traffic:
     audit_loaded / website_loaded        page loaded by anything, including link scanners (LinkedIn, Outlook) and previews
     audit_viewed / website_viewed        a PERSON opened it: they scrolled, tapped, clicked or typed, or kept it open 15s
     audit_cta_clicked / website_cta_clicked  booking (Calendly) or payment (Stripe) link clicked
     audit_left / website_left            seconds on page + how far they scrolled (only after a real view)
   Why the split: LinkedIn scans every link in a message with a real browser about 30s after it's sent, so a page
   load alone is not an open (found 28 Dec 2026: all 7 "opens" of last week's audits were the scanner).
   Not tracked at all: ?preview=1 (team checks), and any browser that once opened a tracked page with ?team=1.
   ?lead/?src are kept only for this tab while browsing the same site, never carried to other pages, tabs or days.
   /go/<site>/ pages (data-redirect) count the click as <kind>_viewed (seen_by link_click) and forward to the real site.
   Links can carry ?lead=<Airtable record id>&src=<quo|instantly|heyreach|linkedin|email> to name the person and channel. */
!function(t,e){var o,n,p,r;e.__SV||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}(p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r);var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],u.toString=function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e},u.people.toString=function(){return u.toString(1)+".people (stub)"},o="init capture register register_once register_for_session unregister unregister_for_session getFeatureFlag getFeatureFlagPayload isFeatureEnabled reloadFeatureFlags identify setPersonProperties group resetGroups reset get_distinct_id getGroups get_session_id alias set_config startSessionRecording stopSessionRecording captureException get_property getSessionProperty createPersonProfile opt_in_capturing opt_out_capturing has_opted_in_capturing has_opted_out_capturing debug".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);
(function () {
  var me = document.currentScript || document.querySelector('script[src*="/assets/ph.js"]');
  var kind = me && me.dataset.kind, company = me && me.dataset.company, target = me && me.dataset.redirect;
  if (kind !== "audit" && kind !== "website") return;
  var q = new URLSearchParams(location.search), team = false;
  try { if (q.get("team") === "1") localStorage.setItem("islands_team", "1"); team = localStorage.getItem("islands_team") === "1"; } catch (e) {}
  if (team || q.get("preview") === "1") { if (target) location.replace(target); return; }
  var src = q.get("src") || q.get("utm_source"), lead = q.get("lead"), key = "islands_link_" + kind + "_" + company;
  try {
    if (lead || src) sessionStorage.setItem(key, JSON.stringify({ lead: lead, src: src }));
    else { var kept = JSON.parse(sessionStorage.getItem(key) || "null"); if (kept) { lead = kept.lead; src = kept.src; } }
  } catch (e) {}
  var props = { company: company, page_path: location.pathname };
  if (src) props.link_src = String(src).toLowerCase();
  if (lead) props.lead_id = lead;
  function cap(name, extra, opts) { window.posthog.capture(name, Object.assign({}, props, extra || {}), opts); }
  var cfg = {
    api_host: "https://us.i.posthog.com",
    person_profiles: "identified_only",
    persistence: "sessionStorage",
    capture_pageview: false,
    capture_pageleave: false,
    autocapture: false,
    capture_performance: false
  };
  if (target) {   // islands-ai.com/go/<site>/: a forwarding link to a site we can't tag (client and concept sites)
    var went = false, go = function () { if (!went) { went = true; location.replace(target); } };
    setTimeout(go, 1500);   // never hold the visitor up if PostHog is slow or blocked
    cfg.loaded = function (ph) {
      if (lead) ph.identify(lead, { lead_id: lead });
      cap(kind + "_viewed", { seen_by: "link_click", redirect_to: target }, { send_instantly: true });
      setTimeout(go, 300);
    };
    window.posthog.init("phc_3FxYdTAz26l1b54EOxWum8cl3wpsMifm6Lh4H9s4ZlU", cfg);
    return;
  }
  var start = Date.now(), maxScroll = 0, viewed = false, visibleMs = 0, visibleSince = document.hidden ? 0 : Date.now();
  var visible = function () { return visibleMs + (visibleSince ? Date.now() - visibleSince : 0); };
  cfg.loaded = function (ph) {
    if (lead) ph.identify(lead, { lead_id: lead });
    cap(kind + "_loaded");
  };
  window.posthog.init("phc_3FxYdTAz26l1b54EOxWum8cl3wpsMifm6Lh4H9s4ZlU", cfg);
  function view(how) {
    if (viewed) return; viewed = true;
    cap(kind + "_viewed", { seen_by: how, seconds_to_view: Math.round((Date.now() - start) / 1000) }, { send_instantly: true });
  }
  ["scroll", "wheel", "pointerdown", "touchstart", "keydown"].forEach(function (t) {
    addEventListener(t, function () { if (t !== "scroll" || scrollY > 40) view(t); }, { passive: true, capture: true });
  });
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) { if (visibleSince) visibleMs += Date.now() - visibleSince; visibleSince = 0; }
    else visibleSince = Date.now();
  });
  var timer = setInterval(function () { if (visible() >= 15000) { clearInterval(timer); view("time"); } }, 1000);
  addEventListener("scroll", function () {
    var h = document.documentElement, total = h.scrollHeight - innerHeight;
    if (total > 0) maxScroll = Math.max(maxScroll, Math.round(100 * scrollY / total));
  }, { passive: true });
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[href]");
    if (!a) return;
    var href = a.href, type = /calendly\.com/.test(href) ? "book_call" : /pay\.islandshq\.xyz|stripe\.com/.test(href) ? "pay" : null;
    if (type) { view("click"); cap(kind + "_cta_clicked", { cta: type, href: href }, { send_instantly: true }); }
  }, true);
  var sent = false;
  addEventListener("pagehide", function () {
    if (sent || !viewed) return; sent = true;
    cap(kind + "_left", { seconds_on_page: Math.round((Date.now() - start) / 1000), seconds_visible: Math.round(visible() / 1000), max_scroll_pct: maxScroll }, { transport: "sendBeacon" });
  });
})();
