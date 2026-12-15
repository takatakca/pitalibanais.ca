import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from ppp_p0_get_proof_lib import HOSTS, validate_release_shas


class ReleaseShaValidationTests(unittest.TestCase):
    def test_accepts_identical_exact_main_sha_on_both_hosts(self):
        expected = "a" * 40
        served = {host: expected for host in HOSTS}
        self.assertEqual(validate_release_shas(served, expected), [])

    def test_rejects_apex_www_sha_split_even_if_each_sha_is_valid(self):
        expected = "a" * 40
        served = {HOSTS[0]: "a" * 40, HOSTS[1]: "b" * 40}
        errors = validate_release_shas(served, expected)
        self.assertIn("apex_www_sha_mismatch", errors)
        self.assertIn(f"{HOSTS[1]}_sha_does_not_match_expected_main", errors)

    def test_rejects_same_stale_sha_on_both_hosts(self):
        expected = "a" * 40
        served = {host: "b" * 40 for host in HOSTS}
        errors = validate_release_shas(served, expected)
        self.assertIn(f"{HOSTS[0]}_sha_does_not_match_expected_main", errors)
        self.assertIn(f"{HOSTS[1]}_sha_does_not_match_expected_main", errors)

    def test_rejects_missing_host_health_response(self):
        expected = "a" * 40
        served = {HOSTS[0]: expected}
        errors = validate_release_shas(served, expected)
        self.assertTrue(any(error.startswith("missing_or_invalid_health_sha:") for error in errors))

    def test_rejects_invalid_expected_main_sha(self):
        errors = validate_release_shas({host: "a" * 40 for host in HOSTS}, "not-a-sha")
        self.assertEqual(errors, ["expected_main_sha_missing_or_invalid"])


if __name__ == "__main__":
    unittest.main()
