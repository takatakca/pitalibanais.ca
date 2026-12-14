"""Fail-closed validation for the dedicated Pita Libanais Coolify deployment target.

This guard never calls Coolify, prints a secret, or requests a deployment.
"""
from __future__ import annotations

import os
import re
import sys
from collections.abc import Mapping
from urllib.parse import parse_qs, urlsplit

# This is the known shared BMBD alias resource, not a dedicated Pita application.
SHARED_BMBD_ALIAS_RESOURCE_ID = "td7hwku7bjyfq5gb82fotapc"
_RESOURCE_ID = re.compile(r"[A-Za-z0-9_-]{8,128}\\Z")


def validate_deploy_target(env: Mapping[str, str | None]) -> None:
    """Raise ValueError unless all explicit owner and dedicated-target gates pass."""
    if env.get("DEPLOY_ENABLED") != "true":
        raise ValueError("Actions deployment is not explicitly enabled.")
    if env.get("DOMAIN_OWNER_APPROVED") != "true":
        raise ValueError("The domain owner has not explicitly approved publication.")
    if env.get("RESOURCE_APPROVED") != "true":
        raise ValueError("The operator has not attested a dedicated Pita Coolify resource.")

    resource_id = (env.get("COOLIFY_RESOURCE_ID") or "").strip()
    if not _RESOURCE_ID.fullmatch(resource_id):
        raise ValueError("A valid dedicated Coolify resource ID is required.")
    if resource_id == SHARED_BMBD_ALIAS_RESOURCE_ID:
        raise ValueError("The shared BMBD alias resource cannot receive a Pita deployment.")

    origin_value = (env.get("COOLIFY_ORIGIN") or "").strip()
    webhook_value = (env.get("DEPLOY_WEBHOOK") or "").strip()
    if not origin_value or not webhook_value:
        raise ValueError("The verified Coolify origin and deployment webhook are required.")

    try:
        origin = urlsplit(origin_value)
        webhook = urlsplit(webhook_value)
        # Accessing .port validates malformed port syntax without exposing the value.
        _ = origin.port
        _ = webhook.port
    except ValueError as exc:
        raise ValueError("The Coolify origin or webhook URL is malformed.") from exc

    if (
        origin.scheme != "https"
        or not origin.hostname
        or origin.username
        or origin.password
        or origin.path not in ("", "/")
        or origin.query
        or origin.fragment
    ):
        raise ValueError("The Coolify origin must be a clean HTTPS origin.")
    if (
        webhook.scheme != "https"
        or not webhook.hostname
        or webhook.username
        or webhook.password
        or webhook.path != "/api/v1/deploy"
        or webhook.fragment
    ):
        raise ValueError("The deployment webhook must be an HTTPS Coolify deploy endpoint.")
    if webhook.netloc.lower() != origin.netloc.lower():
        raise ValueError("The deployment webhook host does not match the approved Coolify origin.")

    try:
        query = parse_qs(webhook.query, keep_blank_values=True, strict_parsing=True)
    except ValueError as exc:
        raise ValueError("The deployment webhook query is malformed.") from exc
    if set(query) != {"uuid"} or len(query["uuid"]) != 1:
        raise ValueError("The deployment webhook must contain exactly one resource UUID.")
    if query["uuid"][0] != resource_id:
        raise ValueError("The webhook resource does not match the approved dedicated Pita resource.")


def main() -> int:
    try:
        validate_deploy_target(os.environ)
    except ValueError as exc:
        print(f"::error::{exc}", file=sys.stderr)
        return 1
    print("Pita deployment target guard passed; no secret or resource value was printed.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
