# Contexto do agrofin

## Objetivo

Criar um sistema de gestão da produção de limão para um cliente que registra colheita por funcionário, pagamentos semanais, vendas ao barracão, despesas, insumos e pulverizações. O uso será prioritariamente no celular, com interface legível e lançamentos rápidos.

## Estado do projeto

Há documentação de produto, critérios de aceite, fluxos e plano técnico. O prefixo das rotas é configurado uma vez por `API_PREFIX` (padrão `/api/v1`) e compartilhado pela API Go, health check e proxy do Vite. A API oferece health check, cadastro público de clientes/gerentes, login/logout, consulta da sessão e cadastro, listagem persistida, renomeação, desativação e reativação de funcionários protegidos por sessão. `users` representa os clientes/gerentes, cada um com sua conta; `employees` representa pessoas sem login, vinculadas por `user_id`. Não há tabela `accounts`. A senha usa Argon2id; sessões opacas guardam somente o hash do token no PostgreSQL e são transportadas em cookie `HttpOnly`, `SameSite=Lax`; `Secure` é obrigatório com `PUBLIC_ORIGIN=https` e fica desativado apenas no HTTP local. As operações de escrita validam origem e exigem `X-Agrofin-Request: 1`. O frontend React + TypeScript em `apps/web`, com Tailwind e shadcn, oferece cadastro, login, recuperação de sessão e logout integrados à API. O painel exige sessão. Funcionários, tarifas, colheitas, pagamentos, vendas, despesas, insumos, Início e Relatórios consultam a API. As telas de pulverizações e calendário continuam demonstrativas. Tarifas e a tarifa aplicada às colheitas são protegidas na API. O deploy unificado continua sujeito à validação.

O handler de funcionários recebe somente `name` no JSON e lê `user_id` de um principal inserido pelo middleware após validar a sessão; sem sessão, as rotas retornam `401`. `POST /api/v1/auth/register` é público, recebe `name`, `login_name` e `password` e permite várias contas independentes, com nomes de acesso únicos; `login_name` não pode ser alterado pela API. `POST /api/v1/auth/login` cria uma sessão, `POST /api/v1/auth/logout` revoga a sessão e `GET /api/v1/auth/me` retorna o perfil autenticado. `PATCH /api/v1/auth/me` altera somente o nome; `PATCH /api/v1/auth/me/password` troca a senha autenticada com senha atual e nova, sem enviar confirmação do formulário, e encerra as sessões existentes; `PATCH /api/v1/auth/me/status` desativa a conta e revoga suas sessões. Uma conta desativada não pode entrar; a reativação ainda exige intervenção de operador porque não há fluxo público implementado para isso. Há testes de handler, serviço, middleware e integração PostgreSQL para auth, cadastro, listagem, renomeação, desativação e reativação de funcionários. A listagem retorna os funcionários do gerente autenticado, ordenados por nome e ID; sem registros, retorna `[]`. O filtro opcional `active=true` retorna somente ativos, `active=false` somente inativos e sua ausência preserva ambos. Valores vazios, inválidos, repetidos ou query malformada retornam `400`. A renomeação está disponível em `PATCH /api/v1/employees/{id}`, recebe somente `name` e preserva o estado ativo/inativo. O ID deve ter formato UUID; funcionário inexistente ou de outra conta retorna `404`. A desativação está disponível em `DELETE /api/v1/employees/{id}`, sem corpo: marca o registro como inativo e preenche a data de desativação, preservando o cadastro e seu histórico. Retorna `204` vazio, inclusive na repetição, sem alterar a primeira data; funcionário inexistente ou de outra conta retorna `404`. A reativação está disponível em `PATCH /api/v1/employees/{id}/reactivate`, sem corpo, com `204` vazio inclusive para registro já ativo. Restaura `active=true` e limpa o marcador `deactivated_at`, preservando ID, dono, nome e histórico; registro inexistente ou de outra conta retorna `404`. O cadastro e o gerenciamento de funcionários estão integrados no frontend.

