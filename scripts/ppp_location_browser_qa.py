"""Location-aware #91 browser QA. Reuse the proven isolated #88 runner, not its results."""
import json
import re
from urllib.parse import urlsplit
from playwright.sync_api import expect
import ppp_candidate_browser_qa as harness

harness.CANDIDATE = "8bdaabcd10658984c9cda13ca4c458b46df3afb0"
NDG = "loc-ndg-somerled"
SL = "loc-saint-leonard"
LOCATIONS = {
    NDG: ("ndg", "Notre-Dame-de-Grâce", True),
    SL: ("saint-leonard", "Saint-Léonard", True),
    "loc-sainte-catherine-e": ("sainte-catherine", "Hochelaga", False),
    "loc-montreal-nord": ("montreal-nord", "Montréal-Nord", False),
    "loc-chambly": ("chambly", "Chambly", False),
    "loc-brossard": ("brossard", "Brossard", False),
}
harness.TARGETS = tuple(LOCATIONS)
MARKETS = {
    NDG: (
        "https://www.ubereats.com/ca/store/ppp-pizzeria-ndg/3Ek_uhIPUpylCMrvapJt6Q",
        "https://www.doordash.com/en-CA/store/ppp-pizzeria-montr%C3%A9al-28040070/112031546/",
        "https://www.skipthedishes.com/ppp-somerled",
    ),
    SL: ("https://www.ubereats.com/ca/store/ppp-pizzeria-saint-leonard/Yn0J8I-0V_KOwWpxmErSZw",),
}
COPY = {
    "en": {"direct": "Start pickup order", "options": "View this location's options",
           "start": "Start order", "details": "Location details", "switch": "Choose another location",
           "blocked": "Online ordering is not available here yet", "search": "Search the menu",
           "local": "This location does not accept direct orders on this site.",
           "restaurant": "Restaurant details", "selector": "Choose a location", "close": "Close"},
    "fr": {"direct": "Commander en cueillette", "options": "Voir les options de cette succursale",
           "start": "Commander", "details": "Détails de la succursale", "switch": "Choisir une autre succursale",
           "blocked": "La commande en ligne n’est pas encore offerte ici", "search": "Rechercher au menu",
           "local": "Cette succursale ne prend pas de commandes directes sur ce site.",
           "restaurant": "Infos du restaurant", "selector": "Choisir un emplacement", "close": "Fermer"},
    "es": {"direct": "Pedir para recoger", "options": "Ver las opciones de esta sucursal",
           "start": "Empezar pedido", "details": "Detalles de la sucursal", "switch": "Elegir otra sucursal",
           "blocked": "Los pedidos en línea aún no están disponibles aquí", "search": "Buscar en el menú",
           "local": "Esta sucursal no acepta pedidos directos en este sitio.",
           "restaurant": "Datos del restaurante", "selector": "Elige una sucursal", "close": "Cerrar"},
}
LABEL_GAPS = []
LABEL_CHECKS = 0

def visit(page, path, lang):
    response = page.goto(harness.ORIGIN + path, wait_until="domcontentloaded")
    assert response and response.status == 200, "HTTP navigation failed"
    expect(page.locator("html")).to_have_attribute("lang", harness.LOCALES[lang][0], timeout=15000)

def market_urls(section):
    return sorted(href.split("?", 1)[0] for href in
                  section.locator('a[target="_blank"]').evaluate_all("(a) => a.map(x => x.getAttribute('href'))"))

def selected(page, location):
    page.wait_for_function("""id => JSON.parse(localStorage.getItem('ppp.session.v1') || '{}').selectedLocationId === id""",
                           arg=location)

