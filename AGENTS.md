# orientações para agentes

## contexto e estado atual

Leia [CONTEXT.md](CONTEXT.md) antes de planejar alterações. Este repositório contém documentação de produto, uma API Go com conexão ao PostgreSQL e migrações do esquema; o cadastro, a listagem persistida, a renomeação, a desativação e a reativação de funcionários exigem sessão; a listagem permite filtrar por estado ativo/inativo. O frontend React tem uma landing page e telas demonstrativas com dados mockados; elas não implementam nem persistem os fluxos de negócio. Trate os demais fluxos dos documentos como proposta até que o código e o deploy sejam validados.

Use [histórias de usuário](docs/historias-de-usuario.md), [requisitos](docs/requisitos.md) e [critérios de aceite](docs/criterios-de-aceite.md) para entender o comportamento. Consulte o [modelo de dados](docs/modelo-de-dados.md), os [fluxos mobile](docs/fluxos-mobile.md) e o [plano de implementação](docs/plano-de-implementacao.md) conforme a tarefa. Não transforme uma decisão pendente em regra definitiva sem evidência ou resposta do usuário.

## escolhas do projeto

- Produto para gestão de produção de limão, usado principalmente em celular por uma pessoa que precisa de telas simples e poucos passos.
- Monorepo planejado com `apps/api` em Go e `apps/web` em React + TypeScript. No Go, seguir convenções da linguagem, com entrada em `cmd` e código interno em `internal` quando fizer sentido. No React, organizar código de domínio por `src/features/<feature>`.
- Separar a classificação usada para pagar a colheita (normal e moagem) da classificação de venda ao barracão (exportação, mercado e moagem).
- O cadastro de funcionários recebe apenas nome; o identificador e o estado ativo/inativo são técnicos. Tarifas e pagamentos pertencem a fluxos separados. O pacote `internal/funcionarios` é dono desse cadastro e de suas rotas.
- As tarifas de colheita são gerais por conta e tipo de caixa, iguais para todos os funcionários da conta na mesma vigência. Não implementar exceções individuais.
- Qualquer cliente pode criar uma conta e ser o gerente dos próprios dados. O sistema aceita vários clientes; cada usuário gerencia apenas seus funcionários e lançamentos, vinculados por `user_id`. Funcionários não possuem login. A equipe de cada semana resulta dos lançamentos daquela semana; não criar cadastro semanal nem desativar automaticamente quem não trabalhou em uma semana.
- Ausência de lançamento em um dia não representa falta nem gera penalidade.
- Valores financeiros exigem proteção contra vazamento isolado do banco. Não introduzir persistência em texto claro de tarifas, preços, pagamentos, recebimentos ou despesas. Consultar a skill de dados financeiros antes de alterar essa área.
- Em fluxos de lançamento, cada POST aceito cria um registro. Só introduza chave de idempotência ou tratamento específico de reenvio se o usuário pedir. No frontend, bloqueie novo envio enquanto aguarda a resposta e preserve o rascunho em caso de falha. Use transações para manter juntas as gravações de um mesmo lançamento.
- Em textos de produto e documentação, usar **cliente** para o administrador da produção. Não registrar relação familiar ou dados pessoais do caso que motivou o projeto.
- Documentação e interface em português, acompanhando o material atual. Identificadores de código podem usar inglês.
- Começar toda frase, título, rótulo, botão e mensagem visível na interface com letra maiúscula. Usar capitalização de frase, sem colocar todas as palavras em maiúscula.

## skills locais

As três skills `agrofin-*` foram adaptadas para este projeto a partir dos fluxos de estrutura, domínio e frontend encontrados no DevLog. Leia apenas as que correspondem ao trabalho atual.

| skill | quando usar |
| --- | --- |
| [agrofin-go-domain](.agents/skills/agrofin-go-domain/SKILL.md) | Regras de colheita, pagamentos, vendas, estoque ou API Go. |
| [agrofin-react-mobile](.agents/skills/agrofin-react-mobile/SKILL.md) | Telas, formulários, dados remotos e interações React no celular. |
| [agrofin-financial-data](.agents/skills/agrofin-financial-data/SKILL.md) | Persistência, relatórios, autenticação ou criptografia de dados financeiros. |

## skills externas versionadas no repositório

