# Fontes verificadas e limitações — Nossas Redes v0.2

## Identidade
- **Nome do produto:** Nossas Redes.
- **Foto de perfil:** arquivo enviado pelo usuário, salvo em `media/foto-perfil-camara.png`.
- **Ícones:** arquivos SVG locais (Instagram, TikTok, Facebook, X, Kuaishou/Kwai e LinkedIn) a partir de vetores do projeto Simple Icons e SuperTinyIcons, sob suas respectivas licenças.

## Referências de posts reais (URL e tema)
- Eleitos DF: https://www.instagram.com/p/DeF2d2elOKH/
- Eleitos BA: https://www.instagram.com/p/DeGXNB3nDN4/
- Eleitos CE: https://www.instagram.com/p/DeGRPbvDfPs/
- Eleitos PA: https://www.instagram.com/p/DeGUnUhDZSY/
- Eleitos RN: https://www.instagram.com/p/DeGOjmdjUSI/
- Eleitos PI: https://www.instagram.com/p/DeGPeSFDV66/
- Eleitos PB: https://www.instagram.com/p/DeGR7ezjYHI/
- Fonte oficial dos links acima: https://t.me/s/CamaradosDeputados?before=15924 (postagens de 4 e 5 out 2026)
- Rap sobre voto: https://www.instagram.com/p/DdrJlk5hX75/ — legenda consultável em https://imginn.com/p/DdrJlk5hX75/
- Bailarina TikTok: https://www.tiktok.com/@camaradosdeputados/video/7187457640425884934
- Bailarina Instagram: https://www.instagram.com/reel/CnSNcv5p-cI/
- Origami TikTok: https://www.tiktok.com/@camaradosdeputados/video/7190839784397393157
- Origami Instagram: https://www.instagram.com/reel/Cn2RHmpjnHI/
- Bailarina e Origami comprovados em pesquisa da Câmara: https://www2.camara.leg.br/a-camara/programas-institucionais/cursos/pos-graduacao/eventos/jornadas-de-pesquisa-e-extensao/final_AnaisdaXIIIJornadadePesquisaeExtensodaCmaradosDeputadosParlamentoeInovao.pdf
- X (lei da sucessão rural): https://x.com/camaradeputados/status/1948810868122415120

**Datas:** os posts de deputados eleitos estão identificados pelo mês (outubro de 2026); não foi possível confirmar o dia exato de cada publicação.

## Limitação crítica
**As mídias originais (arquivos, thumbnails e sequências dos carrosséis) não foram obtidas.** As capas e slides são imagens editoriais produzidas exclusivamente para o protótipo e estão identificadas como ilustrativas em cada capa e página. A estrutura de carrossel em algumas publicações eleitorais é demonstração de UX; não afirmamos que os originais eram carrosséis.

O modo de vídeo usa **iframe opcional** nas publicações com URL verificável de incorporação. Isso reproduz o original quando a rede permite, mas *ainda depende da plataforma*. O objetivo de autonomia exige ingestão do arquivo original no repositório autorizado da Câmara.

LinkedIn, Facebook, Kwai e segundo post do X estão presentes como **simulações claramente identificadas**. Falta importar post real dessas redes.

O painel `https://painel-redes-camara-six.vercel.app/noturno` é o ponto de integração futura. Conforme o README público do projeto `groibs/painel-redes-camara`, o painel aceita snapshots de `accounts` e `posts` de um coletor autorizado, mas a configuração/entrega de dados não pôde ser consultada daqui. Não foram inventados IDs nem métricas.

## SEO
O pacote não deve ser indexado nesta fase (`noindex,nofollow` e `robots.txt` bloqueados). Em produção será necessário domínio autorizado, dados oficiais, URLs canônicas, conteúdo de cada post e sitemap definitivo.

## Atualização v0.3
- A plataforma YouTube foi excluída desta proposta e dos filtros.
- Postagens reais do Instagram podem ser exibidas usando incorporação oficial dentro do próprio card mediante clique, mas dependem da disponibilidade do Instagram e não constituem cópias locais.
- O acesso direto automatizado às páginas de Instagram, TikTok e ao painel foi bloqueado neste ambiente em 12/11/2026. Não houve download de arquivos originais a partir dessas plataformas.