def check_home(page, lang, location, report_label=False):
    global LABEL_CHECKS
    words = COPY[lang]
    slug, name, _ = LOCATIONS[location]
    hero = page.locator("section").filter(has=page.locator(".cta-glow.cta-motion"))
    expect(hero).to_have_count(1)
    section = page.locator("#order-your-way")
    if location == NDG:
        expect(hero.get_by_role("link", name=words["direct"], exact=True)).to_be_visible()
        expect(section.get_by_role("link", name=words["start"], exact=True)).to_have_attribute("href", re.compile(r"^/order(?:\?|$)"))
    else:
        expect(hero.get_by_role("button", name=words["options"], exact=True)).to_be_visible()
        expect(hero.get_by_role("link", name=words["direct"], exact=True)).to_have_count(0)
        expect(section.get_by_role("link", name=words["details"], exact=True)).to_have_attribute("href", "/locations/" + slug)
        expect(section.get_by_role("link", name=words["start"], exact=True)).to_have_count(0)
        expect(section.get_by_role("button", name=words["switch"], exact=True)).to_have_count(1)
    expect(section.locator('a[target="_blank"]')).to_have_count(len(MARKETS.get(location, ())))
    assert market_urls(section) == sorted(MARKETS.get(location, ())), "marketplace destinations differ"
    if report_label:
        LABEL_CHECKS += 1
        # The actual location picker must name the selected storefront, not the legacy NDG menu.
        picker = hero.locator("button").filter(has=page.locator("svg.lucide-map-pin"))
        expect(picker).to_have_count(1)
        label = picker.inner_text().strip()
        if name.casefold() not in label.casefold():
            LABEL_GAPS.append((lang, location))
            print(f"GAP hero_location_label locale={lang} location={location} actual={label!r}", flush=True)
    return hero, section

def check_order(page, lang, location, item=False):
    words = COPY[lang]
    slug, _, _ = LOCATIONS[location]
    if location == NDG:
        expect(page.get_by_role("textbox", name=words["search"], exact=True)).to_be_visible()
        if item:
            dialog = page.locator('[role="dialog"][aria-label]')
            expect(dialog).to_have_count(1)
            expect(dialog.get_by_role("button", name=harness.LOCALES[lang][3], exact=False)).to_be_visible()
            # Inspect, never click Add to order.
            dialog.get_by_role("button", name=words["close"], exact=True).click()
            expect(dialog).to_have_count(0)
            harness.no_item_in_url(page)
    else:
        main = page.locator("main")
        expect(main.get_by_role("heading", name=words["blocked"], exact=True)).to_be_visible()
        expect(main.get_by_role("link", name=words["details"], exact=True)).to_have_attribute("href", "/locations/" + slug)
        expect(main.get_by_role("textbox", name=words["search"], exact=True)).to_have_count(0)
        expect(page.locator('[role="dialog"][aria-modal="true"]')).to_have_count(0)
        expect(main.get_by_role("button", name=words["switch"], exact=True)).to_be_visible()

def choose_location(page, lang, target):
    words = COPY[lang]
    dialog = page.get_by_role("dialog", name=words["selector"], exact=True)
    expect(dialog).to_be_visible()
    for loc, (_, name, is_open) in LOCATIONS.items():
        row = dialog.get_by_role("button", name=re.compile(re.escape(name), re.I))
        expect(row).to_have_count(1)
        if is_open:
            expect(row).to_be_enabled()
        else:
            expect(row).to_be_disabled()
    target_button = dialog.get_by_role("button", name=re.compile(re.escape(LOCATIONS[target][1]), re.I))
    target_button.click()
    expect(dialog).to_have_count(0)
    selected(page, target)

