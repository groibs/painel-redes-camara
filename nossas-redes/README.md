# Nossas Redes

Protótipo público da Câmara, recuperado do arquivo `nossas-redes-prototipo-v03.zip` em 01/12/2026. A fonte anterior na Vercel não tinha repositório vinculado; seu build dependia de downloads externos. Esta cópia mantém a navegação, identidade, arquivos locais e páginas da versão recuperada, e adiciona as publicações coletadas pelo painel.

## Fonte de publicações

O navegador consulta o mesmo JSON já produzido pelo painel:

`https://raw.githubusercontent.com/groibs/painel-redes-camara/social-data/social/snapshot.json`

O workflow existente `.github/workflows/coleta-redes.yml` continua responsável pela coleta. Não há novo scraper, token, banco, serviço de cron ou alteração no funcionamento do painel. O hub consulta o JSON ao abrir, ao voltar para uma aba visível e a cada cinco minutos enquanto estiver visível; isso não altera o intervalo nem garante sucesso da coleta das plataformas.

As publicações recentes do Instagram entram antes da seleção anterior. O canal oficial da Câmara no Telegram é alternativa quando o snapshot não disponibiliza posts do Instagram e sempre aparece identificado como Telegram. A data exibida vem de `observedAt`, não do horário em que o site abriu. Observações com mais de sete dias são recusadas. O último snapshot válido fica no navegador como contingência; uma resposta vazia válida remove os posts anteriores coletados. Cards fictícios do protótipo não entram no feed.

O coletor fornece a capa de cada publicação e a legenda; não fornece o arquivo de vídeo nem todas as telas dos carrosséis. Vídeos carregam o player oficial após clique; carrosséis têm link para o original. URLs de imagens podem expirar ou ser bloqueadas pela plataforma. Nenhuma capa ilustrativa é apresentada como imagem original. As capas da seleção antiga permanecem identificadas como ilustrativas.

## Build e testes

Na raiz do repositório, com Node 24:

```sh
node --test nossas-redes/tests/feed.test.mjs
node --check nossas-redes/js/app.js
node nossas-redes/scripts/build.mjs
```

O build não instala dependências e publica em `nossas-redes/dist`. Ele busca o snapshot atual e usa `data/snapshot.json` quando a consulta falha, sujeito à mesma validação de idade. Gera páginas HTML com legenda e metadados para as publicações atuais. Posts novos continuam navegáveis em `publicacao/?id=...` sem reconstruir o site. Os links individuais antigos são preservados. A versão experimental continua com `noindex`.

## Render

- Tipo: Static Site; nenhum servidor ou banco novo.
- Repositório: `groibs/painel-redes-camara`.
- Branch de publicação: `feature/nossas-redes-shared-feed`.
- Build: `node nossas-redes/scripts/build.mjs`.
- Publish path: `nossas-redes/dist`.
- Variáveis não secretas: `NODE_VERSION=24`, `SKIP_INSTALL_DEPS=true`.
- Deploy manual. Os posts mudam pelo JSON compartilhado sem precisar de novo deploy.

O site estático não usa as horas das instâncias Free do Revline e do painel. Usa as franquias de tráfego e build do workspace. Não há alteração de plano, domínio personalizado ou contratação paga nesta recuperação.