Estas skills foram instaladas de fontes públicas, com origem e revisão registradas em [skills externas](docs/skills-externas.md). Use somente as aplicáveis; as escolhas do projeto acima e a documentação vigente prevalecem sobre exemplos genéricos das skills.

| skill | quando usar |
| --- | --- |
| [react-best-practices](.agents/skills/react-best-practices/SKILL.md) | Escrever ou revisar React; aplicar as regras de React pertinentes ao projeto, sem assumir Next.js. |
| [web-design-guidelines](.agents/skills/web-design-guidelines/SKILL.md) | Revisar acessibilidade, usabilidade e apresentação das telas. |
| [golang-context](.agents/skills/golang-context/SKILL.md) | Propagação de cancelamento e prazo entre handler, domínio e banco Go. |
| [golang-naming](.agents/skills/golang-naming/SKILL.md) | Nomear pacotes, tipos, funções e erros Go. |
| [security-best-practices](.agents/skills/security-best-practices/SKILL.md) | Revisão de segurança de Go e React ou implementação segura quando a tarefa pedir isso. |

## skills da vercel já disponíveis no ambiente

Estas skills vêm do plugin da Vercel e não foram copiadas para o repositório. Use a skill aplicável e confira a documentação atual antes de configurar serviços ou fazer deploy:

