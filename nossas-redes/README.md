# Nossas Redes — publicações originais

Publicado como Static Site no Render: https://nossas-redes.onrender.com/ . A recuperação começou a partir do arquivo v03; as prévias ilustrativas dessa versão foram completamente retiradas da saída publicada. Nenhum card ou slide simulado entra no feed. Os endereços antigos redirecionam para a seleção original.

## Coleta compartilhada

O site lê o mesmo arquivo público usado pelo painel:

`https://raw.githubusercontent.com/groibs/painel-redes-camara/social-data/social/snapshot.json`

O workflow existente `.github/workflows/coleta-redes.yml` executa `scripts/sync_social.py`. Esse script mantém a coleta e o histórico de seguidores e chama `scripts/hub_posts.py` para acrescentar publicações originais de TikTok, LinkedIn e X ao mesmo snapshot. Não é necessário outro servidor, banco, token ou alteração no workflow. A chamada adicional não altera números nem datas de observação dos seguidores.

- Instagram: mesmos posts originais obtidos pelo coletor público existente; uma coleta pontual renovou os seis posts em 01/12/2026.
- TikTok: recurso oficial Creator Profile Embed, com dez vídeos da conta `camaradosdeputados`, sem os vídeos antigos fixados na primeira posição. Como o embed omite datas, elas aparecem como disponíveis na rede original; o sistema não inventa datas.
- LinkedIn: JSON-LD público da organização `camaradosdeputados`, com texto e data da publicação; imagens, carrosséis e vídeos públicos são associados pelo identificador da atividade.
- X: linha do tempo pública da conta `camaradeputados`. A primeira execução automática em produção coletou 12 posts recentes sem erros. Quando essa consulta falha, o sistema preserva a última linha do tempo válida e pode recorrer a links históricos verificados, sempre com data real e aviso de seleção limitada.

Cada rede mantém `postsObservedAt`, separado da observação de seguidores. Falhas preservam os posts anteriores por até sete dias com a data original; fontes antigas não recebem horário novo. O navegador também mantém contingência local e sempre prefere a observação de posts mais recente, mesmo se a consulta de seguidores tiver ocorrido depois. O feed é consultado ao abrir, ao voltar à aba e a cada cinco minutos com a aba visível, sujeito ao sucesso da coleta agendada.

Somente Instagram, TikTok, X e LinkedIn participam do produto. Telegram e os exemplos antigos não entram no Nossas Redes. A alternativa Telegram do painel permanece independente.

## Validação em produção

Em 01/12/2026, a execução automática `46706437191` concluiu com sucesso após o merge da PR #14. O snapshot compartilhado passou a conter 38 publicações originais: seis do Instagram, dez do TikTok, doze do X e dez do LinkedIn, com `postErrors` vazio. O filtro por rede e as capas foram conferidos no navegador; um vídeo original do LinkedIn foi reproduzido com o player nativo. O build não publica imagens ilustrativas, e os antigos endereços de prévias redirecionam para o feed. Todos os 55 testes locais passaram, assim como o workflow de validação do painel em produção.

## Mídia

No feed, a capa, o título e o texto abrem a página completa da publicação; as setas dos carrosséis e o botão de expandir texto continuam independentes. As capas de vídeo levam ao player da página completa. Os filtros de redes usam apenas ícones, com nomes acessíveis e indicação de seleção; os formatos ficam compactos à direita. Os horários e quantidades de coleta aparecem discretamente no rodapé.

São usadas apenas capas e arquivos efetivamente publicados pelas contas oficiais. Carrosséis só mostram setas quando há mais de uma imagem original disponível; quando há apenas a capa, o usuário consulta o restante na rede. Vídeos de Instagram/TikTok abrem o player oficial após clique. Vídeos públicos do LinkedIn usam o arquivo original com controles nativos, sem autoplay. Imagens/players podem expirar ou ser bloqueados pela plataforma; há link de origem e não se gera arte substituta.

## Verificação e build

Na raiz, com Node 24 e as dependências Python existentes:

```sh
node --test nossas-redes/tests/feed.test.mjs
python -m unittest discover -s tests -p 'test_*.py' -v
node nossas-redes/scripts/build.mjs
```

O build publica em `nossas-redes/dist`, sem instalar dependências Node. Gera páginas HTML para os posts presentes e uma rota `publicacao/?id=...` para os que chegam depois, sem novo deploy. Não publica os SVGs ilustrativos, vídeos de demonstração, páginas falsas, SQL ou scripts do protótipo. A versão experimental mantém `noindex`.

## Hospedagem

- Repositório: `groibs/painel-redes-camara`.
- Branch do Static Site: `feature/nossas-redes-shared-feed`, mantida após o merge para o coletor ser executado em `main`.
- Serviço: `srv-dc7frvs0916s73fifss0`.
- Build: `node nossas-redes/scripts/build.mjs`.
- Publish path: `nossas-redes/dist`.
- Variáveis não secretas: `NODE_VERSION=24`, `SKIP_INSTALL_DEPS=true`.
- Deploy manual; as coletas mudam pelo snapshot sem novo build.

O site não usa as horas de instâncias Free. Continua sujeito às franquias de tráfego/build. Não houve contratação paga, domínio novo nem transferência de credenciais.
