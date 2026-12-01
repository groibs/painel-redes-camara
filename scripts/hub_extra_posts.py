"""Public, author-checked Facebook, Threads, Bluesky and Pinterest posts."""
import datetime as dt
import json
import re
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import quote, urlsplit

from scripts.hub_posts import get_text, safe_https, scripts, timestamp, UTC

FACEBOOK_ID = "100064604055220"
# Resolved from the institution's camara.leg.br handle and checked against
# the verified Câmara account. The current handle is camaradosdeputados.bsky.social.
BLUESKY_DID = "did:plc:ndqm4sqxiroxdx5aik2dk2ig"
# IDs actually read from the public institutional profile on 2026-12-01.
# Used only to discover pages to re-read, never as newly observed post data.
PINTEREST_ORIGINALS = ("1024920827735413187", "1024920827735413174", "1024920827735413165", "1024920827735413141")


def objects(value):
    stack = [value]
    for _ in range(80000):
        if not stack:
            return
        item = stack.pop()
        if isinstance(item, dict):
            yield item
            stack.extend(reversed(list(item.values())))
        elif isinstance(item, list):
            stack.extend(reversed(item))


def page_objects(page):
    for _, data in scripts(page):
        yield from objects(data)


def path(value, *keys):
    for key in keys:
        if not isinstance(value, dict):
            return None
        value = value.get(key)
    return value


def epoch(value):
    if type(value) not in (int, float) or not 0 < value < 10**11:
        return None
    return dt.datetime.fromtimestamp(value, UTC).isoformat()


def unique_posts(posts, network):
    result = {post["id"]: post for post in posts}
    if not result:
        raise ValueError(network + "_public_posts_unavailable")
    return sorted(result.values(), key=lambda post: post.get("publishedAt") or "", reverse=True)[:20]


def meta_media(value):
    images, videos = [], []
    for item in objects(value):
        if item.get("__typename") not in ("Photo", "Video"):
            continue
        image = safe_https(path(item, "photo_image", "uri") or path(item, "preferred_thumbnail", "image", "uri"))
        if image and image not in images:
            images.append(image)
        for nested in objects(item):
            video = safe_https(nested.get("browser_native_hd_url") or nested.get("browser_native_sd_url") or nested.get("playable_url"))
            if video and (urlsplit(video).hostname or "").endswith(".fbcdn.net") and video not in videos:
                videos.append(video)
    return images[:12], next(iter(videos), None)


def parse_facebook(page):
    result = []
    for item in page_objects(page):
        if item.get("__typename") != "Story" or not str(item.get("post_id", "")).isdigit():
            continue
        authors = item.get("actors") or []
        if not any(author.get("id") == FACEBOOK_ID and str(author.get("url", "")).rstrip("/") == "https://www.facebook.com/camaradeputados" for author in authors if isinstance(author, dict)):
            continue
        original = safe_https(item.get("permalink_url"))
        address = urlsplit(original or "")
        if address.hostname not in ("www.facebook.com", "facebook.com") or not re.fullmatch(r"/camaradeputados/(?:posts/[\w]+|videos/\d+)/?", address.path):
            continue
        content = path(item, "comet_sections", "content", "story") or {}
        caption = (path(item, "message", "text") or path(content, "comet_sections", "message", "story", "message", "text") or path(content, "comet_sections", "message_container", "story", "message", "text"))
        date = epoch(item.get("creation_time"))
        if not isinstance(caption, str) or not caption.strip() or not date:
            continue
        media, video = meta_media(item.get("attachments") or [])
        result.append({"id": str(item["post_id"]), "caption": caption[:8000], "permalink": original.split("?")[0],
                       "publishedAt": date, "mediaUrl": next(iter(media), None), "mediaUrls": media,
                       "videoUrl": video, "type": "video" if video else "carousel" if len(media) > 1 else "image" if media else "text"})
    return unique_posts(result, "facebook")


def threads_image(item):
    candidates = path(item, "image_versions2", "candidates") or []
    candidates = sorted((image for image in candidates if isinstance(image, dict)), key=lambda image: (image.get("width") or 0) * (image.get("height") or 0), reverse=True)
    return next((url for image in candidates if (url := safe_https(image.get("url")))), None)


def parse_threads(page):
    result = []
    for item in page_objects(page):
        if path(item, "user", "username") != "camaradosdeputados" or "caption" not in item:
            continue
        info = item.get("text_post_app_info") or {}
        if info.get("is_reply") or info.get("is_ghost_post") or path(info, "share_info", "reposted_post"):
            continue
        identifier, code = str(item.get("pk") or ""), item.get("code")
        caption, date = path(item, "caption", "text"), epoch(item.get("taken_at"))
        if not identifier.isdigit() or not isinstance(code, str) or not re.fullmatch(r"[\w-]{5,30}", code) or not isinstance(caption, str) or not date:
            continue
        children = item.get("carousel_media") or [item]
        media = list(dict.fromkeys(url for child in children if isinstance(child, dict) and (url := threads_image(child))))[:12]
        video = next((url for source in item.get("video_versions") or [] if isinstance(source, dict) and (url := safe_https(source.get("url")))), None)
        result.append({"id": identifier, "caption": caption[:8000], "permalink": f"https://www.threads.com/@camaradosdeputados/post/{code}",
                       "publishedAt": date, "mediaUrl": next(iter(media), None), "mediaUrls": media, "videoUrl": video,
                       "type": "video" if video else "carousel" if len(media) > 1 else "image" if media else "text"})
    return unique_posts(result, "threads")


