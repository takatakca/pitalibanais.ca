"""Pure helpers for the anonymous GET-only PPP release probe."""
import re

HOSTS = ("pppmtl.com", "www.pppmtl.com")
COMMIT_RE = re.compile(r"^[a-f0-9]{40}$")


def validate_release_shas(served: dict[str, str], expected_main_sha: str) -> list[str]:
    """Require both hosts to serve one valid, identical, exact main release SHA."""
    errors: list[str] = []
    if not COMMIT_RE.fullmatch(expected_main_sha):
        return ["expected_main_sha_missing_or_invalid"]

    missing_hosts = [host for host in HOSTS if not COMMIT_RE.fullmatch(served.get(host, ""))]
    if missing_hosts:
        errors.append("missing_or_invalid_health_sha:" + ",".join(missing_hosts))

    valid_values = [served[host] for host in HOSTS if COMMIT_RE.fullmatch(served.get(host, ""))]
    if len(valid_values) == len(HOSTS) and len(set(valid_values)) != 1:
        errors.append("apex_www_sha_mismatch")

    for host in HOSTS:
        value = served.get(host, "")
        if COMMIT_RE.fullmatch(value) and value != expected_main_sha:
            errors.append(f"{host}_sha_does_not_match_expected_main")

    return errors
