"""Exercise the built Pita Libanais clone in isolated browser profiles.

Clone pppmtl exact (Matt 2026-12-14) sauf marque + locations-72
(67 affichees, 5 a venir, aucune adresse inventee), canonique
450-999-4999, livraison 5,00 $. No checkout submissions.
"""
import json
import re
from html import unescape
from urllib.error import HTTPError
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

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
        expect(page).to_have_title("Locations | Pita Libanais")
        expect(page.locator("main address")).to_have_count(2)
        heading = page.get_by_role("heading", level=2, name="Adresses en centres d'achat", exact=True)
        expect(heading).to_be_visible()
        directory = heading.locator("..")
        expect(directory.get_by_role("heading", level=3)).to_have_count(67)
        expect(directory.get_by_text("Adresse à confirmer", exact=True)).to_have_count(10)
        expect(page.locator("main")).to_contain_text(re.compile(r"Adresses à confirmer\s*:\s*5|Addresses awaiting confirmation:\s*5|Direcciones pendientes de confirmar:\s*5", re.I))
        assert page.goto(origin + "/locations/ndg").status == 200
        assert urlsplit(page.url).fragment == "kitchen-ndg"
        assert page.goto(origin + "/locations/saint-leonard").status == 200
        assert urlsplit(page.url).fragment == "kitchen-st-leonard"
        assert page.goto(origin + "/locations/montreal-nord").status == 404
        assert page.goto(origin + "/contact").status == 200
        page.wait_for_load_state("networkidle")
        contact = page.locator("main")
        expect(page).to_have_title("Contact | Pita Libanais")
        expect(contact.locator("address")).to_have_count(2)
        expect(contact.get_by_text("6280 Av Somerled", exact=False)).to_be_visible()
        expect(contact.get_by_text("5839 Rue Jean-Talon E", exact=False)).to_be_visible()
        expect(contact.get_by_text("11:00–23:00", exact=True)).to_have_count(2)
        expect(contact.locator('a[href="tel:+14509994999"]')).to_have_count(2)
        expect(contact.locator('a[href^="mailto:"]')).to_have_count(0)
        expect(contact).not_to_contain_text("PPP Pizzeria")
        assert page.goto(origin + "/around-the-web").status == 200
        assert urlsplit(page.url).path == "/contact"
        assert page.goto(origin + "/menu").status == 200
        page.wait_for_load_state("networkidle")
        expect(page).to_have_title("Menu | Pita Libanais")
        expect(page.locator("#menu > section[id^='section-'] > ul > li")).to_have_count(18)
        expect(page.locator("#menu")).not_to_contain_text("PPP Pizzeria")
        for entry, target, section in (
            ("/about", "/menu", "a-propos"),
            ("/phone-order", "/contact", ""),
            ("/offers", "/menu", ""),
            ("/careers", "/contact", ""),
            ("/franchise", "/contact", ""),
        ):
            assert page.goto(origin + entry).status == 200
            landed = urlsplit(page.url)
            assert (landed.path, landed.fragment) == (target, section)
        for entry in ("/support", "/help", "/faq", "/support/order", "/track"):
            assert page.goto(origin + entry).status == 200
            assert urlsplit(page.url).path.rstrip("/") == "/support", entry
            expect(page).to_have_title("Aide et soutien | Pita Libanais")
            support = page.locator("main")
            expect(support.get_by_role("heading", level=1)).to_contain_text("Pita Libanais")
            expect(support.locator('a[href="/contact"]')).to_be_visible()
            expect(support.locator('a[href="/menu"]')).to_be_visible()
            expect(support.locator("form, input")).to_have_count(0)
            expect(support).not_to_contain_text("PPP Pizzeria")
        assert page.goto(origin + "/order").status == 200
        page.wait_for_load_state("networkidle")
        assert urlsplit(page.url).path == "/contact"
        expect(page.locator('a[href="tel:+14509994999"]').first).to_have_count(1)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")
        assert not errors, errors
        print(width, "pita clone home/locations/contact/menu/order OK")
    finally:
        context.close()


