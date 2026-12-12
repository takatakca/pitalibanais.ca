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