O pacote `internal/colheitas` implementa tarifas, criação, consulta, resumo e edição de quantidades de lançamentos de caixa. `PATCH /api/v1/harvest-entries/{id}` preserva funcionário, data e tarifas fotografadas; rejeita mudanças que afetem qualquer intervalo do funcionário já quitado e impede reduzir o devido abaixo do total pago em intervalos parcialmente pagos. O pacote `internal/diarias` implementa `POST /api/v1/daily-work` para registrar diárias e calcular seus valores agregados por período. `internal/pagamentos` implementa `POST /api/v1/employee-payments` e `GET /api/v1/payroll-periods/summary`: o serviço valida pagamentos parciais, o repositório serializa a leitura do saldo pago e a inserção, e cada envio aceito cria um pagamento. Valores de pagamentos, tarifas aplicadas e diárias usam cifra autenticada antes de serem persistidos; o resumo descriptografa somente dados da conta autenticada depois de filtrá-los no banco e mostra devido, pago e restante para o intervalo explícito inclusivo. O front escolhe o intervalo, usa a semana como padrão e permite selecionar outro; resumo e pagamento recebem o mesmo período, sem cálculo automático de semana na API. O chaveiro atualmente configurado pelas variáveis `HARVEST_RATE_KEYS_HEX_JSON` e `HARVEST_RATE_ACTIVE_KEY_VERSION` é compartilhado pelos domínios financeiros, com contextos criptográficos separados; a inicialização falha se a configuração estiver ausente ou inválida. A integração com o frontend e o gerenciamento operacional global de uso/rotação das chaves continuam pendentes. A regra confirmada é uma tarifa geral por tipo para todos os funcionários da mesma conta; não há tarifa individual.

`internal/vendas` implementa criação e consulta de vendas com linhas de exportação, mercado e moagem, desconto opcional e recebimentos. Preços, descontos e recebimentos são cifrados; a API calcula bruto, líquido e saldo a receber. O desenho aceita recebimentos parciais, mas a ocorrência deles na rotina ainda precisa ser confirmada. O pacote `internal/despesas` registra, lista por período, atualiza e exclui despesas pagas da conta autenticada, com valor cifrado. Cada cadastro cria um registro sem chave de idempotência. As vendas, os recebimentos e as despesas persistidas entram no painel consolidado. A tela de Despesas pagas integra cadastro, consulta por período, edição e exclusão. As escritas confirmadas atualizam o histórico e as consultas do caixa.

O pacote `internal/relatorios` oferece `GET /api/v1/reports/period-summary` com datas explícitas e inclusivas. O Início consulta a semana e Relatórios permite trocar o intervalo, conferir lançamentos e exportar o CSV. A API reutiliza caixas e diárias para calcular o devido, resume vendas pelo dia da venda e calcula caixa pelas datas efetivas de recebimentos, pagamentos à equipe e despesas pagas, incluindo pagamentos de compras de insumos. Para eventos com horário, o dia operacional segue `America/Sao_Paulo`.

O pacote `internal/insumos` implementa `POST /api/v1/input-products` e `GET /api/v1/input-products` com sessão. O cadastro grava nome, categoria (fertilizante ou defensivo), unidade padrão e observação opcional. Cada novo insumo começa com estoque pendente de conferência (`pending`). A tela de Insumos cadastra produtos e consulta a lista da conta, ordenada pela API por nome e ID. Na tela de Insumos, **Registrar compra** usa a rota `POST /api/v1/input-purchases` e apresenta o total confirmado pela API. Esse fluxo depende da versão do backend com a migração `00012` e a rota de compras. A API grava a compra à vista de um insumo, a entrada na unidade padrão e o pagamento do mesmo dia. Custo unitário e valor pago são cifrados. Compras a prazo e pulverizações seguem pendentes.

## Regras centrais já descritas

