#!/usr/bin/env python3
"""Read-only, unauthenticated check of the pre-existing Pita ON2GO alias.

Only HTTP GETs; no redirects, credentials, checkout, order, email or deployment.
A healthy BMBD multi-brand alias is NOT proof of the dedicated Pita shop.
"""
from __future__ import annotations

import datetime
import json
import re
import socket
from urllib.error import HTTPError, URLError
from urllib.parse import urlparse
from urllib.request import HTTPRedirectHandler, Request, build_opener

HOST = "pitalibanais.on2go.ca"
ORIGIN = "https://" + HOST
PATHS = ("/", "/menu", "/healthz")
TIMEOUT = 12
MAX_BYTES = 1_500_000


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


opener = build_opener(NoRedirect)


def check_path(path: str) -> dict:
    url = ORIGIN + path
    request = Request(
        url,
        method="GET",
        headers={"Accept": "text/html, application/json", "Cache-Control": "no-cache"},
    )
    try:
        with opener.open(request, timeout=TIMEOUT) as response:
            if response.geturl() != url:
                raise ValueError("Unexpected redirect while reading Pita alias")
            body = response.read(MAX_BYTES)
            result = {
                "path": path,
                "http": response.status,
                "tls_certificate_verified": True,
                "content_type": response.headers.get("Content-Type", "").split(";")[0],
            }
            if path == "/healthz":
                try:
                    obj = json.loads(body)
                    result["health_status"] = obj.get("status")
                    result["health_service"] = obj.get("service")
                    commit = obj.get("commit")
                    result["health_commit"] = (
                        commit if isinstance(commit, str) and re.fullmatch(r"[0-9a-f]{40}", commit) else None
                    )
                except (ValueError, TypeError):
                    result["health_json_valid"] = False
            else:
                txt = body.decode("utf-8", errors="replace")
                result["pita_brand_text_present"] = "Pita Libanais" in txt
                result["bmbd_brand_text_present"] = any(
                    phrase in txt
                    for phrase in ("Bin Molle & Bin Dure", "COMMANDEZ BMBD EN LIGNE", "BMBD REWARDS")
                )
            return result
    except HTTPError as exc:
        return {
            "path": path,
            "http": exc.code,
            "redirect_location_host": urlparse(exc.headers.get("Location", "")).hostname,
            "tls_certificate_verified": exc.code in range(300, 400),
        }
    except (URLError, TimeoutError, OSError, ValueError) as exc:
        return {"path": path, "error_type": type(exc).__name__}


print("Audit time UTC:", datetime.datetime.now(datetime.timezone.utc).isoformat())
print("Scope: existing ON2GO alias only; no orders, emails, logins, payments or changes.")
try:
    answers = socket.getaddrinfo(HOST, 443, type=socket.SOCK_STREAM)
    addresses = sorted({a[4][0] for a in answers})
    print("Pita ON2GO alias DNS addresses:", json.dumps(addresses))
except OSError as exc:
    print("Pita ON2GO alias DNS resolution error:", type(exc).__name__)
for path in PATHS:
    print("Pita ON2GO alias GET:", json.dumps(check_path(path), sort_keys=True))
print("CERTIFICATION: alias diagnostic only; dedicated pitalibanais.ca LIVE NOT PROVEN.")


def check_rendered_browser() -> None:
    """Inspect hydrated DOM only. Never click, submit, pay or follow external URLs."""
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        print("Rendered audit unavailable: Playwright not installed")
        return

    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome", headless=True)
        try:
            for width in (390, 1440):
                ctx = browser.new_context(
                    viewport={"width": width, "height": 850},
                    service_workers="block",
                    extra_http_headers={"Cache-Control": "no-cache"},
                )

                def allow_get_on_origin(route):
                    request = route.request
                    if request.method == "GET" and urlparse(request.url).hostname == HOST:
                        route.continue_()
                    else:
                        route.abort()

                ctx.route("**/*", allow_get_on_origin)
                try:
                    page = ctx.new_page()
                    errors = []
                    page.on("pageerror", lambda exc: errors.append(type(exc).__name__))
                    for path in ("/", "/menu", "/order"):
                        try:
                            response = page.goto(ORIGIN + path, wait_until="domcontentloaded", timeout=20000)
                            page.wait_for_timeout(1100)
                            state = page.evaluate("""() => {
                              const txt = document.body?.innerText || '';
                              const title = document.title || '';
                              const links = [...document.querySelectorAll('a[href]')];
                              const ordering = links.filter(a => /commander|order|uber|clover|livraison|delivery/i.test(a.textContent || ''))
                                .slice(0, 8)
                                .map(a => {
                                  const u = new URL(a.href);
                                  return {host: u.hostname, path: u.pathname};
                                });
                              return {
                                titlePita: /Pita Libanais/i.test(title),
                                titleBMBD: /BMBD|Bin Molle/i.test(title),
                                bodyPita: /Pita Libanais/i.test(txt),
                                bodyBMBD: /BMBD|Bin Molle & Bin Dure|COMMANDEZ BMBD/i.test(txt),
                                orderingLinkDestinations: ordering,
                              };
                            }""")
                            state.update({
                                "path": path,
                                "viewport": width,
                                "http": response.status if response else None,
                                "page_error_count": len(errors),
                                "navigation_and_forms": "none",
                            })
                            print("Pita alias hydrated DOM:", json.dumps(state, sort_keys=True))
                        except Exception as exc:
                            print("Pita alias hydrated DOM:", json.dumps({
                                "path": path, "viewport": width, "error_type": type(exc).__name__
                            }))
                finally:
                    ctx.close()
        finally:
            browser.close()


