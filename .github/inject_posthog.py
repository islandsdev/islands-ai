"""Tag every audit and website page with PostHog (assets/ph.js). Run by .github/workflows/posthog.yml on every push,
so pages published by any tool (the n8n audit builder, the page builders, manual pushes) are tracked automatically.

Tracked:  /audit/<company>/...  -> audit      /sites/<slug>/... and /p/<slug>/...  -> website
          plus the older audits that were published at the top level (LEGACY_AUDITS).
Everything else on the domain (proposals, client reports, guides) is left untracked."""
import pathlib, re, sys

LEGACY_AUDITS = {  # folder -> company
    "apzme": "apzme", "civil-mesh": "civil-mesh", "concierge4swag": "concierge4swag", "datadrew": "datadrew",
    "end-metal-theft": "end-metal-theft", "flagship": "flagship", "fragomen-workright": "fragomen-workright",
    "golf-ranch": "golf-ranch", "hercules": "hercules", "krucker-hardfacing": "krucker-hardfacing",
    "krucker-saunas": "krucker-saunas", "lumimeds": "lumimeds", "maclub": "maclub", "majestiq": "majestiq",
    "marqo": "marqo", "noble-locksmith": "noble-locksmith", "ombrik": "ombrik", "ppcmaestro": "ppcmaestro",
    "red-rover": "red-rover", "ritualads": "ritualads", "the-world-changers": "the-world-changers",
    "turn-it-on-electric": "turn-it-on-electric",
    "wealth-by-taxes": "wealth-by-taxes", "wildflower-weight-loss": "wildflower-weight-loss",
    "woolly-clothing": "woolly-clothing",
}

LEGACY_PATHS = {"visibility/the-email-marketers/index.html": "the-email-marketers"}   # older audits one level down


def classify(rel):
    if "/".join(rel) in LEGACY_PATHS:
        return "audit", LEGACY_PATHS["/".join(rel)]
    if len(rel) >= 3 and rel[0] == "audit":
        return "audit", rel[1]
    if len(rel) >= 3 and rel[0] in ("sites", "p"):
        return "website", rel[1]
    if rel == (rel[0], "index.html") and rel[0] in LEGACY_AUDITS:   # the audit itself only, not client reports in the same folder
        return "audit", LEGACY_AUDITS[rel[0]]
    return None

root = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else ".")
changed = 0
for f in root.rglob("*.html"):
    rel = f.relative_to(root).parts
    hit = classify(rel)
    if not hit:
        if rel[0] != "go":   # /go/ pages carry their own tag (data-redirect); everything else that isn't tracked loses a stale tag
            s = f.read_text(encoding="utf-8", errors="surrogateescape")
            t = re.sub(r'<script src="/assets/ph\.js"[^>]*></script>\n?', "", s)
            if t != s:
                f.write_text(t, encoding="utf-8", errors="surrogateescape"); changed += 1
        continue
    tag = f'<script src="/assets/ph.js" data-kind="{hit[0]}" data-company="{hit[1]}" async></script>'
    s = f.read_text(encoding="utf-8", errors="surrogateescape")
    if tag in s:
        continue
    s = re.sub(r'<script src="/assets/ph\.js"[^>]*></script>\n?', "", s)  # replace an older tag
    m = re.search(r"</head\s*>", s, re.I)
    if m:
        s = s[: m.start()] + tag + "\n" + s[m.start():]
    else:
        m = re.search(r"<html[^>]*>", s, re.I)
        s = (s[: m.end()] + "\n" + tag + s[m.end():]) if m else tag + "\n" + s
    f.write_text(s, encoding="utf-8", errors="surrogateescape")
    changed += 1
print(f"posthog tag added or removed on {changed} page(s)")
