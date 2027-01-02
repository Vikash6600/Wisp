import os
import unittest
from unittest.mock import patch
from uuid import uuid4

import delivery


class DeliveryTests(unittest.TestCase):
    def setUp(self):
        self.apk = "https://expo.dev/artifacts/eas/test.apk?one=1&two=2"
        self.page = "https://expo.dev/accounts/example/projects/wisp-mobile/builds/" + str(uuid4())
        self.build = dict(id=self.page.split("/")[-1], platform="ANDROID", status="FINISHED",
                          artifacts={"buildUrl": self.apk})
        env = dict(EXPO_OWNER="example", PROFILE="preview", MAIL_USERNAME="ci@example.invalid",
                   MAIL_PASSWORD="dummy", GITHUB_REF_NAME="main", APK_URL=self.apk, BUILD_URL=self.page)
        self.enterContext(patch.dict(os.environ, env, NOTIFY_EMAIL="", PR_NUMBER="", PR_TITLE=""))
        self.ssl = self.enterContext(patch("delivery.smtplib.SMTP_SSL"))
        self.client = self.ssl.return_value.__enter__.return_value
        self.client.send_message.return_value = {}

    def test_eas_result(self):
        self.assertEqual(delivery.finished_android([self.build]), (self.apk, self.page))
        alternate = dict(self.build, artifacts={"applicationArchiveUrl": self.apk}, buildDetailsUrl=self.page)
        self.assertEqual(delivery.finished_android(alternate), (self.apk, self.page))

    def test_rejects_invalid_results(self):
        for payload in ([], [self.build, self.build], dict(self.build, status="ERRORED"),
                        dict(self.build, platform="IOS"), dict(self.build, artifacts=None),
                        dict(self.build, artifacts={"buildUrl": "https://example.invalid/store.aab"}),
                        dict(self.build, artifacts={"buildUrl": self.apk + "\nx=y"})):
            with self.assertRaises(ValueError):
                delivery.finished_android(payload)

    def test_gmail_default(self):
        delivery.send()
        self.assertEqual(self.ssl.call_args.args, ("smtp.gmail.com", 465))
        self.client.login.assert_called_once_with("ci@example.invalid", "dummy")
        message = self.client.send_message.call_args.args[0]
        self.assertEqual(message["To"], "ci@example.invalid")
        self.assertIn(self.apk, message.get_body(("plain",)).get_content())
        self.assertIn("Download Test APK", message.get_body(("html",)).get_content())
        self.assertNotIn("dummy", str(message))

    def test_pr_email(self):
        os.environ.update(PR_TITLE="<title>", PR_NUMBER="7", NOTIFY_EMAIL="a@example.invalid,b@example.invalid")
        delivery.send()
        message = self.client.send_message.call_args.args[0]
        self.assertEqual(len(message["To"].addresses), 2)
        self.assertIn("PR #7", message["Subject"])
        html = message.get_body(("html",)).get_content()
        self.assertIn("&lt;title&gt;", html)
        self.assertIn(self.apk.replace("&", "&amp;"), html)
        self.assertIn(self.page, html)

    @patch("builtins.print")
    def test_no_credentials(self, output):
        del os.environ["MAIL_PASSWORD"]
        delivery.send()
        output.assert_called_once()
        self.ssl.assert_not_called()

    def test_malformed_recipient(self):
        os.environ["NOTIFY_EMAIL"] = "bad"
        with self.assertRaises(ValueError):
            delivery.send()
        self.ssl.assert_not_called()
