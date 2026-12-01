"""Original public posts for Nossas Redes; no login, tokens or synthetic media."""
import datetime as dt
import html
from html.parser import HTMLParser
import json
import re
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import quote, urlsplit, urlunsplit
from urllib.request import Request, urlopen

UTC = dt.timezone.utc
NETWORKS = ("tiktok", "linkedin", "x", "kwai", "facebook", "threads", "bluesky", "pinterest")
MAX_BODY = 6_000_000
# Verified original already linked by the previous prototype. oEmbed provides
# its original text/date; it is not claimed to be a recent timeline item.
X_ORIGINALS = ("1948810868122415120",)


def get_text(url):
    request = Request(url, headers={
        "User-Agent": "CamaraPublicFeed/1.0 (+https://www.camara.leg.br)",
        "Accept": "text/html,application/json", "Accept-Language": "pt-BR,pt;q=0.9",
    })
    with urlopen(request, timeout=18) as response:
        data = response.read(MAX_BODY + 1)
        if len(data) > MAX_BODY:
            raise ValueError("response_too_large")
        return data.decode("utf-8", errors="replace")


def safe_https(value):
    if not isinstance(value, str) or len(value) > 5000:
        return None
    url = urlsplit(html.unescape(value))
    return html.unescape(value) if url.scheme == "https" and url.hostname and not url.username and not url.password else None


def timestamp(value):
    try:
        parsed = dt.datetime.fromisoformat(str(value).replace("Z", "+00:00"))
        return parsed.astimezone(UTC) if parsed.tzinfo else None
    except (ValueError, TypeError):
        return None


def scripts(page):
    for attrs, body in re.findall(r"<script\b([^>]*)>(.*?)</script\s*>", page, re.I | re.S):
        try:
            yield attrs, json.loads(body)
        except (ValueError, TypeError):
            continue


