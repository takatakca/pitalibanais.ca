"""Exact combined candidate, loopback-only. No order, checkout submission or payment."""
import json
import os
import re
from urllib.parse import urlsplit
from playwright.sync_api import expect
import ppp_candidate_browser_qa as harness
import ppp_location_browser_qa as location

item_case = harness.run_case
NDG, SL = location.NDG, location.SL
CART = {
    "en": ("Your order", "Choose your kitchen", "Continue", "Review my cart", "Checkout", "Place order"),
    "fr": ("Votre commande", "Choisissez votre cuisine", "Continuer", "Vérifier mon panier", "Paiement", "Commander"),
    "es": ("Tu pedido", "Elige tu cocina", "Continuar", "Revisar mi pedido", "Pago", "Hacer pedido"),
}
PILLARS = {
    "en": ("The brand", "The food", "The customer experience", "The digital system", "Support", "Expansion"),
    "fr": ("La marque", "La nourriture", "L'expérience client", "Le système numérique", "Soutien", "Expansion"),
    "es": ("La marca", "La comida", "La experiencia del cliente", "El sistema digital", "Asistencia", "Expansión"),
}
TRUTH = {
    "en": "Loyalty and account services are not yet fully available.",
    "fr": "Les services de fidélité et de compte ne sont pas encore pleinement disponibles.",
    "es": "Los servicios de fidelización y cuenta aún no están plenamente disponibles.",
}
KEY = "ppp.session.v1"

def context_for(browser, mode, lang):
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
    initial = json.dumps({"lang": lang, "preferredLanguage": lang, "locationId": NDG,
                          "selectedLocationId": NDG, "mode": "pickup", "cart": []})
    ctx.add_init_script("if(location.origin === " + json.dumps(harness.ORIGIN) + ") {"
                        "if (!localStorage.getItem('ppp.session.v1')) localStorage.setItem('ppp.session.v1', "
                        + json.dumps(initial) + "); sessionStorage.setItem('ppp.welcome.dismissed.v1','1');}")
    page = ctx.new_page()
    page.on("pageerror", lambda err: errors.append(str(err)))
    return ctx, page, blocked, errors

def basket(page):
    return page.evaluate("JSON.parse(localStorage.getItem('ppp.session.v1') || '{}').cart")

def checkout_case(browser, mode, lang):
    ctx, page, blocked, errors = context_for(browser, mode, lang)
    words = location.COPY[lang]
    label, kitchen, proceed, review, checkout, place = CART[lang]
    try:
        # Actual UI add to a synthetic guest cart, in a network namespace with only loopback.
        # Never click Continue, Place order, any payment or marketplace.
        dialog = harness.open_item(page, "7up", lang)
        button = dialog.get_by_role("button", name=harness.LOCALES[lang][3], exact=False)
        expect(button).to_be_enabled()
        button.click()
        cart = page.get_by_role("dialog", name=label, exact=True)
        expect(cart).to_be_visible()
        expect(cart.get_by_role("button", name=proceed, exact=True)).to_be_visible()
        page.wait_for_function("JSON.parse(localStorage.getItem('ppp.session.v1')).cart.length === 1")
        original = basket(page)
        assert len(original) == 1 and original[0]["itemId"] == "7up" and original[0]["quantity"] == 1
        assert isinstance(original[0]["unitPrice"], (int, float)) and original[0]["unitPrice"] > 0
        cart.get_by_role("button", name=words["close"], exact=True).click()
        expect(cart).to_have_count(0)
        # Change store through real picker; legacy catalog remains NDG.
        location.visit(page, "/", lang)
        hero, _ = location.check_home(page, lang, NDG)
        hero.locator("button").filter(has=page.locator("svg.lucide-map-pin")).click()
        location.choose_location(page, lang, SL)
        assert basket(page) == original
        location.check_home(page, lang, SL)
        location.visit(page, "/order?item=service-traiteur-noel", lang)
        location.check_order(page, lang, SL)
        assert basket(page) == original
        # Synthetic stale saved line provokes real recovery UI on reload; the valid line must survive.
        page.evaluate("""() => {
          const s = JSON.parse(localStorage.getItem('ppp.session.v1'));
          s.cart.push({lineId: 'qa-stale-local-only', itemId: 'service-traiteur-noel', quantity: 1,
                       instructions: '', selections: {}, unitPrice: 0});
          localStorage.setItem('ppp.session.v1', JSON.stringify(s));
        }""")
        page.reload(wait_until="domcontentloaded")
        location.selected(page, SL)
        recovery = page.get_by_role("button", name=review, exact=True)
        expect(recovery).to_be_visible()
        recovery.click()
        expect(cart).to_be_visible()
        expect(cart.get_by_role("heading", name=kitchen, exact=True)).to_be_visible()
        expect(cart.get_by_role("button", name=proceed, exact=True)).to_have_count(0)
        expect(cart.locator("a[href]")).to_have_count(0)
        assert basket(page) == original
        cart.get_by_role("button", name=words["close"], exact=True).click()
        expect(cart).to_have_count(0)
        # Direct checkout URL with selected SL, then reload, without submitting.
        for repeat in range(2):
            if repeat == 0:
                location.visit(page, "/checkout", lang)
            else:
                page.reload(wait_until="domcontentloaded")
            location.selected(page, SL)
            main = page.locator("main")
            expect(main.get_by_role("heading", name=words["blocked"], exact=True)).to_be_visible()
            expect(main.get_by_role("button", name=re.compile("^" + re.escape(place) + r"\s*·"))).to_have_count(0)
            expect(main.locator("form, input, textarea")).to_have_count(0)
            assert basket(page) == original
        main.get_by_role("button", name=words["switch"], exact=True).click()
        location.choose_location(page, lang, NDG)
        # Do not interact with the positive checkout form. Return to menu and inspect cart.
        location.visit(page, "/order", lang)
        location.check_order(page, lang, NDG)
        if mode == "mobile":
            page.get_by_role("button", name=re.compile(r"^(View order|Voir la commande|Ver pedido)\s*·")).click()
        else:
            page.get_by_role("button", name=re.compile(r"^1\s*·\s*\$")).click()
        expect(cart).to_be_visible()
        expect(cart.get_by_role("button", name=proceed, exact=True)).to_be_visible()
        assert basket(page) == original
        assert blocked["mutation"] == 0, f"non-read browser request attempted: {blocked['mutation']}"
        assert not errors, "page JS error: " + "; ".join(errors[:2])
        print(f"PASS phase=checkout mode={mode} locale={lang} stale_removed=1 valid_preserved=1 external_blocked={blocked['external']} mutation=0", flush=True)
        return True
    except Exception as err:
        print(f"FAIL phase=checkout mode={mode} locale={lang} blocked_mutations={blocked['mutation']} reason={str(err)[:1000]}", flush=True)
        return False
    finally:
        ctx.close()

