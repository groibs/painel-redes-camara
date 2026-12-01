# Arquitetura técnica alvo

## Implementação do protótipo

O pacote atual é uma demonstração estática sem backend e sem APIs externas. Conteúdos são mantidos em `data/content.json`; há 16 páginas HTML individuais geradas previamente, sem dependência de Javascript para exibir texto e metadados. O feed é montado pelo cliente com JS e amostra paginada em lotes de oito.

## Arquitetura de produção sugerida

```text
     Redes oficiais         Editor / CMS
   (APIs autorizadas)             |
           |                      |
   Conectores / Fila ---------- Gateway/API
           |                      |
   Importação e revisão ---- PostgreSQL ---- Indexador de busca
           |                      |
   Originais e derivados (S3/objeto)
           |                      |
      Processamento de vídeo ---- CDN
                                  |
                  Web SSR / SEO (Next.js ou equivalente)
                                  |
                 Hero + feed masonry + páginas individuais
```

- **Interface renderizada no servidor:** Next.js ou framework SSR equivalente, com rotas específicas de publicação e feed indexável.
- **Banco transacional:** PostgreSQL, com entidades separadas para conteúdo, mídia, ocorrências externas e curadoria.
- **CMS:** Directus ou outro sistema compatível com controle de papéis, revisão e trilha de auditoria.
- **Armazenamento:** serviço institucional ou contratado de objetos, com backups, retenção, checksum e CDNs.
- **Vídeo:** gerar HLS e MP4 compatível; thumbnail, legenda e transcrição.
- **Conectores:** ingestão por APIs oficiais conforme permissões e cotas; fila, retentativas, registro de erros.
- **SEO:** páginas com HTML no servidor, `canonical` em domínio real, `sitemap`/vídeo sitemap, JSON-LD, links paginados e metadados por idioma.
- **Segurança:** gestão de segredos, RBAC, logs, backups, proteção contra acesso indevido e revisão conforme políticas institucionais.

## URLs propostas

- `/` — página inicial com feed.
- `/conteudos/[slug]/` — página pública permanente.
- `/temas/[slug]/` — agregação temática futura, com paginação rastreável.
- `/api/publicacoes?cursor=...` — paginação estável (não somente infinite scroll client-side).
- `/admin/` — CMS separado e autenticado.

## SEO e ambiente de demonstração

O protótipo está **deliberadamente bloqueado para indexação** por `robots.txt` e pela meta-tag `noindex`, para evitar confusão com o conteúdo institucional verdadeiro. O sitemap usa o domínio reservado `hub-camara.example.org`. Em produção, configurar domínio institucional real, remover os bloqueios e verificar com os mecanismos de busca. Os links permanentes reais devem ser gerados no servidor, e as páginas devem ser rastreáveis mesmo sem os scripts do feed.

## Riscos a validar com tecnologia e jurídico

1. Disponibilidade real de leitura/publicação em cada API (especialmente Kwai) e política de rate limits.
2. Direitos de imagem, trilhas e conteúdos licenciados pelas plataformas.
3. Infra de mídia, custos de tráfego, picos e acessibilidade de player.
4. Integridade e necessidade de guarda documental do arquivo público.
5. Definições de segurança, LGPD, cookies, estatísticas e governança de uso.
6. Semântica editorial: um conteúdo que aparece em três redes não pode virar três páginas concorrentes no Google.

## Etapas de entrega

1. Validar comportamento visual e interativo deste protótipo.
2. Construir CMS e ambiente de homologação com armazenamento próprio.
3. Implementar fluxo manual completo e importação de uma rede autorizada.
4. Ativar as demais integrações e a deduplicação.
5. Testar SEO, WCAG, segurança, observabilidade e operação antes do lançamento público.