def parse_bluesky(data):
    result = []
    for row in data.get("feed", []):
        if not isinstance(row, dict) or path(row, "reason", "$type") == "app.bsky.feed.defs#reasonRepost":
            continue
        item = row.get("post") or {}
        record = item.get("record") or {}
        if path(item, "author", "did") != BLUESKY_DID or record.get("$type") != "app.bsky.feed.post" or record.get("reply"):
            continue
        match = re.fullmatch(re.escape(f"at://{BLUESKY_DID}/app.bsky.feed.post/") + r"([a-z0-9]{13})", item.get("uri", ""))
        date, caption = timestamp(record.get("createdAt")), record.get("text")
        if not match or not date or not isinstance(caption, str):
            continue
        embed = item.get("embed") or {}
        embed = embed.get("media") or embed
        images = [url for image in embed.get("images", []) if isinstance(image, dict) and (url := safe_https(image.get("fullsize") or image.get("thumb")))]
        is_video = embed.get("$type") == "app.bsky.embed.video#view"
        if is_video and (poster := safe_https(embed.get("thumbnail"))):
            images = [poster]
        result.append({"id": match.group(1), "caption": caption[:8000], "permalink": f"https://bsky.app/profile/{BLUESKY_DID}/post/{match.group(1)}",
                       "publishedAt": date.isoformat(), "mediaUrl": next(iter(images), None), "mediaUrls": images[:12],
                       "type": "video" if is_video else "carousel" if len(images) > 1 else "image" if images else "text"})
    return unique_posts(result, "bluesky")


def pinterest_ids(page):
    for attrs, data in scripts(page):
        if "__PWS_INITIAL_PROPS__" not in attrs:
            continue
        state = data.get("initialReduxState") or {}
        if not any(user.get("username") == "camaradosdeputados" for user in (state.get("users") or {}).values() if isinstance(user, dict)):
            continue
        for options, resource in (path(state, "resources", "UserPinsResource") or {}).items():
            if dict(json.loads(options)).get("username") != "camaradosdeputados":
                continue
            return list(dict.fromkeys(str(pin["id"]) for pin in resource.get("data", []) if isinstance(pin, dict) and pin.get("type") == "pin" and str(pin.get("id", "")).isdigit()))[:12]
    raise ValueError("pinterest_public_profile_unavailable")


def parse_pinterest_pin(page, requested_id):
    for attrs, data in scripts(page):
        if "ld+json" not in attrs:
            continue
        for item in objects(data):
            types = item.get("@type")
            if "SocialMediaPosting" not in (types if isinstance(types, list) else [types]):
                continue
            authors = item.get("author") or []
            authors = authors if isinstance(authors, list) else [authors]
            def official(author):
                address = urlsplit(str(author.get("url") or "")) if isinstance(author, dict) else urlsplit("")
                return address.hostname in ("www.pinterest.com", "br.pinterest.com", "pinterest.com") and address.path.rstrip("/") == "/camaradosdeputados"
            if not any(official(author) for author in authors):
                continue
            date = timestamp(item.get("datePublished"))
            title, body = item.get("headline") or item.get("name"), item.get("articleBody") or item.get("description")
            image = item.get("image")
            image = next(iter(image), None) if isinstance(image, list) else image
            image = image.get("url") or image.get("contentUrl") if isinstance(image, dict) else image
            image = safe_https(image)
            original = safe_https(path(item, "mainEntityOfPage", "@id")) or f"https://www.pinterest.com/pin/{requested_id}/"
            address = urlsplit(original)
            match = re.fullmatch(r"/pin/(\d+)/?", address.path)
            if not date or not isinstance(title, str) or not isinstance(body, str) or not image or not (urlsplit(image).hostname or "").endswith(".pinimg.com") or address.hostname not in ("www.pinterest.com", "br.pinterest.com", "pinterest.com") or not match:
                continue
            body = re.sub(r"^\d{1,2} de .{2,12} de \d{4} — ", "", body)
            return {"id": match.group(1), "caption": (title + "\n\n" + body)[:8000], "permalink": original,
                    "publishedAt": date.isoformat(), "mediaUrl": image, "type": "image"}
    raise ValueError("pinterest_original_author_unavailable")


def collect_pinterest(get=get_text, with_status=False):
    warning = None
    try:
        identifiers = pinterest_ids(get("https://www.pinterest.com/camaradosdeputados/"))
        if not identifiers:
            raise ValueError("pinterest_public_profile_unavailable")
    except Exception:
        identifiers = PINTEREST_ORIGINALS
        warning = "profile_unavailable_original_links_only"
    def read(identifier):
        for host in ("www.pinterest.com", "br.pinterest.com"):
            try:
                return parse_pinterest_pin(get(f"https://{host}/pin/{identifier}/"), identifier)
            except Exception:
                continue
        return None
    with ThreadPoolExecutor(max_workers=4) as pool:
        posts = unique_posts([post for post in pool.map(read, identifiers) if post], "pinterest")
    return (posts, warning) if with_status else posts


def collect_extra(network, get=get_text):
    if network == "facebook":
        return parse_facebook(get("https://www.facebook.com/camaradeputados/"))
    if network == "threads":
        return parse_threads(get("https://www.threads.com/@camaradosdeputados"))
    if network == "bluesky":
        return parse_bluesky(json.loads(get("https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed?actor=" + quote(BLUESKY_DID, safe="") + "&limit=40&filter=posts_no_replies")))
    if network == "pinterest":
        return collect_pinterest(get)
    raise ValueError("unsupported_network")
