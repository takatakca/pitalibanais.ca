"""Exercise the built application in isolated browser profiles, without checkout submissions."""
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
        assert page.goto(origin + "/checkout").status == 200
        page.wait_for_load_state("networkidle")
        search = page.get_by_role("button", name=re.compile("Rechercher au menu|Search the menu", re.I))
        search.first.click()
        dialog = page.get_by_role("dialog").filter(has=page.locator("input"))
        dialog.locator("input").first.fill("shawarma")
        dish = dialog.locator("li button").filter(has_text=re.compile("shawarma", re.I)).first
        dish.click()
        page.wait_for_url("**/order?item=*")
        sheet = page.get_by_role("dialog").filter(has=page.locator("h2"))
        expect(sheet.locator("h2").first).to_contain_text(re.compile("shawarma", re.I))
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")
        page.keyboard.press("Escape")
        expect(sheet).to_have_count(0)
        print(width, "checkout search -> product -> Escape OK")

        page.locator("main input").first.fill("other")
        search.first.click()
        dialog.locator("input").first.fill("pizza")
        dialog.locator("section > div > button").filter(has_text=re.compile("pizza", re.I)).first.click()
        page.wait_for_url("**/order?category=*")
        expect(page.locator("main input").first).to_have_value("")
        expect(page.locator('main button[aria-pressed="true"]').filter(
            has_text=re.compile("pizza", re.I)).first).to_be_visible()
        print(width, "search -> category clears prior filter OK")

        # Restore a previous NDG menu selection with a different display location.
        page.evaluate("""() => localStorage.setItem('ppp.session.v1', JSON.stringify({
            lang: 'fr', selectedLocationId: 'loc-saint-leonard', locationId: 'loc-ndg-somerled'
        }))""")
        assert page.goto(origin + "/phone-order").status == 200
        expect(page.locator("main")).to_contain_text("Saint-Léonard")
        expect(page.locator("main")).to_contain_text("5839")
        expect(page.locator("main")).to_contain_text(re.compile(r"11\s*h.*23\s*h", re.I))
        expect(page.locator('main a[href="/order"]')).to_have_count(0)
        expect(page.locator('main a[href="tel:+14509994999"]').first).to_be_visible()
        assert page.goto(origin + "/order").status == 200
        expect(page.locator("main h1")).to_contain_text("Saint-Léonard")
        expect(page.locator("main")).to_contain_text("5839")
        expect(page.locator('main a[href="tel:+14509994999"]')).to_be_visible()
        expect(page.locator('main input')).to_have_count(0)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")
        assert not errors, errors
        print(width, "Saint-Léonard shows phone and address without an NDG ordering menu OK")
    finally:
        context.close()


with sync_playwright() as driver:
    chrome = driver.chromium.launch(channel="chrome", headless=True)
    for viewport in (390, 1440):
        run(chrome, viewport)
    chrome.close()
