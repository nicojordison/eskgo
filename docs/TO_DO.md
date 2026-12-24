# Eskgo — acompanhamento

- [ ] Gastos diários — código implementado, validar no navegador meses, quinzenas, tetos e recarga.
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

## Contas fixas — validação local
- [x] Tabelas anuais com coluna Contas fixa e rolagem horizontal.
- [x] Indicadores com rolagem horizontal no celular, seletor de mês e cadastro.
- [x] Pagamento cria lançamento em Gastos diários.
- [ ] Validar no navegador pagamentos, edição e troca de ano.
- [ ] Migrar planejamento e estados de pagamento do armazenamento local para Supabase antes da produção.

## QA v3 — Contas fixas
- [x] Seletores de ano e mês em linha no mobile.
- [x] FAB mobile com ações Adicionar conta e Adicionar rendimento.
- [x] Bottom sheet mobile para formulários e confirmação de pagamento.
- [x] Cards de resumo compactos.
- [x] Linhas de saldo diferenciadas dos totais.
- [x] Pagamentos exibem data e podem ser desfeitos, removendo o gasto vinculado.
- [x] Contas e rendimentos podem ser cadastrados em um mês ou recorrentes no ano.
- [ ] Validar visualmente desktop e mobile e persistência no navegador.

## Contas fixas — checklist Design + Engenharia

**Etapa atual: validação local antes do preview.** Pagamento e desfazer foram confirmados. O cadastro, edição, exclusão e recarga ainda precisam ser conferidos.

- [x] Wireframes desktop e mobile definidos e aprovados no Figma. **Etapa: Design**
- [x] Tabela mensal criada no Supabase com RLS e isolamento por usuário. O planejamento anterior não foi importado. **Etapa: Banco e segurança**
- [x] Interface conectada à leitura e gravação mensal no Supabase. **Etapa: Implementação local**
- [x] Pagamento cria lançamento em Gastos diários e desfazer remove o vínculo. Validado pelo usuário. **Etapa: Integração de pagamentos**
- [x] Migração de Contas fixas registrada no repositório. **Etapa: Controle de versão**
- [ ] Validar criação e edição de conta e rendimento, exclusão e persistência após recarregar. **Etapa: Validação local**
- [ ] Verificar os fluxos em desktop e mobile e confirmar isolamento com sessão autenticada. **Etapa: Validação local**
- [ ] Criar e conferir uma URL de preview separada da produção. **Etapa: Preview Vercel**
- [ ] Revisar o preview e aprovar antes de publicar. **Etapa: Aprovação**
- [ ] Publicar a versão aprovada. **Etapa: Produção**

Fluxo: Figma → implementação local → Supabase → Git → preview Vercel → aprovação → produção.
