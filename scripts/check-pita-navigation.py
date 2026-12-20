"""Exercise the built Pita Libanais clone in isolated browser profiles.

Clone pppmtl exact (Matt 2026-12-14) sauf marque + locations-72
(67 affichees, 5 a venir, aucune adresse inventee), canonique
450-999-4999, livraison 5,00 $. No checkout submissions.
"""
import re
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

origin = "http://127.0.0.1:3434"


def local_reads(route):
    req = route.request
    target = urlsplit(req.url)
    if (req.method == "GET" and target.scheme == "http" and target.netloc == "127.0.0.1:3434"
            and not target.path.startswith(("/auth/", "/api/payments/", "/api/orders/"))):
        route.continue_()
    else:
        route.abort()


def run(browser, width):
    context = browser.new_context(viewport={"width": width, "height": 850},
                                  has_touch=width < 600, service_workers="block")
    context.route("**/*", local_reads)
    page = context.new_page()
    page.set_default_timeout(10000)
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)[:200]))
    try:
        assert page.goto(origin + "/").status == 200
        page.wait_for_load_state("networkidle")
        expect(page.locator("body")).to_contain_text(re.compile("Pita Libanais", re.I))
        assert page.goto(origin + "/locations").status == 200
        page.wait_for_load_state("networkidle")
        expect(page.locator("main")).to_contain_text("Centre Eaton")
        expect(page.locator("main")).to_contain_text(re.compile("ouverture prévue|opening soon|próxima apertura", re.I))
        assert page.goto(origin + "/order").status == 200
        page.wait_for_load_state("networkidle")
        expect(page.locator('a[href="tel:+14509994999"]').first).to_have_count(1)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")
        assert not errors, errors
        print(width, "pita clone home/locations/order OK")
    finally:
        context.close()


with sync_playwright() as driver:
    chrome = driver.chromium.launch(channel="chrome", headless=True)
    for viewport in (390, 1440):
        run(chrome, viewport)
    chrome.close()
