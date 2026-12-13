"""Check the existing Pita listing. A passing listing does not certify the separate shop."""
import json
import re
from datetime import datetime, timezone
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

from playwright.sync_api import sync_playwright


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


client = build_opener(NoRedirect)
headers = {"Cache-Control": "no-cache", "Pragma": "no-cache"}
path = "/marques/pitalibanais"
canonical = "https://pppmtl.com" + path
origins = ["https://pppmtl.com", "https://www.pppmtl.com"]


def read(url):
    with client.open(Request(url, headers=headers), timeout=15) as response:
        if response.status != 200:
            raise ValueError(response.status)
        return response.read(2_000_000).decode("utf-8")


def revision(origin):
    data = json.loads(read(origin + "/healthz"))
    sha = data.get("commit", "")
    if (data.get("status") != "ok" or data.get("service") != "pppmtl"
            or not isinstance(sha, str) or not re.fullmatch(r"[0-9a-f]{40}", sha)):
        raise ValueError("Invalid PPP health, service identity or revision")
    print(origin, "health", data["status"], data.get("service"), sha)
    return sha


def check(browser, origin, width):
    ctx = browser.new_context(viewport={"width": width, "height": 850},
                              has_touch=width < 600, service_workers="block",
                              extra_http_headers=headers)
    # Restrict reads to the page and its static assets. Never follow ordering links.
    def allow(route):
        req = route.request
        parts = urlsplit(req.url)
        if (req.method == "GET" and parts.scheme == "https"
                and parts.netloc in ("pppmtl.com", "www.pppmtl.com")
                and (parts.path == path or req.resource_type in
                     ("stylesheet", "script", "image", "font", "manifest"))):
            route.continue_()
        else:
            route.abort()

    ctx.route("**/*", allow)
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda exc: errors.append(type(exc).__name__))
    try:
        result = page.goto(origin + path, wait_until="domcontentloaded", timeout=30000)
        page.locator("#brand-name").wait_for(timeout=10000)
        page.wait_for_timeout(1200)
        page.eval_on_selector_all("#menu li img", "imgs => imgs.forEach(i => i.loading = 'eager')")
        try:
            page.wait_for_function(
                "() => [...document.querySelectorAll('#menu li img')].every(i => i.complete && i.naturalWidth)",
                timeout=15000)
        except Exception:
            pass
        stats = page.evaluate("""() => {
          const all = sel => Array.from(document.querySelectorAll(sel));
          const photos = all('#menu li img');
          const text = document.querySelector('#a-propos').textContent; // Includes closed <details> addresses
          const hero = document.querySelector('section[aria-labelledby="brand-name"]').innerText;
          const links = all('#menu a, #location-options a');
          return {
            canonical: document.querySelector('link[rel="canonical"]')?.href,
            dishes: all('#menu li > button').length,
            images: photos.filter(i => i.naturalWidth && i.alt.trim()).length,
            distinct: new Set(photos.map(i => i.currentSrc || i.src)).size,
            street1: text.includes('6280') && /Somerled/i.test(text),
            street2: text.includes('5839') && /Jean-Talon/i.test(text),
            closedSite: /Hochelaga|Sainte-Catherine/i.test(text + hero),
            hero: hero.split('\\n').filter(s => s.includes('11')).join(' ').slice(0,200),
            phone: links.some(a => a.protocol === 'tel:' && a.href.replace(/\\D/g,'').endsWith('4509994999')),
            clover: links.some(a => /(^|\\.)clover\\.com$/.test(a.hostname)),
            brokenAnchors: all('main a[href^="#"]').filter(a => !document.getElementById(a.hash.slice(1))).length,
            overflow: document.documentElement.scrollWidth > innerWidth + 1
          }
        }""")
        print(origin, width, result.status, stats, "page errors", errors)
        schedule = re.findall(r"11:00\s*AM\s*[–-]\s*11:00\s*PM|11\s*h\s*[–-]\s*23\s*h", stats["hero"], re.I)
        return (result.status == 200 and stats.get("canonical") == canonical
                and stats["dishes"] == stats["images"] == stats["distinct"] == 18
                and stats["street1"] and stats["street2"] and not stats["closedSite"]
                and len(schedule) == 2 and stats["phone"] and not stats["clover"]
                and not stats["brokenAnchors"] and not stats["overflow"] and not errors)
    finally:
        ctx.close()


print(datetime.now(timezone.utc).isoformat())
# The dedicated hostname is a separate release target. Report public GET evidence,
# never allow PPP listing success to imply a dedicated or transactional release.
for host in ("pitalibanais.ca", "www.pitalibanais.ca", "pitalibanais.pppmtl.com"):
    resolved = False
    for record_type, answer_type in (("A", 1), ("AAAA", 28)):
        try:
            dns = json.loads(read("https://dns.google/resolve?name=" + host + "&type=" + record_type))
            addresses = sum(a.get("type") == answer_type for a in dns.get("Answer", []))
            resolved |= dns.get("Status") == 0 and addresses > 0
            print(datetime.now(timezone.utc).isoformat(), host, "DNS", record_type,
                  "rcode", dns.get("Status"), "address_answers", addresses)
        except Exception as exc:
            print(host, "DNS", record_type, "unknown", type(exc).__name__)
    if host not in ("pitalibanais.ca", "www.pitalibanais.ca"):
        continue
    if not resolved:
        print(host, "DEDICATED_HTTPS_IDENTITY=UNVERIFIED", "reason=no_address_proven")
        continue
    try:
        health = json.loads(read("https://" + host + "/healthz"))
        sha = health.get("commit")
        valid = (health.get("status") == "ok" and health.get("service") == "pitalibanais"
                 and isinstance(sha, str) and re.fullmatch(r"[0-9a-f]{40}", sha) is not None)
        print(host, "DEDICATED_HTTPS_IDENTITY=" + ("OBSERVED" if valid else "UNVERIFIED"),
              "commit", sha if valid else None)
    except Exception as exc:
        print(host, "DEDICATED_HTTPS_IDENTITY=UNVERIFIED", "reason", type(exc).__name__)
print("CERTIFICATION: dedicated SHA convergence, catalogue, legal terms and transaction readiness "
      "require separate evidence; PPP listing success alone proves none of them.")
checks = []
versions = []
with sync_playwright() as driver:
    chrome = driver.chromium.launch(channel="chrome", headless=True)
    for origin in origins:
        try:
            versions.append(revision(origin))
            mapped = "<loc>" + canonical + "</loc>" in read(origin + "/sitemap.xml")
            print(origin, "canonical in sitemap", mapped)
            checks.append(mapped)
        except Exception as exc:
            print(origin, "health/sitemap", str(exc)[:120])
            checks.append(False)
        for width in (390, 1440):
            try:
                checks.append(check(chrome, origin, width))
            except Exception as exc:
                print(origin, width, "check failed", str(exc)[:160])
                checks.append(False)
        try:
            versions.append(revision(origin))
        except Exception as exc:
            print(origin, "final health", type(exc).__name__)
    chrome.close()
print(datetime.now(timezone.utc).isoformat(), "listing checks", checks, "versions", versions)
if not all(checks) or len(versions) != 4 or len(set(versions)) != 1:
    raise SystemExit("Public Pita listing or release consistency needs review.")
