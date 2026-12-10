
# AGENTS.md — FamilyHub

## Objetivo
Manter o FamilyHub funcional, acessível, consistente e fácil de evoluir. Priorize mudanças pequenas, verificáveis e compatíveis com a arquitetura existente. Não faça reformulações amplas sem aprovação.

## Contexto técnico
- React 18 e TypeScript.
- React Query para dados assíncronos e cache.
- Frontend integrado a uma API backend.
- Componentes reutilizáveis para estados assíncronos, erros, formulários e diálogos.
- Estilos distribuídos entre styles.css, application.css, theme.css, premium.css e home-design.css.
- Navegação principal controlada por estado em App.tsx.
- Áreas sensíveis: App.tsx, AppShell.tsx, RecordForm.tsx e useFamilyData.ts.

Confirme sempre a estrutura real antes de agir. O diagnóstico pode estar desatualizado.

## Antes de alterar código
1. Leia os arquivos envolvidos e seus usos.
2. Identifique fluxos, contratos da API, tipos e permissões.
3. Confira o package.json antes de executar comandos.
4. Preserve funcionalidades, regras de negócio e compatibilidade mobile.
5. Não instale dependências sem justificar.
6. Não altere arquivos fora do escopo.
7. Não remova código legado sem verificar suas referências.
8. Não sobrescreva trabalho existente.
9. Para refatorações amplas, apresente um plano antes.
10. Ao concluir, informe arquivos alterados e verificações executadas.

## React e TypeScript
- Evite any e preserve o TypeScript estrito.
- Prefira componentes pequenos e responsabilidades claras.
- Use composição por children em vez de excesso de props booleanas.
- Extraia hooks e funções puras quando reduzirem acoplamento.
- Evite abstrações prematuras.
- Reutilize tipos e regras de serialização existentes.
- Utilize chaves estáveis em listas.
- Preserve acessibilidade por teclado e semântica HTML.

## API e React Query
- Inspecione o cliente HTTP e as query keys existentes.
- Preserve os contratos da API.
- Reutilize o tratamento de erros existente.
- Invalide queries específicas por recurso e família.
- Não adicione polling global sem necessidade funcional.
- Use atualização otimista somente com rollback seguro.
- Não altere autenticação, autorização ou isolamento entre famílias sem análise completa.

## UI, design e CSS
- Preserve a identidade visual aprovada.
- Procure tokens e variáveis existentes antes de criar novos.
- Evite regras CSS duplicadas e sobrescritas globais desnecessárias.
- Padronize cores, tipografia, espaçamento, bordas e estados.
- Priorize legibilidade e contraste.
- Mantenha consistência entre desktop, tablet e mobile.
- Considere safe areas e navegação fixa.
- Evite excesso de sombras e elementos decorativos.
- Não redesenhe vários módulos simultaneamente.

## Acessibilidade e formulários
- Utilize HTML semântico, labels associados e foco visível.
- Utilize id, name, autoComplete, inputMode e aria-describedby quando aplicáveis.
- Associe erros aos campos correspondentes.
- Quando apropriado, direcione o foco ao primeiro campo inválido.
- Diálogos devem gerenciar foco inicial, contenção e restauração do foco.
- Utilize confirmação padronizada para ações destrutivas.
- Inclua link para pular diretamente ao conteúdo principal.
- Não dependa apenas de cores para comunicar estados.
- Respeite prefers-reduced-motion.

## Navegação e URL
- Represente na URL as telas que precisam ser acessadas diretamente.
- Preserve autenticação, seleção de família, convites e permissões.
- Avalie a solução mínima de roteamento antes de adicionar dependências.
- Considere representar filtros e mês do calendário na query string.
- Garanta suporte a refresh e voltar/avançar do navegador.

## Performance
- Inspecione antes de otimizar.
- Considere React.lazy e Suspense para módulos pouco frequentes.
- Evite polling desnecessário.
- Prefira paginação no backend para grandes conjuntos de dados.
- Use virtualização somente quando houver necessidade comprovada.
- Preserve a experiência em dispositivos modestos.

## Testes
- Descubra os scripts existentes de lint, typecheck, testes e build.
- Execute as verificações relevantes após as alterações.
- Não afirme que algo foi testado sem executar.
- Valide loading, erro, vazio e sucesso.
- Valide responsividade e navegação por teclado.
- Em mudanças de navegação, teste URL direta, refresh e histórico.

## Processo de trabalho
1. Diagnosticar o comportamento atual.
2. Apresentar um plano curto.
3. Implementar uma mudança coesa por vez.
4. Executar verificações e revisar o diff.
5. Informar mudanças, limitações e próximo passo.

## Skills
Quando disponíveis e pertinentes:
- $web-design-guidelines: UI, responsividade e acessibilidade.
- $react-best-practices: performance e padrões React.
- $composition-patterns: composição de componentes.

As skills não substituem a leitura do código nem autorizam mudanças fora do escopo.

## Restrições
- Não redesenhe o produto inteiro por iniciativa própria.
- Não altere a identidade visual sem apresentar proposta.
- Não reescreva App.tsx, AppShell.tsx, RecordForm.tsx ou useFamilyData.ts integralmente como primeira abordagem.
- Não altere backend, banco de dados ou autenticação sem solicitação explícita.
