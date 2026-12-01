# Nossas Redes — publicações originais

Publicado como Static Site no Render: https://nossas-redes.onrender.com/ . A recuperação começou a partir do arquivo v03; as prévias ilustrativas dessa versão foram completamente retiradas da saída publicada. Nenhum card ou slide simulado entra no feed. Os endereços antigos redirecionam para a seleção original.

## Coleta compartilhada

O topo apresenta a frase “A Casa do Povo também no digital, aberta e acessível a todos” e os nove perfis oficiais: Instagram, Facebook, TikTok, Kwai, X, Threads, Bluesky, LinkedIn e Pinterest. Os endereços foram conferidos no diretório oficial https://linktr.ee/camaradosdeputados, também indicado pelo portal institucional. A presença de um perfil nessa navegação não depende de haver posts dele no grid.

O site lê o mesmo arquivo público usado pelo painel:

`https://raw.githubusercontent.com/groibs/painel-redes-camara/social-data/social/snapshot.json`

O workflow existente `.github/workflows/coleta-redes.yml` executa `scripts/sync_social.py`. Esse script mantém a coleta e o histórico de seguidores e chama `scripts/hub_posts.py` para acrescentar publicações originais de TikTok, LinkedIn, X e Kwai ao mesmo snapshot. Não é necessário outro servidor, banco ou token. Os caminhos de ativação do workflow incluem o coletor compartilhado e seus testes. A chamada adicional não altera números nem datas de observação dos seguidores.

- Instagram: mesmos posts originais obtidos pelo coletor público existente; uma coleta pontual renovou os seis posts em 01/12/2026.
- TikTok: recurso oficial Creator Profile Embed, com dez vídeos da conta `camaradosdeputados`, sem os vídeos antigos fixados na primeira posição. Como o embed omite datas, elas aparecem como disponíveis na rede original; o sistema não inventa datas.
- LinkedIn: JSON-LD público da organização `camaradosdeputados`, com texto e data da publicação; imagens, carrosséis e vídeos públicos são associados pelo identificador da atividade.
- X: linha do tempo pública da conta `camaradeputados`. A primeira execução automática em produção coletou 12 posts recentes sem erros. Quando essa consulta falha, o sistema preserva a última linha do tempo válida e pode recorrer a links históricos verificados, sempre com data real e aviso de seleção limitada.
- Kwai: JSON-LD público do perfil `camaradosdeputados`, com validação do autor, texto, data de upload, capa e vídeo originais. Na verificação inicial, seis vídeos estavam disponíveis; cinco tinham a mesma legenda relevante de vídeos já coletados do TikTok.

Cada rede mantém `postsObservedAt`, separado da observação de seguidores. Falhas preservam os posts anteriores por até sete dias com a data original; fontes antigas não recebem horário novo. O navegador também mantém contingência local e sempre prefere a observação de posts mais recente, mesmo se a consulta de seguidores tiver ocorrido depois. O feed é consultado ao abrir, ao voltar à aba e a cada cinco minutos com a aba visível, sujeito ao sucesso da coleta agendada.

O grid recebe os originais de Instagram, TikTok, X, LinkedIn e Kwai. Facebook, Threads, Bluesky e Pinterest têm links de perfil no topo, sem se atribuir a essas redes publicações não confirmadas. Telegram e os exemplos antigos não entram no Nossas Redes. A alternativa Telegram do painel permanece independente.

Publicações de redes diferentes são reunidas quando têm a mesma legenda relevante (pelo menos 100 caracteres após retirar URLs, hashtags e diferenças de pontuação), mesmo formato e datas compatíveis quando conhecidas. Assuntos semelhantes, legendas curtas e posts distintos da mesma rede não são unidos automaticamente. O card conserva as mídias e a data do original que o representa, mostra as logos juntas e oferece os links das publicações de cada rede. Cada endereço anterior continua abrindo a publicação por um alias; o filtro também reconhece as redes secundárias. Contagens de coleta no rodapé continuam sendo por fonte, antes do agrupamento.

Os novos ícones de Threads, Bluesky e Pinterest são SVGs do projeto Simple Icons (CC0), preservados localmente em `media/brands`.

## Validação em produção

Em 01/12/2026, a execução automática `46706437191` concluiu com sucesso após o merge da PR #14. O snapshot compartilhado passou a conter 38 publicações originais: seis do Instagram, dez do TikTok, doze do X e dez do LinkedIn, com `postErrors` vazio. O filtro por rede e as capas foram conferidos no navegador; um vídeo original do LinkedIn foi reproduzido com o player nativo. O build não publica imagens ilustrativas, e os antigos endereços de prévias redirecionam para o feed. Todos os 55 testes locais passaram, assim como o workflow de validação do painel em produção.

## Mídia

A navegação inclui “Sobre nós” em `sobre-nos/`, com apresentação institucional, explicação do uso de cada uma das nove redes e expediente. Por instrução expressa do usuário em 01/12/2026, os quatro integrantes do expediente são inteiramente fictícios: nomes, retratos gerados, funções e vínculos. A página e cada card identificam a demonstração. Os dados estão em `data/team.json`; os retratos e seus prompts estão documentados em `docs/RETRATOS-DEMONSTRACAO.md`. Eles não representam funcionários reais.

Os nove filtros são exibidos, inclusive nas redes sem publicações coletadas: a seleção vazia oferece o link do perfil oficial. Os destaques preservam a composição solicitada: um card grande à esquerda e dois menores à direita, com títulos brancos sobrepostos e ícones das redes. Uma cópia desfocada da mídia original preenche o fundo; a imagem principal é mantida inteira com `object-fit: contain`, alinhada à direita, evitando ampliar rostos e cortar as artes. O mesmo componente renderiza o HTML inicial e as atualizações do feed. A frase de abertura mantém as duas expressões em unidades de leitura, com balanceamento de linhas.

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
