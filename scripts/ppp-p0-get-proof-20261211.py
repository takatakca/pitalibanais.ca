#!/usr/bin/env python3
"""Anonymous public GET-only PPP release probe. Never sends orders or uses credentials."""
import hashlib
import json
import os
import sys
from datetime import datetime, timezone
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

from ppp_p0_get_proof_lib import COMMIT_RE, HOSTS, validate_release_shas

PATHS = (
    "/healthz",
    "/orders",
    "/support/order",
    "/locations/saint-leonard",
    "/marques/ooeuf",
)


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *_args):
        return None


def main() -> int:
    expected_main_sha = os.environ.get("EXPECTED_MAIN_SHA", "").strip().lower()
    if not COMMIT_RE.fullmatch(expected_main_sha):
        print("ERROR: EXPECTED_MAIN_SHA must be a 40-character Git commit SHA.", flush=True)
        return 2

    http = build_opener(NoRedirect())
    failures: list[str] = []
    served: dict[str, str] = {}
    stamp = datetime.now(timezone.utc).isoformat(timespec="seconds")
    print(
        f"PPP anonymous GET-only audit at {stamp} expected_main_sha={expected_main_sha}",
        flush=True,
    )

    for host in HOSTS:
        base = "https://" + host
        for path in PATHS:
            url = base + path
            # Anonymous GET only: no session, cookies, authorization, POST, cart, or checkout.
            req = Request(
                url,
                method="GET",
                headers={
                    "Accept": "application/json" if path == "/healthz" else "text/html",
                    "Cache-Control": "no-store, no-cache, max-age=0",
                    "Pragma": "no-cache",
                    "User-Agent": "PPPMTL-public-readonly-release-proof/2026-12-11",
                },
            )
            try:
                with http.open(req, timeout=20) as resp:
                    status = resp.status
                    actual = resp.url
                    kind = resp.headers.get("Content-Type", "")
                    payload = resp.read(2_000_000)
            except HTTPError as err:
                print(f"host={host} path={path} HTTP_ERROR={err.code}", flush=True)
                failures.append(f"{host}{path} HTTP {err.code}")
                continue
            except (URLError, TimeoutError, OSError) as err:
                print(f"host={host} path={path} NETWORK_ERROR={type(err).__name__}", flush=True)
                failures.append(f"{host}{path} {type(err).__name__}")
                continue

            if status != 200 or urlsplit(actual).hostname != host:
                failures.append(f"{host}{path} unexpected_status_or_redirect")

            digest = hashlib.sha256(payload).hexdigest()
            print(
                f"host={host} path={path} http={status} "
                f"type={kind.split(';')[0]} bytes={len(payload)} sha256={digest[:16]}",
                flush=True,
            )

            if path == "/healthz":
                try:
                    health = json.loads(payload)
                    commit = str(health.get("commit", "")).lower()
                    healthy = health.get("status") == "ok" and health.get("service") == "pppmtl"
                    valid = bool(COMMIT_RE.fullmatch(commit))
                except (ValueError, UnicodeDecodeError, TypeError, AttributeError):
                    commit, healthy, valid = "invalid", False, False

                if valid:
                    served[host] = commit
                print(
                    f"host={host} HEALTH status_ok={healthy} sha_valid={valid} "
                    f"served={commit} equals_expected_main={commit == expected_main_sha}",
                    flush=True,
                )
                if not (healthy and valid):
                    failures.append(f"{host} invalid_health")
                continue

            html = payload.decode("utf-8", "replace")
            lowered = html.lower()
            has_doctype = "<html" in lowered
            if not has_doctype or not kind.lower().startswith("text/html"):
                failures.append(f"{host}{path} not_html")

            if path == "/orders":
                old_notice = "as soon as online ordering opens" in lowered
                page_title = "my orders" in lowered
                print(
                    f"host={host} ORDERS old_opening_notice={old_notice} "
                    f"my_orders_in_html={page_title}",
                    flush=True,
                )
                if old_notice:
                    failures.append(f"{host}{path} old_notice")
            elif path == "/support/order":
                help_title = "order help" in lowered or "find your" in lowered
                print(
                    f"host={host} SUPPORT_ORDER route_marker={help_title} html_initial_checked=True",
                    flush=True,
                )
                if not help_title:
                    failures.append(f"{host}{path} missing_route_marker")
            elif path == "/locations/saint-leonard":
                marker_335 = "33598081" in lowered
                marker_280 = "28040070" in lowered
                print(
                    f"host={host} SAINT_LEONARD_RAW_SSR "
                    f"inactive_33598081={marker_335} ndg_28040070={marker_280}",
                    flush=True,
                )
                if marker_335 or marker_280:
                    failures.append(f"{host}{path} inactive_store_in_ssr")
            elif path == "/marques/ooeuf":
                markers = {
                    "ooeuf": "ooeuf" in lowered,
                    "big_matt": "big matt" in lowered,
                    "clover_cta": "clover.com/online-ordering/6280" in lowered,
                }
                print(f"host={host} OOEUF_PAGE markers={json.dumps(markers, sort_keys=True)}", flush=True)
                for marker, present in markers.items():
                    if not present:
                        failures.append(f"{host}{path} missing_{marker}_marker")

    sha_errors = validate_release_shas(served, expected_main_sha)
    failures.extend(sha_errors)
    same_sha = len(served) == len(HOSTS) and len(set(served.values())) == 1
    exact_main = same_sha and all(served.get(host) == expected_main_sha for host in HOSTS)
    print(f"APEX_WWW_SHA_MATCH={same_sha}", flush=True)
    print(f"MAIN_RELEASE_MATCHES_BOTH={exact_main}", flush=True)
    print(f"PROBE_VALID={not failures} failures={len(failures)}", flush=True)
    for failure in failures:
        print(f"FAIL={failure}", flush=True)
    if not exact_main:
        print(
            "NOTICE: exact public main release not proved; no deployment was performed.",
            flush=True,
        )
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
