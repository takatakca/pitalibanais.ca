"""Hydrated #88 acceptance. Run only against the isolated loopback build; never submit an order."""
import json
import os
import subprocess
import sys
import time
from pathlib import Path
from urllib.parse import parse_qs, urlsplit
from urllib.request import urlopen

from playwright.sync_api import sync_playwright, expect

ORIGIN = "http://127.0.0.1:4173"
CANDIDATE = "7c7ddeb67a328b00a54711225452eec24025d3c8"
TARGETS = ("clean-water", "cheesecake-chocolat-chips", "service-traiteur-noel", "7up")
LOCALES = {
    "en": ("en-CA", "This item is currently unavailable online.", "Back to menu", "Add to order", "Increase quantity", "Close"),
    "fr": ("fr-CA", "Cet article est indisponible en ligne pour le moment.", "Retour au menu", "Ajouter à la commande", "Augmenter la quantité", "Fermer"),
    "es": ("es", "Este artículo no está disponible en línea por el momento.", "Volver al menú", "Añadir al pedido", "Aumentar cantidad", "Cerrar"),
}
VIEWPORTS = {"desktop": {"width": 1280, "height": 900}, "mobile": {"width": 390, "height": 844}}

def health():
    with urlopen(ORIGIN + "/healthz", timeout=3) as response:
        value = json.load(response)
        assert response.status == 200
        assert value == {"status": "ok", "service": "pppmtl", "commit": CANDIDATE}, value

def no_item_in_url(page):
    page.wait_for_function("!new URL(location.href).searchParams.has('item')")
    assert urlsplit(page.url).path == "/order"

def assert_cart_empty(page):
    assert page.evaluate("""() => {
        const stored = JSON.parse(localStorage.getItem('ppp.session.v1') || '{}');
        return Array.isArray(stored.cart) && stored.cart.length === 0;
    }"""), "cart unexpectedly changed"

def open_item(page, target, lang):
    response = page.goto(ORIGIN + "/order?item=" + target, wait_until="domcontentloaded")
    assert response and response.status == 200
    expect(page.locator("html")).to_have_attribute("lang", LOCALES[lang][0], timeout=15000)
    dialog = page.locator('[role="dialog"][aria-label]')
    expect(dialog).to_have_count(1, timeout=15000)
    expect(dialog).to_be_visible()
    expect(dialog).to_have_attribute("aria-modal", "true")
    assert parse_qs(urlsplit(page.url).query).get("item") == [target]
    return dialog