- `vercel:vercel-services` para o deploy unificado de web e API; o recurso está em beta.
- `vercel:vercel-functions` para a execução da API Go.
- `vercel:vercel-storage` e `vercel:env-vars` para banco e configuração.
- `vercel:deployments-cicd` para produção e CI. Siga a [política de publicação](docs/plano-de-implementacao.md#publicação-na-vercel).
- `vercel:verification` para verificar o fluxo completo após iniciar o app.

Para React, a versão oficial da Vercel instalada acima fica registrada no repositório. As skills do plugin continuam úteis para recursos específicos da plataforma e devem ser verificadas contra a documentação atual.

Não configurar deploy só porque uma skill existe. O primeiro passo de implementação previsto é validar com um protótipo mínimo que React e Go funcionem no mesmo projeto Vercel.

## fluxo de mudanças

A `main` é a base das versões de produção. Toda mudança no repositório, inclusive em documentação e configuração, entra na `main` por pull request. Push direto, force push e exclusão da `main` são proibidos.

1. Use uma issue existente ou abra uma no GitHub com o objetivo e o que precisa ser verificado.
2. Crie uma branch nova a partir de `origin/main` atualizada. Inclua o número da issue no nome, como `fix/42-corrigir-recebimento`.
3. Publique a branch e abra um pull request para `main`. Vincule a issue com `Closes #42` quando o PR concluir o trabalho. Descreva o que mudou e o que foi validado.
4. Antes do merge, revise o diff e confirme que os checks `frontend`, `backend` e `docker compose` passaram.
5. Use Conventional Commits no título do PR e nos commits. Cada merge na `main` gera automaticamente uma release `X.Y.Z`. Marque mudanças incompatíveis para incrementar `X`, use `feat` para `Y` e `fix` ou manutenção para `Z`, conforme o [guia de versionamento](docs/versionamento.md). Depois do merge, confira a execução e a release publicada.

## trabalho no repositório

- Antes de criar arquivos, identifique a aplicação e o domínio que os possuem. Código compartilhado precisa ter uso real em mais de um lugar.
- Na API Go, organize arquivos por responsabilidade concreta dentro do pacote do domínio: `handler.go` coordena HTTP, `handler_request.go` decodifica, valida e normaliza os dados de entrada e `handler_response.go` define respostas e traduz erros para HTTP. Mantenha o service independente de HTTP; funções auxiliares sem estado do `Handler` são funções privadas do pacote. Só crie esses arquivos quando houver conteúdo real, sem camadas vazias ou pacote genérico `helpers`.
- Na API Go, valide e normalize dados recebidos do cliente no `handler_request.go`, sem repetir a mesma validação de entrada no `Service`. O serviço recebe entrada validada, aplica regras que dependem de dados persistidos, coordena cálculos e prepara entidades para persistência. Verificações de integridade dos dados lidos, autorização, limites financeiros, cifra e concorrência continuam necessárias nas operações correspondentes; restrições no banco protegem invariantes sob concorrência. O `Repository` recebe o contexto e a entidade pronta, persiste e, quando necessário, traduz erros de restrições do banco para erros do pacote.
- Toda rota nova da API deve ter uma requisição correspondente na coleção versionada em `apps/api/bruno/agrofin.postman_collection.json`, no formato Postman Collection v2.1. Ela pode ser aberta no Postman ou importada no Bruno e no Insomnia; mantenha esse arquivo como fonte compartilhada entre os clientes. Inclua método, caminho, cabeçalhos e corpo necessários; atualize variáveis e `apps/api/bruno/README.md` quando o novo fluxo exigir instruções. Coloque operações com efeitos relevantes de conta ou sessão em uma pasta manual e avise para não executar a coleção inteira pelo runner.
- Ao alterar uma regra de negócio, verifique o exemplo correspondente nos critérios de aceite e proteja o comportamento com o menor teste que capture o risco.
- Explique decisões importantes de Go e seus trade-offs: este também é um projeto de estudo.
- Preserve alterações já feitas pelo usuário. Atualize a documentação quando o comportamento implementado divergir do plano e distinga claramente proposta de funcionalidade entregue.
- Ao criar commits, use Conventional Commits com mensagem em pt-BR, como `feat:`, `fix:` ou `refact:`.
- Faça commits granulares, com uma mudança coesa e revisável por vez. Antes de commitar uma entrega ampla, revise o diff, separe os blocos por intenção e confira o conteúdo preparado para cada commit. Por exemplo, separe a consulta de dados, a integração das telas e as mudanças independentes de configuração. Mantenha com cada bloco os testes diretamente ligados a ele. Uma entrega com vários blocos deve ser publicada em vários commits, mesmo quando forem enviados juntos.

## formatação do código

- Priorize a leitura ao criar ou alterar código: quebre linhas longas e distribua tipos com vários campos, objetos, argumentos de chamadas, condicionais e JSX em várias linhas quando isso facilitar a compreensão.
- Evite concentrar várias instruções, elementos JSX ou chamadas com muitos detalhes em uma única linha. Mantenha indentação consistente e blocos relacionados visualmente agrupados, inclusive nos testes.
- No React, mantenha páginas focadas na composição e na navegação. Extraia formulários e blocos de interface com responsabilidade própria em componentes da feature, separando lógica e apresentação quando isso melhorar a leitura; evite dividir elementos simples sem necessidade ou criar componentes compartilhados sem uso real.
- Respeite os formatadores e convenções da linguagem e do projeto; em Go, use `gofmt`. Não compacte o código apenas para reduzir o número de linhas.

## comentários no código

- Sempre adicione comentários próximos de toda lógica não óbvia e das escolhas cuja razão não seja evidente para outro desenvolvedor. Explique **por que** o código foi feito daquela forma, a regra ou invariante que protege e os trade-offs relevantes.
- Aplique a regra em Go, React, testes e configurações quando houver comportamento que precise de contexto. Escreva comentários em português e mantenha-os atualizados quando o código mudar.
- Todo arquivo-fonte Go, inclusive testes, deve começar com um comentário imediatamente acima de `package` que explique a responsabilidade específica daquele arquivo. Use uma frase curta, sem apenas repetir o nome do pacote; arquivos de teste descrevem o comportamento que cobrem. Arquivos em formatos que não aceitam comentários, como JSON, ficam fora desta regra.
- Não use comentários que apenas repitam a instrução visível na linha; eles devem acrescentar o contexto necessário para entender e manter o código.

## entrega de funcionalidades

- Na resposta final de uma funcionalidade, comece pelo resultado entregue e pelo comportamento disponível.
- Apresente uma lista numerada dos arquivos relevantes em ordem útil para revisão, com links clicáveis e, quando ajudar, a linha da alteração. Explique o que mudou em cada arquivo e por quê, agrupando arquivos relacionados quando isso facilitar a leitura.
- Explique as decisões importantes e seus trade-offs, especialmente em Go, com linguagem simples e detalhe proporcional à mudança.
- Quando aplicável, descreva o contrato da rota, a entrada, a resposta e os erros relevantes, e indique como conferir o fluxo manualmente pela coleção Postman v2.1, que pode ser usada no Postman ou importada no Bruno.
- Informe os testes e verificações realmente executados, seus resultados e eventuais limitações ou pendências. Distinga trabalho implementado de próximos passos.
