#!/usr/bin/env python3
"""Tentativa não autenticada de obter prévias originais de posts públicos.

Usa apenas metadados OpenGraph / oEmbed de páginas acessíveis sem login.
Não burla autenticação, CAPTCHAs, APIs privadas ou bloqueios. Não garante a
extração de vídeos nem de todos os slides dos carrosséis.

Uso:
  python -m pip install requests pillow
  python scripts/coletar_publicacoes.py
  python scripts/coletar_publicacoes.py --aplicar

--aplicar atualiza JS, JSON e páginas individuais apenas quando uma mídia
foi obtida e validada com sucesso.
"""
import argparse, json, re, html, sys, ipaddress, socket, time
from pathlib import Path
from urllib.parse import urljoin, urlparse, quote
import requests
from PIL import Image
from io import BytesIO

ROOT=Path(__file__).resolve().parents[1]
DATA=ROOT/'data/content.json'
HEADERS={'User-Agent':'Mozilla/5.0 (compatible; NossasRedesPreview/0.3; +https://www.camara.leg.br/)', 'Accept':'text/html,application/json,image/avif,image/webp,image/*;q=0.8,*/*;q=0.5'}
SESSION=requests.Session();SESSION.headers.update(HEADERS)
MEDIA_DIR=ROOT/'media/originais';MEDIA_DIR.mkdir(parents=True,exist_ok=True)
MANIFEST=ROOT/'data/importacao_publica_resultados.json'

def read_tags(s):
    """Lê pares meta og/twitter sem depender da ordem dos atributos."""
    result={}
    for m in re.finditer(r'<meta\b[^>]*>',s,re.I|re.S):
        tag=m.group(0)
        attrs={k.lower():html.unescape(v) for k,v in re.findall(r'([\w:-]+)\s*=\s*[\"\']([^\"\']*)[\"\']',tag)}
        key=attrs.get('property') or attrs.get('name')
        if key in ('og:image','og:image:secure_url','twitter:image','og:video','og:video:secure_url') and attrs.get('content'):
            result.setdefault(key,attrs['content'])
    return result

def safe_public_url(url):
    p=urlparse(url)
    if p.scheme!='https' or not p.hostname or p.username or p.password or p.port: return False
    host=p.hostname.lower()
    if host in ('localhost',) or host.endswith(('.local','.internal')):return False
    # HTTP clients follow redirects only to public hosts verified after resolving.
    try:
        for res in socket.getaddrinfo(host,443,type=socket.SOCK_STREAM):
            if not ipaddress.ip_address(res[4][0]).is_global:return False
    except OSError:return False
    return True

def fetch_public(url,mb=18):
    if not safe_public_url(url):raise ValueError('Endereço não acessível/seguro para importação')
    r=SESSION.get(url,timeout=12,stream=True,allow_redirects=False)
    if r.status_code in (301,302,303,307,308):
        new=urljoin(url,r.headers.get('Location',''))
        r.close()
        return fetch_public(new,mb)
    r.raise_for_status()
    total=0;chunks=[]
    for ch in r.iter_content(chunk_size=131072):
        total+=len(ch)
        if total>mb*1024*1024:raise ValueError('Arquivo excede o limite configurado')
        chunks.append(ch)
    return b''.join(chunks),r.headers.get('Content-Type','').lower(),r.url

def get_image(blob,ctype):
    if not ctype.startswith('image/') and not blob[:12].startswith((b'\xff\xd8',b'\x89PNG',b'RIFF')):raise ValueError('Retorno não é imagem')
    im=Image.open(BytesIO(blob))
    im.verify()
    im=Image.open(BytesIO(blob))
    if im.width<300 or im.height<300:raise ValueError('Imagem inferior a 300px')
    return im

def collect(post):
    url=post.get('original')
    if not url or not post.get('verified'):return None,'Sem link público verificado'
    src=post.get('source')
    try:
        if src=='tiktok':
            endpoint='https://www.tiktok.com/oembed?url='+quote(url,safe='')
            raw,ctype,_=fetch_public(endpoint,mb=3)
            data=json.loads(raw)
            thumbnail=data.get('thumbnail_url')
            if not thumbnail:return None,'oEmbed sem miniatura'
            image,ctype,_=fetch_public(thumbnail)
        elif src in ('instagram','x','facebook','linkedin','kwai'):
            raw,ctype,_=fetch_public(url,mb=3)
            tags=read_tags(raw.decode('utf-8','replace'))
            thumbnail=tags.get('og:image:secure_url') or tags.get('og:image') or tags.get('twitter:image')
            if not thumbnail:return None,'Página sem miniatura pública (login/bloqueio ou metadados ausentes)'
            image,ctype,_=fetch_public(thumbnail)
        else:return None,'Fonte não suportada'
        im=get_image(image,ctype)
        file=f'{post["slug"]}-original.webp'
        out=MEDIA_DIR/file
        im=im.convert('RGB');im.save(out,format='WEBP',quality=91,method=5)
        return 'originais/'+file,None
    except Exception as exc:return None,str(exc)[:220]

def apply_preview(posts,post,media):
    previous=list(post.get('media',[]))
    old_poster=post.get('poster')
    # Miniatura original, não necessariamente toda a sequência de um carrossel.
    if post['type']=='video':post['poster']=media
    else:post['media']=[media]+previous[1:]
    post['originalPreview']=True
    post['sourceNote']=(post.get('sourceNote') or '')+' Prévia de mídia recuperada de metadados públicos; carrossel completo não validado.'
    # Atualizar somente primeira imagem da página individual correspondente.
    page=ROOT/'conteudos'/post['slug']/'index.html'
    if page.exists():
        body=page.read_text()
        old=old_poster if post['type']=='video' else (previous[0] if previous else None)
        if old:
            body=body.replace('../../media/'+old,'../../media/'+media,1)
        page.write_text(body)
    homepage=ROOT/'index.html'
    if homepage.exists() and previous:
        body=homepage.read_text().replace('media/'+previous[0],'media/'+media)
        homepage.write_text(body)

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--aplicar',action='store_true',help='Troca imagens do protótipo somente quando recuperadas e validadas');args=parser.parse_args()
    posts=json.loads(DATA.read_text())
    report=[]
    for idx,p in enumerate(posts,1):
        if not p.get('verified'):continue
        print(f'[{idx:02d}] {p["source"]}: {p["slug"]}...',flush=True)
        asset,error=collect(p)
        report.append({'slug':p['slug'],'origem':p.get('original'),'status':'obtido' if asset else 'indisponivel','arquivo':asset,'motivo':error})
        if asset and args.aplicar:apply_preview(posts,p,asset)
        time.sleep(.6)
    MANIFEST.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
    if args.aplicar:
        DATA.write_text(json.dumps(posts,ensure_ascii=False,indent=2)+'\n')
        (ROOT/'js/content.js').write_text('window.HUB_POSTS = '+json.dumps(posts,ensure_ascii=False,separators=(',',':'))+';\n')
    ok=sum(v['status']=='obtido' for v in report)
    print(f'Concluído: {ok}/{len(report)} miniaturas públicas obtidas. Registro: {MANIFEST}')
    print('Atenção: extração de imagens de capa não equivale à cópia de carrosséis e vídeos completos.')
if __name__=='__main__':main()