for path, title in (
    ("/contact", "Contact | PPP Pizzeria Montréal"),
    ("/around-the-web", "Talking About PPP — Around the Web"),
    ("/menu", "Full Menu — PPP Pizzeria NDG"),
    ("/locations", "PPP Pizzeria Locations"),
    ("/order", "Order Online | PPP Pizzeria NDG"),
    ("/about", "Our Story | PPP Pizzeria Montreal"),
    ("/phone-order", "Order by phone | PPP Pizzeria Montréal"),
    ("/offers", "Offers & Deals | PPP Pizzeria NDG Montréal"),
    ("/careers", "Careers at PPP Pizzeria | Work With PPP"),
    ("/franchise", "Franchise With PPP Pizzeria | Bring PPP To Your City"),
    ("/help", "PPP Pizzeria Help Centre"),
    ("/faq", "FAQ | PPP Pizzeria Montréal"),
    ("/support", "Support | PPP Pizzeria Montréal"),
    ("/support/order", "Order help | PPP Pizzeria Montréal"),
    ("/track", "Track your order | PPP Pizzeria Montréal"),
):
    adjacent = Request(origin + path, headers={"X-Forwarded-Host": "pppmtl.com"})
    with urlopen(adjacent, timeout=8) as response:
        assert response.status == 200 and urlsplit(response.url).path == path
        document = response.read().decode()
        heading = re.search(r"<title>(.*?)</title>", document, re.DOTALL)
        assert heading and title in unescape(heading.group(1)), (path, title)

def read_catalog(host):
    req = Request(origin + "/api/mobile/v1/catalog",
                  headers={"X-Forwarded-Host": host, "Accept": "application/json"})
    with urlopen(req, timeout=8) as response:
        assert response.status == 200
        return json.load(response)


for host in ("pitalibanais.ca", "www.pitalibanais.ca", "pitalibanais.pppmtl.com"):
    req = Request(origin + "/api/public/clover-menu", headers={"X-Forwarded-Host": host})
    try:
        with urlopen(req, timeout=8) as response:
            raise AssertionError(f"{host}: unexpected HTTP {response.status} for the live menu")
    except HTTPError as response:
        with response:
            assert response.code == 503, host
            assert response.headers.get("Cache-Control") == "no-store", host
            assert response.read().decode("utf-8") == "Live Clover menu unavailable", host


pita_catalog = read_catalog("pitalibanais.pppmtl.com")
assert [brand["id"] for brand in pita_catalog["brands"]] == ["pitalibanais"]
assert len(pita_catalog["items"]) == 18
assert sum(category["count"] for category in pita_catalog["categories"]) == 18
assert len(pita_catalog["locations"]) == 2
assert [kitchen["id"] for kitchen in pita_catalog["kitchens"]] == ["ndg", "st-leonard"]
assert all(kitchen["hours"] == {"opens": "11:00", "closes": "23:00"}
           for kitchen in pita_catalog["kitchens"])
assert all(item["orderable"] is False and not item["modifierGroups"]
           for item in pita_catalog["items"])
assert not pita_catalog["offers"]
assert all(not pita_catalog["checkout"][key] for key in ("onlineOrdering", "card", "interac"))
assert pita_catalog["checkout"]["deliveryFeeCents"] is None
assert not pita_catalog["checkout"]["deliveryAreas"]

ppp_catalog = read_catalog("pppmtl.com")
assert len(ppp_catalog["brands"]) > 1 and len(ppp_catalog["items"]) > 18
print("Pita read-only mobile catalogue and PPP shared catalogue verified")

with sync_playwright() as driver:
    chrome = driver.chromium.launch(channel="chrome", headless=True)
    for viewport in (390, 1440):
        run(chrome, viewport)
    chrome.close()