def franchise_case(browser, mode, lang):
    ctx, page, blocked, errors = context_for(browser, mode, lang)
    try:
        location.visit(page, "/franchise", lang)
        # Check both SEO wiring and factual, location-qualified franchise copy.
        description = page.locator('meta[name="description"]')
        og_description = page.locator('meta[property="og:description"]')
        canonical = page.locator('link[rel="canonical"]')
        og_url = page.locator('meta[property="og:url"]')
        expect(description).to_have_count(1)
        expect(og_description).to_have_count(1)
        expect(canonical).to_have_count(1)
        expect(og_url).to_have_count(1)
        assert page.title().strip(), "missing franchise document title"
        seo_description = (description.get_attribute("content") or "").strip()
        og_description_text = (og_description.get_attribute("content") or "").strip()
        assert seo_description == (
            "Explore PPP Pizzeria franchise opportunities. Review the restaurant concept, "
            "current locations and ordering options available at each location."
        ), "franchise SEO description is not the approved factual wording"
        assert og_description_text == (
            "Discover the PPP Pizzeria restaurant concept, current locations and "
            "location-specific ordering options."
        ), "franchise Open Graph description is not the approved factual wording"
        main = page.locator("main")
        visible_copy = (main.inner_text() or "").lower()
        unsubstantiated = (
            "loyal customer base",
            "digital-first ordering ecosystem",
            "already growing beyond a single neighbourhood",
            "a proven kitchen model",
            "people already crave",
        )
        assert not any(term in visible_copy for term in unsubstantiated), (
            "unsubstantiated franchise claim found in visible copy"
        )
        canonical_href = canonical.get_attribute("href") or ""
        assert urlsplit(canonical_href).path == "/franchise", "wrong franchise canonical path"
        assert og_url.get_attribute("content") == canonical_href, "Open Graph URL differs from canonical"
        main = page.locator("main")
        for heading in PILLARS[lang]:
            element = main.get_by_role("heading", name=heading, exact=True)
            expect(element).to_have_count(1)
            element.scroll_into_view_if_needed()
            expect(element).to_be_visible()
        expect(main.get_by_text(TRUTH[lang], exact=False)).to_have_count(1)
        if lang == "es":
            expect(main.get_by_role("heading", name="The digital system", exact=True)).to_have_count(0)
            expect(main.get_by_role("heading", name="Ask about franchising", exact=True)).to_have_count(0)
        assert blocked["mutation"] == 0
        assert not errors, "page JS error: " + "; ".join(errors[:2])
        print(f"PASS phase=franchise mode={mode} locale={lang} pillars=6 truthful_loyalty=1", flush=True)
        return True
    except Exception as err:
        print(f"FAIL phase=franchise mode={mode} locale={lang} reason={str(err)[:1000]}", flush=True)
        return False
    finally:
        ctx.close()

def dispatch(browser, mode, lang, target):
    if target.startswith("item:"):
        return item_case(browser, mode, lang, target.split(":", 1)[1])
    if target.startswith("location:"):
        return location.run_case(browser, mode, lang, target.split(":", 1)[1])
    if target == "checkout":
        return checkout_case(browser, mode, lang)
    return franchise_case(browser, mode, lang)

if __name__ == "__main__":
    harness.CANDIDATE = os.environ["CANDIDATE_SHA"]
    harness.TARGETS = tuple("item:" + i for i in ("clean-water", "cheesecake-chocolat-chips", "service-traiteur-noel", "7up")) + tuple("location:" + i for i in location.LOCATIONS) + ("checkout", "franchise")
    harness.run_case = dispatch
    result = harness.main()
    print(f"HERO_LABEL_CHECKS={location.LABEL_CHECKS} HERO_LABEL_GAPS={len(location.LABEL_GAPS)} scope=local_candidate_only", flush=True)
    raise SystemExit(result or bool(location.LABEL_GAPS) or location.LABEL_CHECKS != 108)
