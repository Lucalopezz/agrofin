# Usar a coleção HTTP da API

O arquivo [agrofin.postman_collection.json](agrofin.postman_collection.json) contém as requisições da API e segue o formato Postman Collection v2.1. Ele pode ser importado diretamente no Postman, no Bruno ou no Insomnia: o [Postman importa coleções exportadas](https://learning.postman.com/docs/getting-started/importing-and-exporting/importing-data/), o [Bruno importa coleções Postman](https://docs.usebruno.com/get-started/import-export-data/import-collections) e o [Insomnia declara suporte a Postman v2.0/v2.1](https://developer.konghq.com/insomnia/import-export/).

O arquivo descreve requisições HTTP; não é um script JavaScript específico de um cliente.

O repositório mantém um único arquivo compartilhado no caminho `apps/api/bruno`, embora o formato seja Postman Collection e possa ser usado em mais de um cliente. Os passos abaixo cobrem Postman e Bruno. No Insomnia, a importação é compatível, mas confira as variáveis e o armazenamento de cookies depois que o cliente converter a coleção.

## Importar

1. No Postman, clique em **Import** e selecione `apps/api/bruno/agrofin.postman_collection.json`. No Bruno, use **+ → Import Collection → Postman Collection** e selecione o mesmo arquivo.
2. No Insomnia, use **Import → File**, selecione o arquivo e conclua a importação após revisar o que será criado.
3. Nas variáveis da coleção ou no ambiente equivalente, ajuste `base_url` para o endereço da API com `API_PREFIX`, `origin` para o mesmo valor de `PUBLIC_ORIGIN` no `.env`, e `login_name` e `password` para suas credenciais. Para testar a troca de senha, defina também `new_password` para um valor diferente e válido. Os valores versionados são exemplos locais; não salve credenciais reais no repositório. A senha exige entre 6 e 128 caracteres.

## Executar

Com a API rodando, envie as requisições **01 a 11 individualmente**, na ordem. A **02** cria uma conta de cliente/gerente sem token de instalação. Se sua conta já existir, pule essa requisição e entre com suas credenciais. Para criar outra conta, escolha um `login_name` diferente. Cada cliente acessa somente os próprios dados; funcionários não possuem login. Cada execução de **06** cria um funcionário persistido no banco. Antes de executar **08**, **09**, **10** ou registrar uma colheita/diária, copie o `id` retornado por **06** ou **07** para a variável `employee_id`. A renomeação exige sessão, aceita somente `name` e preserva o estado ativo/inativo. Execute **07** novamente para conferir. A requisição **09** desativa o funcionário de `employee_id`, sem corpo, e retorna `204` vazio. Na listagem **07**, o registro continua disponível com `active=false`. Repetir **09** também retorna `204` e preserva a primeira data de desativação. A requisição **10** reativa o mesmo cadastro, também sem corpo e com resposta `204`: execute **07** novamente para confirmar `active=true`. Repetir a reativação também é sucesso. Envie **07.3** com a sessão ativa para consultar as tarifas, **07.4** para consultar lançamentos, **07.5** para resumir caixas e **07.6** para resumir caixas e diárias por período, ajustando as datas nas variáveis correspondentes. Execute **11** depois de concluir as consultas e as criações manuais.

Para criar uma tarifa, entre e envie manualmente **Manual - Criar tarifa → Cadastrar tarifa geral** antes de sair. O corpo aceita `box_type` (`normal` ou `moagem`), `amount_cents` inteiro positivo, `valid_from` em `AAAA-MM-DD` e `valid_until` na mesma forma ou `null`. O gerente vem da sessão. A resposta `201` retorna ID, tipo, valor e vigência; tipo ou valor inválido, ou data malformada, retorna `400`; tarifa sobreposta do mesmo tipo na conta retorna `409`. A criação grava uma linha persistente, então ajuste o tipo ou escolha uma vigência adjacente ao repetir. A API exige as variáveis de chave descritas no README principal antes de iniciar.

Para consultar as tarifas, envie **07.3 - Listar tarifas** com uma sessão ativa. A resposta contém o histórico da conta, com os valores descriptografados para o gerente autenticado e sem incluir tarifas individuais. A ordem começa pela data de início mais recente; sem registros, retorna `[]`. Uma falha de leitura ou de autenticação de qualquer envelope retorna `500` sem dados parciais.

Para consultar lançamentos, envie **07.4 - Listar lançamentos de colheita** com uma sessão ativa. Ajuste `harvest_start_date` e `harvest_end_date` nas variáveis da coleção; ambas usam `AAAA-MM-DD`, e o intervalo inclui os dois dias. A resposta lista os lançamentos do gerente autenticado, com funcionário, data, tipo, quantidade e tarifa unitária aplicada em centavos. Sem resultados, retorna `[]`. Datas ausentes, repetidas, inválidas, parâmetros extras ou `end_date` anterior a `start_date` retornam `400`. Uma falha de leitura ou de autenticação de qualquer tarifa aplicada retorna `500` sem lista parcial.

Para consultar o resumo por funcionário, envie **07.5 - Resumir colheitas por funcionário** com a mesma faixa de datas de **07.4**. A resposta agrupa quantidade e valor gerado pelas caixas normais e de moagem. O valor total considera a tarifa fotografada em cada lançamento; ele não desconta pagamentos nem inclui diárias ou ajustes, então ainda não é o saldo semanal de pagamento. Sem lançamentos, retorna `[]`.

Para conferir o fechamento, envie **07.6 - Resumir valores devidos no período** com uma sessão ativa e ajuste `payroll_start_date` e `payroll_end_date`. A resposta lista o intervalo e agrupa por funcionário caixas, diárias, `due_amount_cents`, `paid_amount_cents` e `remaining_amount_cents`. Pagamentos são associados ao mesmo funcionário e intervalo exato. O intervalo não pressupõe o dia de início da semana. Sem lançamentos e pagamentos, `employees` retorna `[]`. Se um envelope não puder ser autenticado, a API retorna erro sem lista parcial.

Para registrar uma colheita, mantenha a sessão ativa, copie o ID de um funcionário ativo para `employee_id` e envie **Manual - Registrar colheita → Registrar caixas do funcionário**. Antes, cadastre uma tarifa geral vigente na data para cada tipo que incluir no corpo; se faltar uma, a resposta é `409` e nada é gravado. O exemplo inclui normal e moagem, cada qual com quantidade inteira positiva. A resposta `201` mostra o ID do lançamento e a tarifa unitária aplicada em centavos. O funcionário precisa pertencer à conta autenticada. A criação é persistente e não tem chave de idempotência; evite repetir o envio após uma resposta de sucesso. Depois, confira o registro pela requisição **07.4**, ajustando a faixa de datas para incluir `harvest_date`.

Para corrigir quantidades, copie o ID retornado para `harvest_id` e envie **Manual - Registrar colheita → Alterar quantidades da colheita**. O `PATCH /harvest-entries/{id}` aceita somente `items`; funcionário, data e tarifas unitárias originais são preservados. A API retorna `409` se a alteração afetar um intervalo já quitado ou deixar o devido de intervalo parcialmente pago abaixo do total pago. Confira o novo lançamento pela requisição **07.4**.

Para registrar uma diária, mantenha a sessão ativa, copie o ID de um funcionário ativo para `employee_id` e envie somente **Manual - Registrar diária → Registrar diária do funcionário**. O corpo contém `work_date` em `AAAA-MM-DD`, `amount_cents` positivo e `notes` opcional; `8000` representa R$ 80,00. A resposta `201` retorna o valor para a sessão autenticada. Funcionário inexistente ou de outra conta retorna `404`; funcionário inativo retorna `409`. A API cifra o valor antes de gravá-lo. Cada envio aceito cria um novo lançamento, então use a pasta manualmente e não a execute pelo runner da coleção.

Para registrar um pagamento, envie **Manual - Registrar pagamento → Registrar pagamento do funcionário** com sessão ativa. Informe `employee_id`, `payroll_start_date`, `payroll_end_date`, valor positivo e observação opcional. O período é inclusivo e `paid_at` é gerado pelo servidor. Cada envio aceito cria um pagamento e retorna `201`; valor acima do saldo retorna `409`. Execute manualmente, pois a operação é persistente.

Para registrar uma venda, envie **Manual - Registrar venda → Registrar venda ao barracão**. A resposta mostra bruto, desconto, líquido, recebido e a receber; os preços unitários e o desconto são cifrados no banco. O desconto é opcional e precisa ter motivo. Para registrar dinheiro recebido, copie o ID da venda para `sale_id` e envie **Registrar recebimento da venda**. O recebimento aceita valor parcial ou integral e retorna `409` se superar o saldo. Cada envio aceito cria um registro. A consulta **07.7 - Listar vendas do período** mostra o detalhe e os totais autorizados da conta.

O login entrega a sessão por cookie. Mantenha o armazenamento de cookies habilitado no cliente HTTP e use o mesmo host em todas as requisições. As escritas já incluem `Origin` e `X-Agrofin-Request: 1`, exigidos pela API.

**Não execute a coleção inteira pelo runner.** As pastas **Manual - Trocar senha**, **Manual - Desativar conta**, **Manual - Criar tarifa**, **Manual - Registrar colheita**, **Manual - Registrar diária**, **Manual - Registrar pagamento** e **Manual - Registrar venda** contêm operações persistentes. A troca de senha revoga todas as sessões; depois dela, atualize a variável `password` com o valor de `new_password` e faça login novamente. A desativação impede novos logins e a reativação exige intervenção de operador. Para testar qualquer uma delas, entre novamente após o logout e envie somente a requisição desejada.

Na troca de senha, um `401` com `code: incorrect_current_password` indica que a senha atual foi recusada e a sessão continua válida. Um `401` sem esse código indica que é preciso entrar novamente.

Para conferir o isolamento, crie um funcionário na primeira conta, saia, troque as credenciais nas variáveis e crie/entre na segunda conta. A listagem de funcionários da segunda conta começa vazia; ao voltar à primeira, seu funcionário continua disponível.

Para conferir a proteção da renomeação, tente usar na segunda conta o `employee_id` criado pela primeira: a resposta deve ser `404`, igual à de um ID inexistente. Um UUID malformado retorna `400`. O funcionário da primeira conta deve permanecer com o nome anterior.

A desativação também respeita o isolamento: usar o `employee_id` de outra conta retorna `404` e não altera aquele registro, mesmo que ele já esteja inativo. UUID malformado ou qualquer corpo na requisição retorna `400`. O `DELETE` exige `Origin` e `X-Agrofin-Request: 1`, mas não exige `Content-Type`.

Para testar a reativação isoladamente, faça login, preencha `employee_id` e envie **10 - Reativar funcionário**. Ela exige `Origin` e `X-Agrofin-Request: 1`, sem corpo ou necessidade de `Content-Type`. UUID ou corpo inválido retorna `400`; registro inexistente ou de outra conta retorna `404`. Reativar limpa a data da inatividade atual; desativar novamente inicia um novo ciclo com outra data. Isso não reativa contas de gerente nem altera sessões. O filtro de ativos/inativos está disponível nas requisições **07.1** e **07.2**.

## Filtrar funcionários por estado

- **07 - Listar funcionários:** sem `active`, retorna ativos e inativos.
- **07.1 - Listar funcionários ativos:** usa `?active=true`.
- **07.2 - Listar funcionários inativos:** usa `?active=false`.

As três consultas exigem sessão e retornam somente dados do gerente autenticado, ordenados por nome e ID; sem resultados, retornam `[]`. Envie `active` uma única vez, com `true` ou `false` em minúsculas. Valor vazio, diferente ou repetido e query malformada retornam `400`.

Para conferir, cadastre um funcionário e execute **07.1**; depois desative-o com **09** e execute **07.2**. Reative-o com **10** e confirme que ele volta a aparecer em **07.1**. A consulta **07** continua mostrando o mesmo cadastro nos dois estados. Tente o filtro nas duas contas para conferir o isolamento; enviar `user_id` na query não altera o dono derivado da sessão.

## Despesas pagas

Com uma sessão ativa, envie **Manual - Gerenciar despesas → Cadastrar despesa**. O corpo contém `paid_at` em `AAAA-MM-DD`, `category`, `description` opcional e `amount_cents` positivo; `12345` representa R$ 123,45. Cada envio aceito cria uma despesa, sem chave de idempotência. Copie o ID para `expense_id` e consulte **07.8 - Listar despesas do período**, com limites inclusivos.

Em **Manual - Gerenciar despesas**, a atualização por `PUT` substitui todos os campos do corpo e a exclusão por `DELETE` retorna `204`. Despesa de outra conta ou inexistente retorna `404`. Execute as operações manualmente e não execute a coleção inteira pelo runner: elas alteram dados persistidos. As despesas representam saídas já pagas e entram no resumo de caixa.


## Insumos

1. Faça login e envie **Manual - Cadastrar insumo → Cadastrar insumo com estoque pendente**. O corpo usa `name`, `category` (`fertilizante` ou `defensivo`), `default_unit` e `notes` opcional. A resposta `201` inclui ID e `stock_control_state: "pending"`. Cada envio aceito cria um cadastro. Execute a requisição individualmente e evite rodar a coleção inteira pelo runner.
2. Envie **07.9 - Listar insumos** com a mesma sessão para conferir o cadastro. A consulta ordena por nome e ID. Com uma segunda conta recém-criada, a mesma consulta retorna `[]`.
3. Copie o `id` retornado para `product_id` e envie **Manual - Registrar compra de insumo → Registrar compra à vista** com sessão ativa. Informe `purchased_at` em `AAAA-MM-DD`, `quantity` em texto decimal com ponto (por exemplo, `"2.5"`) e `unit_cost_cents` em centavos inteiros. `supplier_name` e `notes` são opcionais. A resposta `201` inclui a unidade do cadastro e o total pago. Cada envio aceito grava uma compra. Execute individualmente e evite rodar a coleção inteira pelo runner.
4. Abra **Consultar resumo de produção e caixa** para o dia da compra. O total pago aparece em `cash.paid_expenses_by_category`, na categoria **Compras de insumos**.
5. Para registrar o uso, envie **Manual - Registrar pulverização → Registrar pulverização** com sessão ativa. Preencha `applied_at` e inclua em `inputs` uma linha por produto com `product_id` e `quantity` na unidade cadastrada. A observação e `moon_phase` são opcionais. Use um código de fase como `waxing_gibbous` (gibosa crescente). A resposta `201` contém o `id` da pulverização e a consulta por período devolve a fase gravada quando houver.
6. Envie **Consultar pulverizações por período** com a mesma sessão. Ajuste `start_date` e `end_date` para incluir o dia registrado. A resposta traz os produtos, quantidades, unidades e a observação da aplicação.
7. Para informar o saldo que havia antes das movimentações, copie o ID do insumo para `product_id` e envie **Manual - Definir saldo inicial → Definir saldo inicial do insumo**. Informe `opened_at` em `AAAA-MM-DD` e `quantity` em texto decimal na unidade do cadastro. Use `"0"` se o estoque começou vazio. Após o `204`, consulte **07.9 - Listar insumos** para conferir o saldo calculado. A rota retorna `409` se o saldo inicial já foi definido.
8. Em **Manual - Ajustar estoque e corrigir pulverização → Registrar contagem física**, use um insumo com estoque conferido. Envie `counted_at`, `quantity` contada e `reason`. A resposta `201` traz a diferença em `adjustment`. A listagem de insumos mostra o saldo atualizado. Uma contagem igual ao saldo daquele dia retorna `409`.
9. Em **Corrigir quantidade usada**, preencha `spray_application_id` com o ID da aplicação e `product_id` com o ID de um dos itens registrados. Envie a nova `quantity`. A resposta é `204`. A consulta por período mostra a quantidade atual e os valores anteriores em `corrections`.

## Produção e caixa por período

1. Faça login e ajuste `report_start_date` e `report_end_date` com datas em `AAAA-MM-DD`. Na pasta **Relatórios de produção e caixa**, envie **Consultar resumo de produção e caixa**. A consulta inclui os dois dias. Ela retorna `400` para datas inválidas, ausentes ou repetidas e `401` sem sessão.
2. Na mesma pasta, abra as listas de vendas, recebimentos, pagamentos à equipe e diárias. Para comparar também as colheitas e despesas, ajuste as variáveis de **07.4** e **07.8** para as mesmas datas.
3. Para conferir o caixa, registre em uma conta de teste uma venda com data anterior e um recebimento hoje. Consulte primeiro a data da venda e depois o dia do recebimento. O líquido vendido aparece no primeiro intervalo e o recebimento no segundo. Faça a mesma comparação entre o período trabalhado e a data de um pagamento parcial. Os instantes efetivos seguem o dia de `America/Sao_Paulo`.
4. Some os recebimentos e subtraia os pagamentos à equipe e as despesas pagas. O resultado deve coincidir com `cash.balance_amount_cents`. Consulte um dia vazio para conferir totais zero e média `null`.
