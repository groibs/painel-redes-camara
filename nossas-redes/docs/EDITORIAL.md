# Fluxo editorial proposto

## 1. Objetivo

Permitir que a equipe mantenha o fluxo atual de redes sociais no início e use o hub como repositório próprio, com caminho para futura publicação centralizada.

## 2. Estados de publicação

`Rascunho → Em revisão → Aprovado → Publicado → Arquivado`.

O sistema pode criar entradas importadas em `Em revisão` ou `Publicado` dependendo da confiabilidade da origem e da política institucional. Importação não é aprovação automática irrestrita; cada canal tem regras, e alterações posteriores exigem trilha de auditoria.

## 3. Entrada dos conteúdos

1. **Post na rede:** consulta pelas APIs oficiais autorizadas, segundo as condições de cada plataforma. Captura ID externo, legenda, data, mídia disponível e conta.
2. **Upload original:** editor cadastra ou vincula o arquivo-mestre ao conteúdo importado. Necessário quando não for possível recuperar a mídia ou quando houver restrições de direitos de uso.
3. **Cadastro manual:** editor publica diretamente no CMS, com mídia, título, texto, fonte e acessibilidade.

## 4. Deduplicação

- Chave forte: `(plataforma, ID da publicação externa)`.
- Associação multicanal: URL, hash da mídia, legenda normalizada e proximidade de datas geram sugestões de vínculo; **não mesclar automaticamente** quando houver ambiguidade.
- Entidade editorial única (`content`) ligada a várias ocorrências (`external_publications`).
- Legendas diferentes por rede ficam preservadas no vínculo de origem; página do hub utiliza legenda editorial aprovada.

## 5. Campos mínimos

Título explicativo, slug permanente, tipo de conteúdo, data da publicação, texto original/editado, assunto, palavras-chave, perfil de origem, arquivos sob domínio institucional, alt text para imagens informativas, legendas/transcrições para vídeo, direitos de uso, estado e responsável por aprovação.

## 6. Regras de atualização

- Corrigir um conteúdo cria registro de mudança e preserva o mesmo URL sempre que possível.
- Retirada/despublicação deve considerar transparência, guarda documental, direitos e políticas institucionais; não apagar automaticamente o original do acervo.
- Conteúdo externo removido não derruba a página local se a instituição tiver legitimidade para preservar e publicar os arquivos.
- Conteúdos com trilhas licenciadas somente para uso dentro da plataforma exigem versão autorizada para o hub.
- Postagens sobre tramitações podem exigir sinalização temporal e link para o estado atualizado na API de Dados Abertos.

## 7. Operação e responsabilidades

- **Equipe de redes:** publicação, classificação editorial, destaques e correções.
- **Revisão editorial/institucional:** checagem de informação, direitos e acessibilidade quando aplicável.
- **Tecnologia:** armazenamento, conectores, autenticação, logging, backups, segurança, acessibilidade técnica.
- **Administração do produto:** regras de publicação, medição, priorização de roadmap e resposta a incidentes.

## 8. Importação histórica

Migrar primeiro uma amostra representativa por rede, formato e tema. Depois processar períodos por lotes, com indicadores de conteúdo importado, mídia recuperada, conteúdo duplicado, erro e situação de direitos.
