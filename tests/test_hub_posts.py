import datetime as dt
import json
import unittest
from scripts.hub_posts import parse_linkedin,parse_tiktok,parse_x_oembed,parse_kwai,enrich_snapshot

class OriginalHubPostsTests(unittest.TestCase):
    def test_kwai_requires_official_author_and_keeps_original_video(self):
        row={'@type':'VideoObject','creator':{'mainEntity':{'url':'https://www.kwai.com/@camaradosdeputados'}},'url':'https://www.kwai.com/@camaradosdeputados/video/5257539724771863600','uploadDate':'2026-12-01T16:06:40Z','description':'Legenda original do vídeo.','thumbnailUrl':['https://p16-kimg.kwai.net/capa.webp'],'contentUrl':'https://aws-br-cdn.kwai.net/original.mp4'}
        def page():return '<script type="application/ld+json">'+json.dumps({'@type':'ItemList','itemListElement':[row]})+'</script>'
        post=parse_kwai(page())[0]
        self.assertEqual(post['caption'],row['description'])
        self.assertEqual(post['videoUrl'],row['contentUrl'])
        self.assertEqual(post['publishedAt'],'2026-12-01T16:06:40+00:00')
        row['creator']['mainEntity']['url']='https://www.kwai.com/@outroperfil'
        with self.assertRaises(ValueError):parse_kwai(page())

    def test_kwai_rejects_foreign_posts_even_inside_an_official_profile(self):
        row={'@type':'VideoObject','creator':{'mainEntity':{'url':'https://www.kwai.com/@camaradosdeputados'}},'url':'https://www.kwai.com/@outroperfil/video/123456789','uploadDate':'2026-12-01T16:06:40Z','description':'Texto.'}
        with self.assertRaises(ValueError):parse_kwai('<script type="application/ld+json">'+json.dumps({'@type':'ItemList','itemListElement':[row]})+'</script>')

    def test_linkedin_requires_official_author_and_keeps_original_media(self):
        row={'@type':'SocialMediaPosting','author':{'url':'https://br.linkedin.com/company/camaradosdeputados'},'url':'https://pt.linkedin.com/posts/camaradosdeputados_texto-activity-7533502829479649283-abc','datePublished':'2026-12-01T12:10:40Z','text':'Legenda original.'}
        page='<script type="application/ld+json">'+json.dumps({'@graph':[row]})+'</script><article data-activity-urn="urn:li:activity:7533502829479649283"><img data-delayed-url="https://media.licdn.com/feedshare-original.jpg"><img src="https://media.licdn.com/company-logo.jpg"></article>'
        post=parse_linkedin(page)[0]
        self.assertEqual(post['caption'],'Legenda original.')
        self.assertEqual(post['mediaUrls'],['https://media.licdn.com/feedshare-original.jpg'])
        row['author']['url']='https://br.linkedin.com/company/outro-perfil'
        with self.assertRaises(ValueError):parse_linkedin('<script type="application/ld+json">'+json.dumps({'@graph':[row]})+'</script>')

    def test_tiktok_uses_official_embed_and_does_not_fabricate_dates(self):
        rows=[{'id':str(7714362059076521222+i),'desc':'Texto original','authorUniqueId':'camaradosdeputados','privateItem':False,'coverUrl':'https://p16.tiktokcdn.com/capa.jpg'} for i in range(13)]
        data={'source':{'data':{'/embed/@camaradosdeputados':{'userInfo':{'uniqueId':'camaradosdeputados'},'videoList':rows}}}}
        posts=parse_tiktok('<script id="__FRONTITY_CONNECT_STATE__">'+json.dumps(data)+'</script>')
        self.assertEqual(len(posts),10)
        self.assertIsNone(posts[0]['publishedAt'])
        self.assertEqual(posts[0]['id'],rows[-1]['id'])

    def test_x_oembed_preserves_text_and_calendar_date(self):
        post=parse_x_oembed({'author_url':'https://x.com/camaradeputados','html':'<blockquote><p>Texto &amp; contexto<br>Original</p><a href="https://x.com/camaradeputados/status/123">July 25, 2025</a></blockquote>'},'123')
        self.assertEqual(post['caption'],'Texto & contexto\nOriginal')
        self.assertEqual(post['publishedDate'],'2025-07-25')
        self.assertIsNone(post['publishedAt'])

    def test_post_failures_preserve_observation_without_changing_followers(self):
        now=dt.datetime(2026,12,1,18,tzinfo=dt.timezone.utc);old=(now-dt.timedelta(hours=2)).isoformat()
        previous={'x':{'posts':[{'id':'1'}],'postsObservedAt':old,'postsLimited':False}}
        snapshot={'x':{'followers':100,'observedAt':now.isoformat()}}
        def fail(network):raise RuntimeError('offline')
        result=enrich_snapshot(snapshot,previous,now=now,fetch=fail)
        self.assertEqual(result['x']['followers'],100)
        self.assertEqual(result['x']['observedAt'],now.isoformat())
        self.assertEqual(result['x']['postsObservedAt'],old)

    def test_limited_fallback_cannot_replace_a_known_timeline(self):
        now=dt.datetime(2026,12,1,18,tzinfo=dt.timezone.utc);old=(now-dt.timedelta(hours=1)).isoformat()
        previous={'x':{'posts':[{'id':'recent'}],'postsObservedAt':old,'postsLimited':False}}
        def fetch(network):return ([{'id':'historical'}],'timeline_unavailable_original_links_only') if network=='x' else ([],None)
        result=enrich_snapshot({'x':{'followers':100}},previous,now=now,fetch=fetch)
        self.assertEqual(result['x']['posts'][0]['id'],'recent')
        self.assertEqual(result['x']['postsObservedAt'],old)
