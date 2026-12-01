"""Small visual signatures for confirming republications across public CDNs.

Only analysis metadata is stored. Original images are neither changed nor saved.
"""
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
import re
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

MEDIA_DOMAINS = ("cdninstagram.com", "fbcdn.net", "pinimg.com", "bsky.app", "tiktokcdn.com", "tiktokcdn-us.com", "tiktokcdn-eu.com", "licdn.com", "kwai.net")


def fingerprint(url):
    from PIL import Image, ImageOps
    address = urlsplit(url)
    if address.scheme != "https" or address.username or address.password or not any(address.hostname == host or (address.hostname or "").endswith("." + host) for host in MEDIA_DOMAINS):
        raise ValueError("unsupported_media_host")
    request = Request(url, headers={"User-Agent": "CamaraPublicFeed/1.0", "Accept": "image/*"})
    with urlopen(request, timeout=10) as response:
        raw = response.read(3_000_001)
    if len(raw) > 3_000_000:
        raise ValueError("image_too_large")
    with Image.open(BytesIO(raw)) as image:
        if image.width * image.height > 24_000_000 or min(image.size) < 64:
            raise ValueError("unsupported_image_size")
        image = ImageOps.exif_transpose(image)
        aspect = round(1000 * image.width / image.height)
        pixels = list(image.convert("L").resize((17, 16), Image.Resampling.LANCZOS).get_flattened_data())
        value = 0
        for y in range(16):
            for x in range(16):
                value = (value << 1) | (pixels[y * 17 + x] > pixels[y * 17 + x + 1])
        return {"mediaFingerprint": f"{value:064x}", "mediaAspect": aspect}


def attach_fingerprints(snapshot, previous, fetch=fingerprint):
    jobs = []
    for network, value in snapshot.items():
        if not isinstance(value, dict) or not isinstance(value.get("posts"), list):
            continue
        old = {post.get("id"): post for post in (previous.get(network) or {}).get("posts", []) if isinstance(post, dict)}
        for post in value["posts"][:20]:
            url = post.get("mediaUrl")
            if not isinstance(url, str):
                continue
            prior = old.get(post.get("id")) or {}
            if prior.get("caption") == post.get("caption") and urlsplit(prior.get("mediaUrl") or "").path == urlsplit(url).path and re.fullmatch(r"[a-f0-9]{64}", prior.get("mediaFingerprint", "")):
                post.update({key: prior[key] for key in ("mediaFingerprint", "mediaAspect") if key in prior})
            else:
                jobs.append((post, url))
    def read(job):
        post, url = job
        try:
            post.update(fetch(url))
        except Exception:
            # Unavailable media never removes an otherwise valid original post.
            pass
    with ThreadPoolExecutor(max_workers=6) as pool:
        list(pool.map(read, jobs))
    return snapshot