check_rendered_browser()
print("CERTIFICATION: rendered alias audit only; no checkout, payment or dedicated store proven.")


def check_public_ca_registration() -> None:
    """One unauthenticated RDAP GET. No personal/registrant details are printed."""
    url = "https://rdap.ca.fury.ca/rdap/domain/pitalibanais.ca"
    request = Request(
        url, method="GET", headers={"Accept": "application/rdap+json", "Cache-Control": "no-cache"}
    )
    try:
        with opener.open(request, timeout=TIMEOUT) as response:
            payload = json.loads(response.read(150_000))
            print("CIRA RDAP domain lookup:", json.dumps({
                "http": response.status,
                "domain": payload.get("ldhName"),
                "registered_record_returned": response.status == 200,
                "status_flags": payload.get("status", []),
                "registrant_details": "not collected",
            }, sort_keys=True))
    except HTTPError as exc:
        print("CIRA RDAP domain lookup:", json.dumps({
            "http": exc.code,
            "finding": "not_found" if exc.code == 404 else "inconclusive",
            "registrant_details": "not collected",
        }, sort_keys=True))
    except (URLError, TimeoutError, OSError, ValueError) as exc:
        print("CIRA RDAP domain lookup:", json.dumps({
            "finding": "inconclusive",
            "error_type": type(exc).__name__,
            "registrant_details": "not collected",
        }, sort_keys=True))


check_public_ca_registration()
print("REGISTRY: RDAP availability is informational, not reservation or purchase.")


def audit_public_readiness_paths() -> None:
    """GET-only observations. Never submit a checkout, order or payment."""
    paths = ("/api/mobile/v1/catalog", "/api/public/clover-menu", "/terms")
    for path in paths:
        request = Request(
            ORIGIN + path, method="GET",
            headers={"Accept": "application/json, text/html", "Cache-Control": "no-cache"}
        )
        try:
            with opener.open(request, timeout=TIMEOUT) as response:
                if response.geturl() != ORIGIN + path:
                    raise ValueError("Unexpected redirect; refusing follow-up request")
                result = {
                    "path": path, "http": response.status,
                    "tls_certificate_verified": True,
                    "content_type": response.headers.get("Content-Type", "").split(";")[0],
                }
                if path == "/api/mobile/v1/catalog":
                    payload = json.loads(response.read(MAX_BYTES))
                    if isinstance(payload, dict):
                        for key in ("items", "products", "categories", "locations"):
                            if isinstance(payload.get(key), list):
                                result[key + "_count"] = len(payload[key])
                        menu = payload.get("menu")
                        if isinstance(menu, dict):
                            for key in ("items", "products", "categories"):
                                if isinstance(menu.get(key), list):
                                    result["menu_" + key + "_count"] = len(menu[key])
                        checkout = payload.get("checkout")
                        if isinstance(checkout, dict):
                            result["checkout_flags"] = {
                                key: value for key, value in checkout.items()
                                if key in ("onlineOrdering", "card", "interac") and isinstance(value, bool)
                            }
                        # Expose only schema keys, not merchant, tenant or other IDs.
                        result["top_level_keys"] = sorted(payload.keys())[:25]
                print("Pita alias public readiness:", json.dumps(result, sort_keys=True))
        except HTTPError as exc:
            print("Pita alias public readiness:", json.dumps({
                "path": path, "http": exc.code,
                "finding": "http_error", "no_credentials_used": True
            }, sort_keys=True))
        except (URLError, TimeoutError, OSError, ValueError, TypeError) as exc:
            print("Pita alias public readiness:", json.dumps({
                "path": path, "finding": "inconclusive",
                "error_type": type(exc).__name__, "no_credentials_used": True
            }, sort_keys=True))


audit_public_readiness_paths()
print("READINESS: only GET checks; no cart, checkout, customer data, mail or payment.")
