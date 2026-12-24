# Eskgo — acompanhamento

## Próximos itens do produto

- [ ] Gastos diários — validar meses, quinzenas, tetos e recarga no navegador.
- [ ] Visão geral — corrigir saldo, totais e gráfico diário comparado ao mês anterior.
- [ ] Metas — persistir objetivos e contribuições e carregar histórico.
- [ ] Cartões — persistir alterações e calcular faturas e limites.
- [ ] Segurança e acesso — recuperação de senha e isolamento entre contas.
- [ ] Experiência visual — responsividade, contraste, teclado e navegação.
- [ ] Assistente e faturas — revisar pendências conforme escopo aprovado.

## Concluído anteriormente

- [x] Gastos manuais com inclusão, edição, exclusão e histórico validados no Chrome e Supabase.

## Ajuste de escopo — Gastos diários

- [x] Referência visual Figma W5, node 2027:2.
- [x] Seletor Mês/Ano, botão Adicionar gasto e lista única de lançamentos.
- [x] Visão consolidada com somas mensais por categoria e barras proporcionais ao maior gasto do mês.
- [x] Modal mantém o fluxo de abertura e edição, com criação de categoria vinculada ao usuário.
- [ ] Validar no navegador com conta Supabase, recarga e troca de mês.

## Contas fixas — entrega concluída

**Etapa atual: acompanhamento pós-deploy.** O usuário validou a versão publicada. A feature está em produção.

- [x] Wireframes desktop e mobile definidos e aprovados no Figma. **Etapa: Design**
- [x] Tabelas anuais com coluna Contas fixa e rolagem horizontal; indicadores com rolagem horizontal no celular. **Etapa: Implementação**
- [x] Interface conectada à leitura e gravação mensal no Supabase, com RLS por usuário. O planejamento antigo não foi importado. **Etapa: Banco e segurança**
- [x] Cadastro, edição e exclusão de contas e rendimentos. **Etapa: Implementação**
- [x] Pagamento cria lançamento em Gastos diários; desfazer remove o lançamento vinculado. **Etapa: Integração**
- [x] Erros de gravação exibidos com destaque. **Etapa: Tratamento de erros**
- [x] Pagamento, desfazer e persistência revisados pelo usuário. **Etapa: Validação**
- [x] Preview validado antes da publicação. **Etapa: Preview Vercel**
- [x] PR #1 integrado à branch main. Commit de produção: `2f3781e7b1ffe0c7d9efb116f3427b6eb4ac277b`. **Etapa: Controle de versão**
- [x] Deploy de produção concluído e endereço público respondendo normalmente. **Etapa: Produção**
- [ ] Acompanhar uso diário e registrar correções ou melhorias necessárias. **Etapa: Pós-deploy**

## Histórico de atualizações

### 2026-12-24 — Contas fixas publicadas

- Corrigido o tratamento de datas no fluxo de pagamento.
- Confirmado pelo usuário o funcionamento de marcar como pago, desfazer pagamento e mensagem de erro destacada.
- Validada a prévia antes da publicação.
- PR [#1](https://github.com/nicojordison/eskgo/pull/1) integrado à branch `main`.
- Deploy de produção Vercel concluído a partir do commit `2f3781e7b1ffe0c7d9efb116f3427b6eb4ac277b`; aplicação respondeu com HTTP 200.
- Link de produção: https://eskgo-ten.vercel.app/

Fluxo: Figma → implementação local → Supabase → Git → preview Vercel → validação → produção → acompanhamento.
