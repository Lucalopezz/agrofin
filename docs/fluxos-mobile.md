# Fluxos mobile

As telas abaixo descrevem o caminho mais curto para as tarefas frequentes. São hipóteses para testar com o cliente, não um desenho visual fechado.

## Início

- Mostrar três ações grandes: **registrar caixas**, **registrar pagamento** e **registrar pulverização**.
- Mostrar um resumo curto da semana com caixas, saldo de caixa e os totais da equipe. No card **Devido à equipe**, mostrar o valor das caixas e diárias, quanto já foi pago e quanto falta pagar para a semana exibida.
- Deixar **vendas**, **despesas**, **insumos**, **calendário** e **relatórios** em navegação clara, sempre acessível.

## Configurações da conta

1. Tocar no ícone de usuário na barra superior do painel.
2. Em **Perfil**, consultar o nome de acesso e, se necessário, editar e salvar o nome de exibição.
3. Em **Senha**, informar a senha atual, digitar a nova e confirmá-la. Após a troca, entrar novamente com a nova senha.
4. Em **Acesso à conta**, escolher **Sair da conta** para encerrar esta sessão ou **Desativar conta** para bloquear o acesso em todos os dispositivos. A desativação exige confirmação, mantém os registros e depende de um operador para reativação.

## Registrar caixas

1. Abrir a ação direta da tela inicial.
2. Confirmar ou trocar a data, conferir o valor por caixa e selecionar o funcionário. O cadastro de tarifas abre no mesmo lugar e conserva o lançamento em andamento.
3. Informar quantidade de caixas normais e/ou de moagem no mesmo formulário. Campos vazios significam zero; pelo menos um tipo precisa ter quantidade positiva.
4. Conferir o total calculado e salvar.
5. Oferecer **registrar outro funcionário** mantendo a data, ou **ver resumo do dia**.

Uma ação de **repetir lançamento** pode preencher funcionário e tipos do último registro, mas nunca deve salvar sem revisão. Se a tarifa usada for diferente da esperada, a tela mostra o valor unitário antes da confirmação.

## Fechar a semana e pagar

1. Abrir **pagamentos** e escolher a semana, já sugerida como a atual ou a última com saldo.
2. Ver cada funcionário com caixas por tipo, diárias, total devido, total pago e saldo.
3. Tocar em um funcionário, conferir o detalhamento e informar valor e data do pagamento.
4. Salvar e voltar à lista, que já mostra o saldo atualizado.

Edição de caixas ou diárias está fora da V1. Se for retomada, definir o bloqueio por pagamento e a necessidade de ajustes junto com o fluxo de pagamentos.

## Registrar venda

1. Abrir **Nova venda** e informar a data e o barracão.
2. Conferir o total colhido no dia. Informar as caixas que ficam fora da venda, quando houver, e distribuir as caixas entre exportação, mercado e moagem conforme o barracão. A classificação escolhida pode receber automaticamente as caixas restantes.
3. Incluir descontos com motivo, se houver.
4. Conferir bruto, desconto e líquido; salvar.
5. Registrar recebimento na hora ou depois. A tela mostra quanto ainda falta receber.

## Registrar pulverização

1. Abrir a ação direta e confirmar a data.
2. Escolher os insumos usados e suas quantidades; incluir observação opcional.
3. Se faltar um insumo, abrir o cadastro rápido. Após cadastrar, informar o saldo inicial ou deixar o estoque a conferir. Ao voltar, o novo insumo já está selecionado e o rascunho fica preenchido.
4. Conferir o registro e salvar. Se o estoque for desconhecido, mostrar aviso de conferência pendente sem perder o evento.
5. Abrir o evento salvo no calendário, se desejado.

## Critérios de interface a observar em campo

- O cliente entende os nomes usados para tipos de caixa, barracão e insumos sem explicação externa.
- Ele consegue registrar caixas de vários funcionários em sequência sem redigitar a data.
- Os números principais e o botão de salvar ficam visíveis com o teclado do celular aberto.
- É possível corrigir um erro recente sem apagar o histórico.
- As fases da Lua são visualmente distinguíveis e os dias de mudança aparecem por escrito, além de ícone ou cor.
