# Requisitos

## Escopo inicial

### Cadastro e colheita

- **RF-01** Cadastrar e renomear funcionários informando apenas o nome, sem criar acesso ao sistema para eles. O sistema gera o identificador e controla o estado ativo/inativo; a exclusão na interface desativa o registro e preserva seu histórico. Permitir reativar o mesmo cadastro e filtrar a listagem por ativos ou inativos. A equipe de uma semana é formada pelos funcionários com lançamentos naquele período, sem cadastro semanal ou desativação automática dos demais. A reativação e o filtro estão implementados na API, conforme o plano de implementação.
- **RF-02** Configurar tarifas gerais por conta e tipo de caixa normal ou moagem, iguais para todos os funcionários da conta na mesma vigência, em centavos inteiros maiores que zero. Não há exceções individuais. O início é obrigatório e inclusivo; o fim é opcional e exclusivo, sempre posterior ao início quando informado. Alterações futuras não recalculam pagamentos anteriores. Domínio, serviço, proteção, repositório PostgreSQL, criação e listagem via API estão implementados. Os controles operacionais globais de uso e rotação de chaves continuam pendentes.
- **RF-03** Registrar colheita por data, funcionário, tipo de caixa e quantidade inteira positiva; gravar o valor unitário aplicado no lançamento. Criação, consulta por intervalo inclusivo e edição de itens estão disponíveis em `POST /harvest-entries`, `GET /harvest-entries` e `PATCH /harvest-entries/{id}`. A edição preserva funcionário, data e tarifas fotografadas. A API recebe períodos explícitos; o front usa a semana como período padrão e permite ao cliente selecionar outro intervalo. Uma alteração fica bloqueada se afetar qualquer período do funcionário que já esteja totalmente pago. Em período com pagamento parcial, só é permitida se o devido continuar igual ou acima do total já pago.
- **RF-04** Consolidar colheita e diárias por funcionário no período, mostrando componentes, total devido, valor pago e saldo restante. A API oferece `GET /payroll-periods/summary` com limites de datas inclusivos explícitos. O front escolhe o período e envia as datas; resumo e pagamento usam o mesmo intervalo. `GET /harvest-entries/summary` segue disponível para o resumo exclusivo de caixas.
  A remuneração por caixa considera toda a quantidade colhida pelo funcionário, com as tarifas registradas na colheita. A venda ao barracão tem suas próprias quantidades, classificações e preços.
- **RF-05** Registrar pagamento parcial ou integral com data gerada pelo servidor e observação; mostrar saldo pendente. Cada envio aceito cria um pagamento; a API não permite pagar além do saldo devido. Ao integrar o frontend, bloquear novos cliques enquanto a requisição estiver em andamento.
  O cliente pode pagar a equipe antes de vender ou receber do barracão. O saldo de caixa do período pode ficar negativo quando as saídas superam os recebimentos.
- **RF-06** Registrar diária como lançamento excepcional, com funcionário, data e valor; sua contabilização é separada das caixas. A API implementa `POST /daily-work`, protegido por sessão, e persiste o valor cifrado.
- **RF-07** Não criar faltas, penalidades ou descontos automáticos quando não houver registro de colheita em um dia.

### Vendas e despesas

- **RF-08** Registrar venda ao barracão por data, com linhas de exportação, mercado e moagem; cada linha contém quantidade e preço unitário. A venda também aceita desconto opcional em caixas (`discounted_boxes` e motivo opcional) sem alterar o bruto calculado sobre os itens vendidos. No modal, exibir as caixas colhidas na data de referência separadas em normal e moagem, permitir escolher outra data de colheita de referência e exigir o fechamento integral das caixas quando houver colheita naquela data. A API oferece criação e consulta por período em `POST /sales` e `GET /sales`.
- **RF-09** Registrar desconto em dinheiro opcional da venda com valor e motivo; mostrar total bruto, desconto em dinheiro e total líquido. Um desconto em dinheiro não pode exceder o valor bruto. A API aceita desconto opcional no cadastro e calcula os totais no servidor.
- **RF-10** Registrar recebimentos da venda e distinguir valor vendido de valor recebido. A API oferece `POST /sales/{id}/receipts`, que aceita recebimento parcial ou integral; a confirmação de que recebimentos parciais ocorrem na prática continua pendente.
- **RF-11** Registrar despesas por categoria, data de pagamento, valor e descrição; incluir energia de irrigação, fertilizantes, defensivos e outras despesas. A API permite criar, listar, atualizar e excluir despesas gerais pagas, com valor cifrado; cada cadastro cria um registro. Uma compra registrada como despesa não deve gerar outra saída de caixa quando o insumo for usado.
- **RF-12** Exibir indicadores por período: caixas colhidas por tipo e funcionário, caixas vendidas por classificação, preço médio de venda por caixa, remuneração de funcionários, descontos, despesas, valor vendido, valor recebido e saldo de caixa. Não chamar o saldo de caixa de lucro.