def run_case(browser, mode, lang, location):
    ctx = browser.new_context(viewport=harness.VIEWPORTS[mode], is_mobile=mode == "mobile",
                              has_touch=mode == "mobile", locale=harness.LOCALES[lang][0],
                              service_workers="block", reduced_motion="reduce")
    blocked = {"external": 0, "mutation": 0}
    errors = []
    def intercept(route):
        request = route.request
        parsed = urlsplit(request.url)
        if request.method not in ("GET", "HEAD"):
            blocked["mutation"] += 1
            route.abort()
        elif (parsed.scheme, parsed.netloc) != ("http", "127.0.0.1:4173"):
            blocked["external"] += 1
            route.abort()
        else:
            route.continue_()
    ctx.route("**/*", intercept)
    # Simulate the actual persisted split: legacy menu remains NDG, storefront can differ.
    state = json.dumps({"lang": lang, "preferredLanguage": lang, "locationId": NDG,
                        "selectedLocationId": location, "mode": "pickup", "cart": []})
    ctx.add_init_script("if(location.origin === " + json.dumps(harness.ORIGIN) + ") {"
                        "if (!localStorage.getItem('ppp.session.v1')) localStorage.setItem('ppp.session.v1', "
                        + json.dumps(state) + "); sessionStorage.setItem('ppp.welcome.dismissed.v1','1');}")
    page = ctx.new_page()
    page.on("pageerror", lambda err: errors.append(str(err)))
    try:
        visit(page, "/", lang)
        selected(page, location)
        hero, section = check_home(page, lang, location, report_label=True)
        words = COPY[lang]
        if location == NDG:
            hero.get_by_role("link", name=words["direct"], exact=True).click()
            page.wait_for_url("**/order")
            check_order(page, lang, NDG)
        else:
            hero.get_by_role("button", name=words["options"], exact=True).click()
            modal = page.get_by_role("dialog", name=LOCATIONS[location][1], exact=True)
            expect(modal).to_be_visible()
            expect(modal.get_by_text(words["local"], exact=True)).to_be_visible()
            expect(modal.get_by_role("link", name=words["restaurant"], exact=True)).to_have_attribute("href", "/locations/" + LOCATIONS[location][0])
            expect(modal.locator('a[href^="/order"]')).to_have_count(0)
            expect(modal.locator('a[target="_blank"]')).to_have_count(0)
            modal.get_by_role("button", name=words["close"], exact=True).click()
            expect(modal).to_have_count(0)
            assert urlsplit(page.url).path == "/"
        visit(page, "/order", lang)
        check_order(page, lang, location)
        visit(page, "/order?item=7up", lang)
        check_order(page, lang, location, item=True)
        # Real UI switch, not a second injected state. Exercise stale/closed records via saved state only.
        visit(page, "/", lang)
        hero, section = check_home(page, lang, location)
        target = SL if location == NDG else NDG
        if location == NDG:
            picker = hero.locator("button").filter(has=page.locator("svg.lucide-map-pin"))
            expect(picker).to_have_count(1)
            picker.click()
        else:
            section.get_by_role("button", name=words["switch"], exact=True).click()
        choose_location(page, lang, target)
        check_home(page, lang, target, report_label=True)
        page.reload(wait_until="domcontentloaded")
        selected(page, target)
        check_home(page, lang, target, report_label=True)
        visit(page, "/order", lang)
        check_order(page, lang, target)
        harness.assert_cart_empty(page)
        assert blocked["mutation"] == 0, "non-read request attempted"
        assert not errors, "page error: " + "; ".join(errors[:2])
        print(f"PASS phase=location mode={mode} locale={lang} location={location} switch={target} external_requests_blocked={blocked['external']}", flush=True)
        return True
    except Exception as err:
        print(f"FAIL phase=location mode={mode} locale={lang} location={location} reason={str(err)[:700]}", flush=True)
        return False
    finally:
        ctx.close()

if __name__ == "__main__":
    harness.run_case = run_case
    status = harness.main()
    print(f"HERO_LABEL_CHECKS={LABEL_CHECKS} HERO_LABEL_GAPS={len(LABEL_GAPS)} scope=local_candidate_only", flush=True)
    # Fail overall for a misleading selected-location label even if all route guards passed.
    raise SystemExit(status or bool(LABEL_GAPS) or LABEL_CHECKS != 108)
