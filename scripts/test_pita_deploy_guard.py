"""Unit tests for the Pita deployment target guard; no network or secrets."""
import unittest

from pita_deploy_guard import (
    SHARED_BMBD_ALIAS_RESOURCE_ID,
    validate_deploy_target,
)


class PitaDeployTargetGuardTests(unittest.TestCase):
    def setUp(self):
        self.env = {
            "DEPLOY_ENABLED": "true",
            "DOMAIN_OWNER_APPROVED": "true",
            "RESOURCE_APPROVED": "true",
            "COOLIFY_ORIGIN": "https://coolify.example.test",
            "COOLIFY_RESOURCE_ID": "pita-dedicated-12345678",
            "DEPLOY_WEBHOOK": (
                "https://coolify.example.test/api/v1/deploy"
                "?uuid=pita-dedicated-12345678"
            ),
        }

    def test_accepts_explicit_dedicated_target(self):
        self.assertIsNone(validate_deploy_target(self.env))

    def test_deployment_disabled_by_default(self):
        self.env["DEPLOY_ENABLED"] = "false"
        with self.assertRaisesRegex(ValueError, "not explicitly enabled"):
            validate_deploy_target(self.env)

    def test_requires_domain_owner_approval(self):
        self.env["DOMAIN_OWNER_APPROVED"] = "false"
        with self.assertRaisesRegex(ValueError, "domain owner"):
            validate_deploy_target(self.env)

    def test_requires_dedicated_resource_attestation(self):
        self.env["RESOURCE_APPROVED"] = "false"
        with self.assertRaisesRegex(ValueError, "dedicated Pita"):
            validate_deploy_target(self.env)

    def test_requires_resource_id(self):
        self.env["COOLIFY_RESOURCE_ID"] = ""
        with self.assertRaisesRegex(ValueError, "resource ID"):
            validate_deploy_target(self.env)

    def test_rejects_shared_bmbd_alias_resource(self):
        self.env["COOLIFY_RESOURCE_ID"] = SHARED_BMBD_ALIAS_RESOURCE_ID
        self.env["DEPLOY_WEBHOOK"] = (
            "https://coolify.example.test/api/v1/deploy"
            f"?uuid={SHARED_BMBD_ALIAS_RESOURCE_ID}"
        )
        with self.assertRaisesRegex(ValueError, "shared BMBD"):
            validate_deploy_target(self.env)

    def test_requires_matching_webhook_resource(self):
        self.env["DEPLOY_WEBHOOK"] = (
            "https://coolify.example.test/api/v1/deploy?uuid=another-resource-1234"
        )
        with self.assertRaisesRegex(ValueError, "does not match"):
            validate_deploy_target(self.env)

    def test_requires_approved_origin(self):
        self.env["DEPLOY_WEBHOOK"] = (
            "https://other.example.test/api/v1/deploy?uuid=pita-dedicated-12345678"
        )
        with self.assertRaisesRegex(ValueError, "host does not match"):
            validate_deploy_target(self.env)

    def test_rejects_http_webhook(self):
        self.env["DEPLOY_WEBHOOK"] = (
            "http://coolify.example.test/api/v1/deploy?uuid=pita-dedicated-12345678"
        )
        with self.assertRaisesRegex(ValueError, "HTTPS Coolify"):
            validate_deploy_target(self.env)

    def test_rejects_extra_or_duplicate_query_parameters(self):
        self.env["DEPLOY_WEBHOOK"] = (
            "https://coolify.example.test/api/v1/deploy"
            "?uuid=pita-dedicated-12345678&force=true"
        )
        with self.assertRaisesRegex(ValueError, "exactly one"):
            validate_deploy_target(self.env)

    def test_rejects_userinfo_in_webhook(self):
        self.env["DEPLOY_WEBHOOK"] = (
            "https://token@coolify.example.test/api/v1/deploy"
            "?uuid=pita-dedicated-12345678"
        )
        with self.assertRaisesRegex(ValueError, "HTTPS Coolify"):
            validate_deploy_target(self.env)


if __name__ == "__main__":
    unittest.main()