### Insumos e pulverização

- **RF-13** Cadastrar insumos com nome, categoria (fertilizante ou defensivo), unidade padrão e observações opcionais. A API oferece cadastro e listagem por conta em `POST /input-products` e `GET /input-products`. O cadastro começa com estoque pendente de conferência.
- **RF-14** Registrar compras de insumos com quantidade na unidade padrão, custo e data. Em `POST /input-purchases`, cada envio aceito cria uma compra à vista de um insumo e grava a entrada de estoque e o pagamento na mesma transação. O pagamento entra no caixa pelo dia da compra.
- **RF-15** Registrar pulverização com data, insumos e quantidades usadas, observações e, se necessário, cadastro rápido de novo insumo no mesmo fluxo.
- **RF-16** Dar baixa no estoque conforme o uso registrado. No cadastro rápido, permitir informar um saldo inicial ou marcar o estoque como pendente de conferência; não inventar uma compra para justificar o uso.
- **RF-17** Mostrar calendário mensal com pulverizações, fase da Lua em cada dia e datas de transição entre fases, usando o fuso horário local. O calendário usa o USNO e exibe o horário local das transições. A fase da data da pulverização é gravada quando estiver disponível.

### Contas e acesso

- **RF-18** Permitir que qualquer cliente crie sua conta com nome, nome de acesso e senha, sem convite ou token de instalação. O nome de acesso é único; contas distintas mantêm funcionários e lançamentos separados por `user_id`.

## Requisitos não funcionais

- **RNF-01 — mobile primeiro:** os fluxos de colheita, pagamento e pulverização devem funcionar integralmente em uma tela estreita, com campos e botões grandes e texto legível.
- **RNF-02 — poucos passos:** permitir repetir um lançamento recente, usar valores padrão editáveis e concluir os lançamentos frequentes em uma única tela sempre que possível.
- **RNF-03 — clareza:** mostrar prévia do total antes de salvar, confirmação após salvar, erros em linguagem direta e identificação explícita de valores pendentes, pagos, vendidos e recebidos.
- **RNF-04 — acesso:** permitir cadastro público e autenticação de vários clientes, cada um gerente da própria produção. Cada usuário acessa somente os próprios funcionários e lançamentos. Funcionários cadastrados não possuem login nem acesso às telas.
- **RNF-05 — segurança:** usar HTTPS, controle de acesso no servidor, validação de entradas, backups protegidos e exclusão de dados financeiros dos logs.
- **RNF-06 — criptografia:** cifrar valores financeiros sensíveis na aplicação antes de persistir, com criptografia autenticada e chaves gerenciadas fora do banco; prever rotação e recuperação das chaves. Senhas devem usar hash próprio para senhas. A proteção cobre vazamento isolado do banco, não comprometimento simultâneo da aplicação e das chaves.
- **RNF-07 — integridade:** operações de colheita, diárias, pagamentos, vendas e estoque devem preservar a integridade dos registros. Criação e edição de caixas e criação de diárias gravam seus dados relacionados em transação; edição respeita períodos de pagamento.
- **RNF-08 — desempenho:** telas de lançamento devem responder bem em conexão móvel comum; indicadores podem ser calculados no servidor por período.
- **RNF-09 — recuperação:** manter backups restauráveis e testar periodicamente a restauração, inclusive das chaves necessárias para ler os valores cifrados.

## Regras e definições pendentes

- Confirmar se a classificação da venda é informada diretamente pelo barracão e se uma venda pode reunir vários tipos de caixa.
- Definir se o estoque admite unidades diferentes e conversões (por exemplo, litro e mililitro).
- Confirmar se haverá uso sem internet.
- Confirmar se os pagamentos e recebimentos parciais acontecem na prática; o desenho inicial os admite para evitar perda de informação.
- Definir como lançar correções de vendas após recebimento.
- Confirmar se compras de insumos podem ser feitas a prazo. O desenho inicial de saldo de caixa considera despesas registradas como já pagas.

## Fora do primeiro escopo

- Folha de pagamento formal, controle de ponto e penalização por ausência.
- Acesso de funcionários ou de operadores adicionais à mesma produção e gestão de permissões compartilhadas. O cadastro de vários clientes com contas independentes faz parte do escopo.
- Recomendação de produto, dose ou momento de aplicação de defensivos.
- Integração automática com barracão, banco, medidor de energia ou notas fiscais.
