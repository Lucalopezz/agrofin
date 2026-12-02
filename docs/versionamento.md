# Versionamento e releases

A primeira versão estável do agrofin é a `1.0.0`. Cada pull request integrado à `main` gera uma nova versão do projeto, com uma tag no formato `vX.Y.Z` e uma release no GitHub que aponta para o commit integrado.

## Como escolher a mudança de versão

| Parte da versão | Quando muda | Exemplo partindo de `1.2.3` |
| --- | --- | --- |
| `X` | Mudança incompatível (*breaking change*) | `2.0.0` |
| `Y` | Funcionalidade nova compatível (`feat`) | `1.3.0` |
| `Z` | Correção compatível (`fix`) ou manutenção, como documentação, testes e configuração | `1.2.4` |

Use [Conventional Commits](https://www.conventionalcommits.org/pt-br/v1.0.0/) no título do PR e nos commits. O GitHub Actions usa a maior mudança indicada pelo título ou por qualquer commit do PR.

- Para uma correção, use `fix: corrigir o saldo ao registrar um recebimento`.
- Para uma funcionalidade, use `feat: exportar pagamentos do período`.
- Para uma mudança incompatível, use `feat(api)!: alterar o formato de resposta de pagamentos`. Informe na descrição do PR o que muda e como adaptar as integrações. Também é possível marcar a incompatibilidade com um rodapé `BREAKING CHANGE:` na mensagem do commit.

As três partes seguem o [versionamento semântico](https://semver.org/lang/pt-BR/). O incremento de `X` reinicia `Y` e `Z`, e o incremento de `Y` reinicia `Z`.

## Publicação

1. Abra o PR para `main`, descreva a mudança e aguarde os checks de validação.
2. Depois do merge, o workflow [publicar release](../.github/workflows/publicar-release.yml) cria a tag e publica a release. A versão é calculada após o merge para respeitar a ordem de entrada dos PRs.
3. Confira a versão na lista de [releases do agrofin](https://github.com/Lucalopezz/agrofin/releases). Se uma execução falhar, reexecute o workflow na aba **Actions** com a branch `main`. Ele retoma a partir da última versão publicada.

A tag identifica a versão conjunta do frontend e da API. O deploy da Vercel segue a [política de publicação pela main](plano-de-implementacao.md#publicação-na-vercel).