class ArticleMedia(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.media = {}
        self.current = None

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "article":
            match = re.fullmatch(r"urn:li:activity:(\d+)", attrs.get("data-activity-urn", ""))
            self.current = match.group(1) if match else None
            if self.current:
                self.media[self.current] = {"mediaUrls": [], "videoUrl": None}
        if not self.current:
            return
        value = self.media[self.current]
        if tag == "img":
            url = safe_https(attrs.get("data-delayed-url") or attrs.get("src"))
            if url and urlsplit(url).hostname == "media.licdn.com" and any(part in url for part in ("feedshare", "article-cover", "videocover")):
                if url not in value["mediaUrls"]:
                    value["mediaUrls"].append(url)
        if tag == "video":
            poster = safe_https(attrs.get("data-poster-url"))
            if poster:
                value["mediaUrls"] = [poster]
            try:
                sources = json.loads(attrs.get("data-sources", "[]"))
            except ValueError:
                sources = []
            for source in sources:
                url = safe_https(source.get("src")) if isinstance(source, dict) else None
                if url and urlsplit(url).hostname == "dms.licdn.com" and source.get("type") == "video/mp4":
                    value["videoUrl"] = url
                    break

    def handle_endtag(self, tag):
        if tag == "article":
            self.current = None


def parse_linkedin(page):
    media = ArticleMedia()
    media.feed(page)
    result = []
    for attrs, data in scripts(page):
        if "ld+json" not in attrs:
            continue
        rows = data.get("@graph", [data]) if isinstance(data, dict) else data if isinstance(data, list) else []
        for item in rows:
            if not isinstance(item, dict) or item.get("@type") != "SocialMediaPosting":
                continue
            author = urlsplit(str((item.get("author") or {}).get("url", "")))
            if not author.hostname or not author.hostname.endswith(".linkedin.com") or author.path.rstrip("/") != "/company/camaradosdeputados":
                continue
            original = safe_https(item.get("url"))
            match = re.search(r"/posts/camaradosdeputados_[^/?]+-activity-(\d+)-", original or "")
            date = timestamp(item.get("datePublished"))
            if not match or not date or not isinstance(item.get("text"), str):
                continue
            identifier = match.group(1)
            value = media.media.get(identifier, {"mediaUrls": [], "videoUrl": None})
            result.append({
                "id": identifier, "caption": item["text"][:8000], "permalink": original,
                "publishedAt": date.isoformat(), "mediaUrl": next(iter(value["mediaUrls"]), None),
                "mediaUrls": value["mediaUrls"][:12], "videoUrl": value["videoUrl"],
                "type": "video" if value["videoUrl"] else "carousel" if len(value["mediaUrls"]) > 1 else "image" if value["mediaUrls"] else "text",
            })
    if not result:
        raise ValueError("linkedin_public_posts_unavailable")
    return sorted(result, key=lambda item: item["publishedAt"], reverse=True)[:12]


def parse_tiktok(page):
    for attrs, value in scripts(page):
        if "__FRONTITY_CONNECT_STATE__" not in attrs or not isinstance(value, dict):
            continue
        data = (value.get("source") or {}).get("data") or {}
        context = data.get("/embed/@camaradosdeputados")
        if not isinstance(context, dict):
            continue
        user = context.get("userInfo") or {}
        if user.get("uniqueId", "").lower() != "camaradosdeputados" or user.get("privateAccount") or context.get("isError"):
            raise ValueError("tiktok_public_profile_unavailable")
        rows = context.get("videoList")
        if not isinstance(rows, list):
            continue
        result = []
        for item in rows:
            if not isinstance(item, dict) or item.get("authorUniqueId", "").lower() != "camaradosdeputados" or item.get("privateItem"):
                continue
            identifier = str(item.get("id") or "")
            if not re.fullmatch(r"\d{10,25}", identifier) or not isinstance(item.get("desc"), str):
                continue
            # The official creator embed omits publication times. Do not invent
            # a timestamp from collection time or undocumented ID arithmetic.
            published = item.get("createTime")
            date = dt.datetime.fromtimestamp(published, UTC).isoformat() if isinstance(published, int) and 0 < published < 10**11 else None
            media = safe_https(item.get("originCoverUrl") or item.get("coverUrl"))
            result.append({"id": identifier, "caption": item["desc"][:8000],
                           "permalink": f"https://www.tiktok.com/@camaradosdeputados/video/{identifier}",
                           "publishedAt": date, "mediaUrl": media, "type": "video"})
        if result:
            # The embed includes old pinned videos first; choose the latest IDs.
            return sorted(result, key=lambda item: int(item["id"]), reverse=True)[:10]
    raise ValueError("tiktok_creator_embed_posts_unavailable")


class TweetEmbed(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.in_paragraph = False
        self.paragraph_depth = 0
        self.text = []
        self.date_text = []
        self.in_date = False

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "p": self.in_paragraph = True
        if tag == "br" and self.in_paragraph: self.text.append("\n")
        if tag == "a" and "/camaradeputados/status/" in attrs.get("href", "") and not self.in_paragraph: self.in_date = True

    def handle_endtag(self, tag):
        if tag == "p": self.in_paragraph = False
        if tag == "a": self.in_date = False

    def handle_data(self, data):
        if self.in_paragraph: self.text.append(data)
        if self.in_date: self.date_text.append(data)


def parse_x_oembed(data, identifier):
    author = urlsplit(str(data.get("author_url", "")))
    if author.hostname not in ("x.com", "twitter.com", "www.twitter.com") or author.path.rstrip("/").lower() != "/camaradeputados":
        raise ValueError("x_unexpected_author")
    parser = TweetEmbed()
    parser.feed(data.get("html", ""))
    caption = "".join(parser.text).strip()
    if not caption:
        raise ValueError("x_original_text_unavailable")
    date_text = "".join(parser.date_text).strip()
    try: day = dt.datetime.strptime(date_text, "%B %d, %Y").date().isoformat()
    except ValueError: day = None
    return {"id": str(identifier), "caption": caption[:8000], "permalink": f"https://x.com/camaradeputados/status/{identifier}",
            "publishedAt": None, "publishedDate": day, "mediaUrl": None, "type": "text"}


def parse_x_timeline(page):
    result = []
    for _, data in scripts(page):
        stack = [data]
        inspected = 0
        while stack and inspected < 20000:
            inspected += 1
            value = stack.pop()
            if isinstance(value, dict):
                user = value.get("user") or {}
                if isinstance(user, dict) and user.get("screen_name", "").lower() == "camaradeputados":
                    identifier = str(value.get("id_str") or value.get("id") or "")
                    caption = value.get("full_text") or value.get("text")
                    created = value.get("created_at")
                    try: date = dt.datetime.strptime(created, "%a %b %d %H:%M:%S %z %Y").isoformat()
                    except (ValueError, TypeError): date = None
                    if identifier.isdigit() and isinstance(caption, str) and date:
                        images = [safe_https(item.get("media_url_https")) for item in (value.get("extended_entities") or value.get("entities") or {}).get("media", []) if isinstance(item, dict)]
                        images = [url for url in images if url]
                        result.append({"id": identifier, "caption": caption[:8000], "permalink": f"https://x.com/camaradeputados/status/{identifier}", "publishedAt": date, "mediaUrl": next(iter(images), None), "mediaUrls": images, "type": "carousel" if len(images) > 1 else "image" if images else "text"})
                stack.extend(value.values())
            elif isinstance(value, list): stack.extend(value)
    if not result: raise ValueError("x_timeline_posts_unavailable")
    return list({post["id"]: post for post in result}.values())[:12]


def parse_kwai(page):
    result = []
    for attrs, data in scripts(page):
        if "ld+json" not in attrs or not isinstance(data, dict) or data.get("@type") != "ItemList":
            continue
        for item in data.get("itemListElement", []):
            if not isinstance(item, dict) or item.get("@type") != "VideoObject":
                continue
            creator = (item.get("creator") or {}).get("mainEntity") or {}
            author = urlsplit(str(creator.get("url", "")))
            if author.hostname not in ("kwai.com", "www.kwai.com") or author.path.rstrip("/") != "/@camaradosdeputados":
                continue
            original = safe_https(item.get("url"))
            address = urlsplit(original or "")
            identifier = re.fullmatch(r"/@camaradosdeputados/video/(\d+)/?", address.path)
            date = timestamp(item.get("uploadDate"))
            if address.hostname not in ("kwai.com", "www.kwai.com") or not identifier or not date or not isinstance(item.get("description"), str):
                continue
            thumbnails = item.get("thumbnailUrl", [])
            if isinstance(thumbnails, str): thumbnails = [thumbnails]
            media = [value for url in thumbnails if (value := safe_https(url))]
            video = safe_https(item.get("contentUrl"))
            if video and not (urlsplit(video).hostname or "").endswith(".kwai.net"): video = None
            result.append({"id": identifier.group(1), "caption": item["description"][:8000],
                           "permalink": original, "publishedAt": date.isoformat(), "mediaUrl": next(iter(media), None),
                           "videoUrl": video, "type": "video"})
    if not result: raise ValueError("kwai_public_posts_unavailable")
    return sorted(result, key=lambda item: item["publishedAt"], reverse=True)[:12]


def collect_network(network, get=get_text):
    if network == "pinterest":
        from scripts.hub_extra_posts import collect_pinterest
        return collect_pinterest(get, with_status=True)
    if network in ("facebook", "threads", "bluesky", "pinterest"):
        from scripts.hub_extra_posts import collect_extra
        return collect_extra(network, get), None
    if network == "linkedin": return parse_linkedin(get("https://www.linkedin.com/company/camaradosdeputados/")), None
    if network == "tiktok": return parse_tiktok(get("https://www.tiktok.com/embed/@camaradosdeputados")), None
    if network == "kwai": return parse_kwai(get("https://kwai.com/@camaradosdeputados")), None
    if network != "x": raise ValueError("unsupported_network")
    try:
        return parse_x_timeline(get("https://syndication.twitter.com/srv/timeline-profile/screen-name/camaradeputados")), None
    except Exception:
        posts = []
        for identifier in X_ORIGINALS:
            url = "https://publish.twitter.com/oembed?url=" + quote(f"https://x.com/camaradeputados/status/{identifier}", safe="") + "&omit_script=1&dnt=true"
            posts.append(parse_x_oembed(json.loads(get(url)), identifier))
        return posts, "timeline_unavailable_original_links_only"


def enrich_snapshot(snapshot, previous, now=None, fetch=collect_network, seed=None):
    """Attach post fields without changing follower observations/history."""
    now = now or dt.datetime.now(UTC)
    stamp = now.isoformat()
    errors = {}
    if seed is None and fetch is collect_network:
        try:
            seed = json.loads((Path(__file__).resolve().parents[1] / "nossas-redes/data/snapshot.json").read_text())
        except (OSError, ValueError):
            seed = {}
    seed = seed or {}
    def run(network):
        try:
            posts, warning = fetch(network)
            return network, posts, warning
        except Exception as error:
            reason = str(error) if isinstance(error, ValueError) and re.fullmatch(r"[a-z_]{1,100}", str(error)) else type(error).__name__
            return network, None, f"public_posts_unavailable:{reason}"
    with ThreadPoolExecutor(max_workers=4) as pool:
        results = list(pool.map(run, NETWORKS))
    for network, posts, warning in results:
        base = dict(snapshot.get(network) or {})
        old = previous.get(network) or {}
        if not isinstance(old.get("posts"), list):
            old = seed.get(network) or old
        if posts is not None:
            # Do not replace a previously collected timeline by one historical
            # original when the timeline temporarily fails.
            if warning and old.get("posts") and not old.get("postsLimited"):
                old_stamp = timestamp(old.get("postsObservedAt"))
                old_is_recent = old_stamp and dt.timedelta(0) <= now-old_stamp <= dt.timedelta(days=7)
                old_ids = {post.get("id") for post in old["posts"]}
                new_ids = {post.get("id") for post in posts}
                # Pinterest may revalidate the complete known selection. A
                # partial selection must not renew unchecked cached pins.
                if network != "pinterest" or (old_is_recent and not old_ids <= new_ids):
                    posts = None
            if posts is not None:
                base.update({"posts": posts, "postsObservedAt": stamp, "postsLimited": bool(warning)})
                if network == "linkedin": base["observedAt"] = stamp
        if posts is None:
            observed = timestamp(old.get("postsObservedAt"))
            if observed and dt.timedelta(0) <= now - observed <= dt.timedelta(days=7):
                base.update({key: old[key] for key in ("posts", "postsObservedAt", "postsLimited") if key in old})
            else:
                base.pop("posts", None); base.pop("postsObservedAt", None)
        if warning: errors[network] = warning
        snapshot[network] = base or None
    snapshot["postErrors"] = errors
    from scripts.hub_media import attach_fingerprints
    if fetch is collect_network:
        attach_fingerprints(snapshot, previous)
    return snapshot