def run_case(browser, mode, lang, target):
    viewport = VIEWPORTS[mode]
    context = browser.new_context(
        viewport=viewport, is_mobile=mode == "mobile", has_touch=mode == "mobile",
        locale=LOCALES[lang][0], service_workers="block", reduced_motion="reduce"
    )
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
    context.route("**/*", intercept)
    # A fresh anonymous guest with a saved locale, no identity/address or existing cart.
    # Prevent the unrelated welcome popup from obscuring this focused route test.
    state = json.dumps({"lang": lang, "preferredLanguage": lang,
                        "locationId": "loc-ndg-somerled", "selectedLocationId": "loc-ndg-somerled",
                        "mode": "pickup", "cart": []})
    context.add_init_script(
        "if(location.origin === " + json.dumps(ORIGIN) + ") {"
        "localStorage.setItem('ppp.session.v1', " + json.dumps(state) + ");"
        "sessionStorage.setItem('ppp.welcome.dismissed.v1','1');}"
    )
    page = context.new_page()
    page.on("pageerror", lambda err: errors.append(str(err)))
    try:
        dialog = open_item(page, target, lang)
        _, notice, back, add, increase, close = LOCALES[lang]
        box = dialog.bounding_box()
        assert box and box["x"] >= -1 and box["x"] + box["width"] <= viewport["width"] + 1
        assert box["y"] >= -1 and box["y"] + box["height"] <= viewport["height"] + 1
        if target != "7up":
            expect(dialog.get_by_text(notice, exact=True)).to_be_visible()
            expect(dialog.get_by_role("button")).to_have_count(1)
            expect(dialog.locator("input,textarea,select,[data-sheet-group],a[href]")).to_have_count(0)
            expect(dialog.get_by_role("button", name=add, exact=False)).to_have_count(0)
            described = dialog.get_attribute("aria-describedby")
            assert described and dialog.locator("[id=" + json.dumps(described) + "]").inner_text() == notice
            exit_button = dialog.get_by_role("button", name=back, exact=True)
            expect(exit_button).to_be_focused()
            page.keyboard.press("Tab")
            expect(exit_button).to_be_focused()
            page.keyboard.press("Shift+Tab")
            expect(exit_button).to_be_focused()
            exit_button.click()
            expect(dialog).to_have_count(0)
            no_item_in_url(page)
            assert_cart_empty(page)
            # Exercise Escape separately, with a new actual deep-link navigation.
            dialog = open_item(page, target, lang)
            page.keyboard.press("Escape")
            expect(dialog).to_have_count(0)
            no_item_in_url(page)
        else:
            expect(dialog.get_by_text(notice, exact=True)).to_have_count(0)
            add_button = dialog.get_by_role("button", name=add, exact=False)
            # 7UP is the positive control; inspect the enabled CTA, never click it.
            expect(add_button).to_have_count(1)
            expect(add_button).to_be_enabled()
            expect(add_button).to_have_attribute("aria-disabled", "false")
            expect(dialog.get_by_role("button", name=increase, exact=True)).to_be_visible()
            dialog.get_by_role("button", name=close, exact=True).click()
            expect(dialog).to_have_count(0)
            no_item_in_url(page)
        assert_cart_empty(page)
        assert blocked["mutation"] == 0, "non-read request attempted"
        assert not errors, "page JS error: " + "; ".join(errors[:2])
        print(f"PASS mode={mode} locale={lang} item={target} external_requests_blocked={blocked['external']}", flush=True)
        return True
    except Exception as err:
        print(f"FAIL mode={mode} locale={lang} item={target} reason={str(err)[:700]}", flush=True)
        return False
    finally:
        context.close()

def main():
    root = Path(sys.argv[1]).resolve()
    revision = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=root, text=True).strip()
    assert revision == CANDIDATE, "wrong candidate revision"
    # Fail closed unless the shell established an isolated namespace with loopback only.
    interfaces = json.loads(subprocess.check_output(["ip", "-j", "link", "show"], text=True))
    assert {entry["ifname"] for entry in interfaces} == {"lo"}, "network not isolated"
    env = {"PATH": os.environ["PATH"], "HOME": os.environ["HOME"],
           "HOST": "127.0.0.1", "NITRO_HOST": "127.0.0.1", "PORT": "4173",
           "NITRO_PORT": "4173", "NODE_ENV": "production", "SOURCE_COMMIT": CANDIDATE}
    with subprocess.Popen(["node", ".output/server/index.mjs"], cwd=root, env=env) as server:
        try:
            for _ in range(60):
                try:
                    health()
                    break
                except (OSError, TimeoutError):
                    if server.poll() is not None:
                        raise RuntimeError("candidate server exited")
                    time.sleep(1)
            else:
                raise RuntimeError("candidate server not reachable")
            print(f"LOCAL_CANDIDATE_SHA={CANDIDATE} isolated_network=loopback_only", flush=True)
            expect.set_options(timeout=10000)
            with sync_playwright() as p:
                browser = p.chromium.launch(headless=True)
                results = [run_case(browser, mode, lang, target)
                           for mode in VIEWPORTS for lang in LOCALES for target in TARGETS]
                browser.close()
            health()
            print(f"BROWSER_QA_PASS={sum(results)}/{len(results)} scope=local_candidate_only", flush=True)
            return 0 if all(results) else 1
        finally:
            server.terminate()

if __name__ == "__main__":
    sys.exit(main())