- Colheita de funcionários: caixas **normais** e de **moagem**, com pagamento por caixa; diária é uma exceção.
- Tarifas de normal e moagem são gerais por conta e tipo, iguais para todos os funcionários durante a mesma vigência.
- O cadastro de funcionário pede somente o nome. O sistema gera um identificador e desativa o registro sem apagar o histórico quando necessário.
- Qualquer cliente pode criar sua conta e gerenciar somente seus dados. Funcionários são registros para colheitas e pagamentos do gerente dono, sem login. A equipe pode mudar a cada semana; participar de uma semana não exige cadastro semanal nem desativação automática na seguinte.
- O valor devido é consolidado por semana e funcionário. Dia sem colheita registrada não gera falta ou desconto.
- Venda ao barracão: caixas de **exportação**, **mercado** e **moagem**, com preços e possíveis descontos.
- Distinguir valor vendido, valor efetivamente recebido, valor devido aos funcionários e valor pago. Saldo de caixa não é lucro.
- Registrar despesas, especialmente energia da irrigação e compras de fertilizantes e defensivos.
- Registrar pulverizações com insumos cadastrados, permitir cadastro rápido e mostrar eventos e mudanças de fase da Lua no calendário.
- Proteger valores financeiros contra vazamento isolado do banco; detalhes e limites estão nos [requisitos](docs/requisitos.md).

## Direção técnica

Na API, reativação e filtro de funcionários estão implementados, assim como tarifas, lançamentos, diárias, resumos de produção e registro de pagamentos com saldo restante. O [plano de implementação](docs/plano-de-implementacao.md#funcionários-colheitas-e-agregados) e a [linguagem de domínio](docs/linguagem-de-dominio.md) detalham a separação entre cadastro, agregado de colheita e projeções de leitura: colheitas referenciam o funcionário por ID e têm seus próprios itens; o cadastro não carrega todo o histórico. A API recebe as datas do período escolhido pelo front, que usa a semana como padrão e permite selecionar outro intervalo. Alterações de colheita não podem afetar qualquer período já quitado e não podem reduzir o devido de um período parcialmente pago para abaixo do valor já pago. Integração com o frontend, escolha do provedor operacional de chaves e controles globais de uso/rotação continuam pendentes.

A coleção HTTP versionada em `apps/api/bruno/agrofin.postman_collection.json` usa o formato Postman Collection v2.1. O Postman pode importá-la diretamente; Bruno e Insomnia também aceitam importação desse formato. As instruções do repositório priorizam Bruno e Postman; em outros clientes, confira variáveis, cookies e opções de execução após importar.

- Monorepo: `apps/api` em Go e `apps/web` em React + TypeScript.
- Backend Go com estrutura idiomática, sem impor camadas vazias. Frontend organizado por `features/<domínio>`.
- Um projeto Vercel para frontend e API, a validar com um protótipo de Vercel Services e runtime Go antes de investir na implementação completa.
- PostgreSQL adotado no desenvolvimento local; provedor de produção e estratégia final de chaves ainda não escolhidos.

## Decisões ainda abertas

Compras a prazo, unidades de estoque, fonte dos dados lunares, uso sem internet e correções de vendas após recebimento precisam de confirmação. A lista detalhada está em [requisitos](docs/requisitos.md#regras-e-definições-pendentes).

## Onde encontrar detalhes

- [histórias de usuário](docs/historias-de-usuario.md)
- [requisitos](docs/requisitos.md)
- [critérios de aceite](docs/criterios-de-aceite.md)
- [modelo de dados inicial](docs/modelo-de-dados.md)
- [linguagem de domínio](docs/linguagem-de-dominio.md)
- [fluxos mobile](docs/fluxos-mobile.md)
- [plano de implementação](docs/plano-de-implementacao.md)

Cada POST de lançamento aceito cria um registro. Na interface, mostrar o salvamento em andamento, bloquear novo acionamento até a resposta e preservar o rascunho em caso de falha.
