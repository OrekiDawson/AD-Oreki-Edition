"""Positive/negative cases for the incremental repository policy guard."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from check_repository_policy import inspect


def check(path="src/main.js", blob=b"const ok = true;\n", previous=b"",
          is_new=False, policy="web"):
    return inspect(path, blob, previous, is_new, policy)


class RepositoryPolicyTests(unittest.TestCase):
    def test_clean_source_is_allowed(self):
        self.assertFalse(check())

    def test_crlf_in_changed_text_is_rejected(self):
        self.assertTrue(check(blob=b"line one\r\nline two\n"))

    def test_binary_blob_is_not_treated_as_crlf_text(self):
        self.assertFalse(check(path="public/icon.png", blob=b"\x89PNG\r\n"))

    def test_new_android_java_payload_is_rejected(self):
        self.assertTrue(check(path="scripts/payload/kotlin/Unexpected.java",
                              is_new=True, policy="android"))

    def test_new_android_smali_payload_is_rejected(self):
        self.assertTrue(check(path="scripts/payload/smali/Unexpected.smali",
                              is_new=True, policy="android"))

    def test_preexisting_smali_compat_file_is_not_banned(self):
        self.assertFalse(check(path="scripts/payload/smali/Legacy.smali",
                               is_new=False, policy="android"))

    def test_new_private_keystore_is_rejected(self):
        self.assertTrue(check(path="config/oreki.jks", is_new=True))

    def test_new_environment_secrets_file_is_rejected(self):
        self.assertTrue(check(path=".env.production", is_new=True))

    def test_example_environment_file_is_allowed(self):
        self.assertFalse(check(path=".env.example", is_new=True))

    def test_new_realistic_github_token_marker_is_rejected(self):
        token = b"gh" + b"p_" + b"A" * 25
        self.assertTrue(check(blob=b"export TOKEN=" + token))

    def test_old_unchanged_token_like_content_does_not_block_unrelated_edit(self):
        token = b"gh" + b"p_" + b"A" * 25
        self.assertFalse(check(blob=b"export TOKEN=" + token + b"\nsafe code", previous=b"export TOKEN=" + token))

    def test_new_marker_in_modified_tracked_bytes_is_rejected(self):
        marker = b"-----BEGIN " + b"PRIVATE KEY-----"
        previous = b"previous content\n"
        self.assertTrue(check(path="assets/records.dat", blob=previous + marker, previous=previous))

    def test_pem_body_changes_are_detected_without_rejecting_unchanged_blocks(self):
        opening = b"-----BEGIN " + b"RSA PRIVATE KEY-----\n"
        closing = b"\n-----END " + b"RSA PRIVATE KEY-----"
        previous = opening + b"U3ludGhldGljIG9sZCBmaXh0dXJl" + closing
        modified = opening + b"U3ludGhldGljIG5ldyBmaXh0dXJl" + closing
        self.assertFalse(check(path="assets/records.dat", blob=previous + b"\nother text", previous=previous))
        self.assertTrue(check(path="assets/records.dat", blob=modified, previous=previous))

    def test_indented_unclosed_headers_do_not_hide_complete_pem_changes(self):
        opening = b"-----BEGIN " + b"PRIVATE KEY-----"
        ending = b"-----END " + b"PRIVATE KEY-----"
        incomplete = (b"    " + opening + b"\n") * 256
        previous = incomplete + opening + b"\nU3ludGhldGljIG9sZA==\n" + ending
        current = incomplete + opening + b"\nU3ludGhldGljIG5ldw==\n" + ending
        self.assertFalse(check(path="assets/records.dat", blob=previous, previous=previous))
        self.assertTrue(check(path="assets/records.dat", blob=current, previous=previous))

    def test_renamed_keystore_is_treated_as_sensitive_new_path(self):
        self.assertTrue(check(path="credentials/prod.jks", is_new=True))

    def test_new_binary_blob_with_embedded_key_is_rejected(self):
        payload = b"\x00\xff" + b"-----BEGIN " + b"PRIVATE KEY-----" + b"\x00"
        self.assertTrue(check(path="assets/secret.dat", blob=payload, is_new=True))

    def test_modified_binary_blob_with_embedded_key_is_rejected(self):
        payload = b"\x00" + b"-----BEGIN " + b"PRIVATE KEY-----" + b"\x00"
        self.assertTrue(check(path="assets/storage.bin", blob=payload, is_new=False))

    def test_new_private_key_pem_header_rejected(self):
        header = b"-----BEGIN " + b"RSA PRIVATE KEY-----"
        self.assertTrue(check(blob=header))


if __name__ == "__main__":
    unittest.main()
