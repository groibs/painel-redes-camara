# Produto — Hub de Conteúdos Digitais da Câmara

## 1. Propósito

Criar um canal institucional próprio de acesso, descoberta e preservação da comunicação produzida para redes sociais da Câmara dos Deputados. O hub não substitui a Agência Câmara, a TV Câmara nem as redes: complementa os canais oficiais e preserva os arquivos em ambiente controlado pela instituição.

## 2. Hipótese de experiência

O cidadão quer consumir publicações da Câmara sem precisar abrir contas em redes sociais, instalar aplicativos ou abandonar a página a cada vídeo ou carrossel. Uma página com hero curto e feed masonry navegável possibilita descoberta informal; cada publicação tem também uma URL permanente com texto e metadados próprios.

Referência de feed: Social Wall da cidade de Minden (Alemanha), no formato waterfall/masonry.

## 3. Arquitetura da informação

- **Página inicial:** cabeçalho compacto; hero editorial com três chamadas; título e filtros; feed masonry integrado; rodapé.
- **Página individual `/conteudos/[slug]/`:** título, data, formato, origem, player/carrossel, legenda integral, transcrição quando aplicável, referências, publicações relacionadas e link permanente.
- **Interface editorial futura:** caixa de entrada de importações, cadastro, aprovação, biblioteca de mídia, destaques, acompanhamento de falhas.

## 4. Regras de interação do feed

| Requisito | Regra |
| --- | --- |
| Hero | Curto o suficiente para deixar os primeiros cards visíveis na primeira dobra em desktops comuns. |
| Masonry | Alturas diferentes, colunas que se adaptam à largura e sem padronização artificial dos formatos. |
| Vídeos | Reproduzíveis no próprio card; iniciar por ação do usuário; legendas quando disponíveis. |
| Carrosséis | Setas, indicador de posição, swipe horizontal e teclado; swipe vertical segue rolando a página. |
| Legenda | Visível no card, expansível quando longa, sem obrigar a abrir uma nova página. |
| Página completa | Link explícito em cada card, sem capturar cliques destinados aos controles. |
| Origem | Perfil, data e identificação clara da rede de origem. |
| Agrupamento | Mesmo conteúdo em plataformas diferentes é um registro único com múltiplas publicações externas associadas. |
| Retorno | Restaurar filtros e posição do feed ao voltar da página completa. |
| Carregamento | Paginação determinística no servidor; carregamento contínuo no cliente. |
| Navegação | Filtro por formato, origem e pesquisa; links permanentes acessíveis. |
| Acessibilidade | Sem dependência de gesto único, controles por teclado, descrição de imagens, legendas e transcrição de vídeos. |

## 5. Hero: proposta inicial de curadoria

Três posições: um destaque principal e duas chamadas secundárias. Prioridade editorial sobre números de plataformas. Futuramente, critérios de tendência ou audiência própria podem sugerir destaques, mas a decisão deve permanecer auditável e editável. Evitar duplicar os três posts nas primeiras posições do mosaico.

## 6. Critérios de aceitação do MVP de interface

- [x] Hero compacto integrado visualmente ao feed.
- [x] Três colunas desktop, duas tablet, uma mobile.
- [x] Cards distintos para vídeo, carrossel, imagem e texto.
- [x] Conteúdo consumível integralmente no feed.
- [x] Página individual navegável com URL própria e conteúdo textual no HTML.
- [x] Filtros por formato, origem e busca demonstrativa.
- [x] Carregamento progressivo de conteúdos locais.
- [x] Exemplos de redes Instagram, TikTok, Kwai, LinkedIn, Facebook e X.
- [ ] Teste visual e de usabilidade com equipe editorial e público externo.
- [ ] Publicação via CMS e processamento de mídia.
- [ ] Validação técnica de integrações via API por plataforma.
- [ ] Testes formais WCAG, desempenho, SEO e segurança.

## 7. Indicadores após lançamento

- Cobertura: % de conteúdos oficiais reproduzidos/preservados no hub.
- Tempo entre publicação externa e disponibilidade no hub.
- Percentual de páginas indexadas e erros de rastreamento.
- Entradas orgânicas e consumo de conteúdo no próprio domínio.
- Taxa de falhas de importação, mídias indisponíveis e duplicações.
- Métricas de qualidade editorial e acessibilidade.

## 8. Delimitação

Não incluir comentários públicos, logins de cidadãos, feed personalizado por perfil ou métrica composta universal de engajamento na primeira versão. Evitar prometer acesso irrestrito a downloads de redes, pois APIs variam por conta e plataforma.
