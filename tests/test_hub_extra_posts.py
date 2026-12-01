import datetime as dt
import json
import unittest
from io import BytesIO
from pathlib import Path
from unittest.mock import patch
from scripts.hub_extra_posts import (
    BLUESKY_DID, FACEBOOK_ID, parse_facebook, parse_threads,
    parse_bluesky, pinterest_ids, parse_pinterest_pin, collect_pinterest,
)
from scripts.hub_media import attach_fingerprints, fingerprint
from scripts.hub_posts import enrich_snapshot


def page(data, identifier=""):
    return f'<script type="application/ld+json" id="{identifier}">{json.dumps(data)}</script>'


class ExtraOriginalPostsTests(unittest.TestCase):
    def test_facebook_only_imports_the_official_authors_own_message_and_art(self):
        item = {"__typename": "Story", "post_id": "123", "creation_time": 1796141042,
                "actors": [{"id": FACEBOOK_ID, "url": "https://www.facebook.com/camaradeputados"}],
                "permalink_url": "https://www.facebook.com/camaradeputados/posts/pfbidOriginal",
                "message": {"text": "Texto original da Câmara."},
                "attachments": [{"media": {"__typename": "Photo", "photo_image": {"uri": "https://scontent.xx.fbcdn.net/original.jpg"}}}],
                "attached_story": {"message": {"text": "Não importar este texto de outro autor."}}}
        post = parse_facebook(page(item))[0]
        self.assertEqual(post["caption"], item["message"]["text"])
        self.assertEqual(post["mediaUrl"], "https://scontent.xx.fbcdn.net/original.jpg")
        item["actors"][0]["id"] = "foreign"
        with self.assertRaises(ValueError):
            parse_facebook(page(item))

    def test_threads_checks_author_and_excludes_replies_and_reposts(self):
        item = {"user": {"username": "camaradosdeputados"}, "pk": "123456789", "code": "DOriginal123",
                "taken_at": 1796141045, "caption": {"text": "Legenda original."},
                "image_versions2": {"candidates": [{"width": 1080, "height": 1440, "url": "https://scontent.cdninstagram.com/original.jpg"}]}}
        self.assertEqual(parse_threads(page(item))[0]["type"], "image")
        for change in ({"is_reply": True}, {"is_ghost_post": True}, {"share_info": {"reposted_post": {"pk": "foreign"}}}):
            item["text_post_app_info"] = change
            with self.assertRaises(ValueError):
                parse_threads(page(item))
        item.pop("text_post_app_info")
        item["user"]["username"] = "anotheraccount"
        with self.assertRaises(ValueError):
            parse_threads(page(item))

    def test_bluesky_uses_the_verified_identity_and_original_record_date(self):
        item = {"author": {"did": BLUESKY_DID}, "uri": f"at://{BLUESKY_DID}/app.bsky.feed.post/3n3mmpxtc7c27",
                "record": {"$type": "app.bsky.feed.post", "text": "Informação original.", "createdAt": "2026-12-01T16:03:46Z"},
                "embed": {"images": [{"fullsize": "https://cdn.bsky.app/original.jpg"}]}}
        data = {"feed": [{"post": item}]}
        post = parse_bluesky(data)[0]
        self.assertEqual(post["publishedAt"], "2026-12-01T16:03:46+00:00")
        self.assertIn(BLUESKY_DID, post["permalink"])
        data["feed"][0]["reason"] = {"$type": "app.bsky.feed.defs#reasonRepost"}
        with self.assertRaises(ValueError):
            parse_bluesky(data)
        data["feed"][0].pop("reason")
        item["author"]["did"] = "did:plc:other"
        with self.assertRaises(ValueError):
            parse_bluesky(data)

    def test_pinterest_requires_the_profile_and_original_pin_author(self):
        options = json.dumps([["username", "camaradosdeputados"]])
        data = {"initialReduxState": {"users": {"1": {"username": "camaradosdeputados"}}, "resources": {"UserPinsResource": {options: {"data": [{"type": "pin", "id": "123"}]}}}}}
        self.assertEqual(pinterest_ids(page(data, "__PWS_INITIAL_PROPS__")), ["123"])
        pin = {"@type": "SocialMediaPosting", "author": {"url": "https://br.pinterest.com/camaradosdeputados/"},
               "datePublished": "2026-10-01T22:26:43Z", "headline": "O papel do Legislativo", "articleBody": "1 de out. de 2026 — Texto original.",
               "image": "https://i.pinimg.com/originals/original.jpg", "mainEntityOfPage": {"@id": "https://www.pinterest.com/pin/456/"}}
        post = parse_pinterest_pin(page(pin), "123")
        self.assertEqual(post["id"], "456")
        self.assertEqual(post["caption"], "O papel do Legislativo\n\nTexto original.")
        self.assertEqual(post["publishedAt"], "2026-10-01T22:26:43+00:00")
        pin["author"]["url"] = "https://br.pinterest.com/anotheraccount/"
        with self.assertRaises(ValueError):
            parse_pinterest_pin(page(pin), "123")

    def test_post_collection_does_not_refresh_follower_observations(self):
        now = dt.datetime(2026, 12, 1, 19, tzinfo=dt.timezone.utc)
        old = (now - dt.timedelta(hours=1)).isoformat()
        result = enrich_snapshot({"facebook": {"followers": 100, "observedAt": old}}, {}, now=now, fetch=lambda name: ([{"id": "123"}], None))
        self.assertEqual(result["facebook"]["followers"], 100)
        self.assertEqual(result["facebook"]["observedAt"], old)
        self.assertEqual(result["facebook"]["postsObservedAt"], now.isoformat())

    def test_signed_image_urls_reuse_analysis_and_failures_keep_the_post(self):
        previous = {"threads": {"posts": [{"id": "1", "caption": "Original", "mediaUrl": "https://scontent.cdninstagram.com/a.jpg?old=1", "mediaFingerprint": "a" * 64, "mediaAspect": 750}]}}
        snapshot = {"threads": {"posts": [{"id": "1", "caption": "Original", "mediaUrl": "https://scontent.cdninstagram.com/a.jpg?new=2"}, {"id": "2", "caption": "Novo", "mediaUrl": "https://scontent.cdninstagram.com/b.jpg"}]}}
        calls = []
        def fail(url):
            calls.append(url)
            raise OSError("unavailable")
        attach_fingerprints(snapshot, previous, fetch=fail)
        self.assertEqual(len(calls), 1)
        self.assertEqual(snapshot["threads"]["posts"][0]["mediaFingerprint"], "a" * 64)
        self.assertEqual(len(snapshot["threads"]["posts"]), 2)
        with self.assertRaises(ValueError):
            fingerprint("https://localhost/private.jpg")

    def test_visual_signature_survives_cdn_jpeg_recompression(self):
        from PIL import Image
        portrait = Path(__file__).resolve().parents[1] / "nossas-redes/media/equipe-demo/ana-moreira.png"
        original = portrait.read_bytes()
        compressed = BytesIO()
        with Image.open(BytesIO(original)) as image:
            image.convert("RGB").save(compressed, format="JPEG", quality=75)
        with patch("scripts.hub_media.urlopen", return_value=BytesIO(original)):
            first = fingerprint("https://i.pinimg.com/original.png")
        with patch("scripts.hub_media.urlopen", return_value=BytesIO(compressed.getvalue())):
            second = fingerprint("https://i.pinimg.com/recompressed.jpg")
        self.assertEqual(first["mediaAspect"], second["mediaAspect"])
        self.assertLessEqual((int(first["mediaFingerprint"], 16) ^ int(second["mediaFingerprint"], 16)).bit_count(), 12)

    def test_pinterest_graph_metadata_and_profile_failure_use_verified_pages(self):
        pin = {"@type": ["SocialMediaPosting"], "author": [{"url": "https://www.pinterest.com/camaradosdeputados/"}],
               "datePublished": "2026-10-01T22:26:43Z", "headline": "Publicação original", "description": "Texto original.",
               "image": [{"url": "https://i.pinimg.com/originals/original.jpg"}], "mainEntityOfPage": {"@id": "https://www.pinterest.com/pin/456/"}}
        def get(url):
            if "/pin/" not in url:
                raise ValueError("pinterest_public_profile_unavailable")
            return page({"@graph": [pin]})
        posts, warning = collect_pinterest(get, with_status=True)
        self.assertEqual([post["id"] for post in posts], ["456"])
        self.assertEqual(warning, "profile_unavailable_original_links_only")

    def test_verified_seed_keeps_its_observation_time_and_expires(self):
        now = dt.datetime(2026, 12, 1, 19, tzinfo=dt.timezone.utc)
        old = (now - dt.timedelta(hours=1)).isoformat()
        seed = {"pinterest": {"posts": [{"id": "123"}], "postsObservedAt": old}}
        def fail(name):
            raise ValueError("public_source_unavailable")
        result = enrich_snapshot({}, {}, now=now, fetch=fail, seed=seed)
        self.assertEqual(result["pinterest"]["postsObservedAt"], old)
        result = enrich_snapshot({}, {}, now=now+dt.timedelta(days=8), fetch=fail, seed=seed)
        self.assertNotIn("posts", result["pinterest"] or {})
        result = enrich_snapshot({}, {"pinterest": {"posts": [], "postsObservedAt": old}}, now=now, fetch=fail, seed=seed)
        self.assertEqual(result["pinterest"]["posts"], [])

    def test_pinterest_fallback_only_renews_pins_actually_rechecked(self):
        now = dt.datetime(2026, 12, 1, 19, tzinfo=dt.timezone.utc)
        old = (now-dt.timedelta(hours=1)).isoformat()
        previous = {"pinterest": {"posts": [{"id": "1"}, {"id": "2"}], "postsObservedAt": old, "postsLimited": False}}
        def fetch(name):
            return ([{"id": "1"}], "profile_unavailable_original_links_only") if name == "pinterest" else ([], None)
        result = enrich_snapshot({}, previous, now=now, fetch=fetch)
        self.assertEqual(result["pinterest"]["postsObservedAt"], old)
        previous["pinterest"]["posts"] = [{"id": "1"}]
        result = enrich_snapshot({}, previous, now=now, fetch=fetch)
        self.assertEqual(result["pinterest"]["postsObservedAt"], now.isoformat())
        previous["pinterest"]["posts"].append({"id": "2"})
        result = enrich_snapshot({}, previous, now=now+dt.timedelta(days=8), fetch=fetch)
        self.assertEqual(result["pinterest"]["posts"], [{"id": "1"}])


if __name__ == "__main__":
    unittest.main()
