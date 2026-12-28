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
    "turn-it-on-electric": "turn-it-on-electric", "visibility": "the-email-marketers",
    "wealth-by-taxes": "wealth-by-taxes", "wildflower-weight-loss": "wildflower-weight-loss",
    "woolly-clothing": "woolly-clothing",
}

def classify(rel):
    if len(rel) >= 3 and rel[0] == "audit":
        return "audit", rel[1]
    if len(rel) >= 3 and rel[0] in ("sites", "p"):
        return "website", rel[1]
    if len(rel) >= 2 and rel[0] in LEGACY_AUDITS:
        return "audit", LEGACY_AUDITS[rel[0]]
    return None

root = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else ".")
changed = 0
for f in root.rglob("*.html"):
    rel = f.relative_to(root).parts
    hit = classify(rel)
    if not hit:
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
print(f"posthog tag added to {changed} page(s)")
