/* PostHog for islands-ai.com outreach pages: audits and websites. Each page's tag says which
   (data-kind, data-company); .github/inject_posthog.py adds it on every push.
   Sends named events only (no generic pageviews or autocapture), so they stay separate from islandshq.xyz traffic:
     audit_viewed / website_viewed        page opened
     audit_cta_clicked / website_cta_clicked  booking (Calendly) or payment (Stripe) link clicked
     audit_left / website_left            seconds on page + how far they scrolled
   Links can carry ?lead=<Airtable record id>&src=<quo|instantly|heyreach|linkedin|email> to name the person and channel. */
!function(t,e){var o,n,p,r;e.__SV||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}(p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r);var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],u.toString=function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e},u.people.toString=function(){return u.toString(1)+".people (stub)"},o="init capture register register_once register_for_session unregister unregister_for_session getFeatureFlag getFeatureFlagPayload isFeatureEnabled reloadFeatureFlags identify setPersonProperties group resetGroups reset get_distinct_id getGroups get_session_id alias set_config startSessionRecording stopSessionRecording captureException get_property getSessionProperty createPersonProfile opt_in_capturing opt_out_capturing has_opted_in_capturing has_opted_out_capturing debug".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);
(function () {
  var me = document.currentScript || document.querySelector('script[src*="/assets/ph.js"]');
  var kind = me && me.dataset.kind, company = me && me.dataset.company;
  if (kind !== "audit" && kind !== "website") return;
  var q = new URLSearchParams(location.search);
  var props = { company: company, page_path: location.pathname };
  var src = q.get("src") || q.get("utm_source"), lead = q.get("lead");
  if (src) props.link_src = src.toLowerCase();
  if (lead) props.lead_id = lead;
  var start = Date.now(), maxScroll = 0;
  window.posthog.init("phc_3FxYdTAz26l1b54EOxWum8cl3wpsMifm6Lh4H9s4ZlU", {
    api_host: "https://us.i.posthog.com",
    person_profiles: "identified_only",
    capture_pageview: false,
    capture_pageleave: false,
    autocapture: false,
    loaded: function (ph) {
      ph.register(props);
      if (lead) ph.identify(lead, { lead_id: lead });
      ph.capture(kind + "_viewed");
    }
  });
  addEventListener("scroll", function () {
    var h = document.documentElement, total = h.scrollHeight - innerHeight;
    if (total > 0) maxScroll = Math.max(maxScroll, Math.round(100 * scrollY / total));
  }, { passive: true });
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[href]");
    if (!a) return;
    var href = a.href, type = /calendly\.com/.test(href) ? "book_call" : /pay\.islandshq\.xyz|stripe\.com/.test(href) ? "pay" : null;
    if (type) window.posthog.capture(kind + "_cta_clicked", { cta: type, href: href });
  }, true);
  var sent = false;
  addEventListener("pagehide", function () {
    if (sent) return; sent = true;
    window.posthog.capture(kind + "_left", { seconds_on_page: Math.round((Date.now() - start) / 1000), max_scroll_pct: maxScroll }, { transport: "sendBeacon" });
  });
})();
