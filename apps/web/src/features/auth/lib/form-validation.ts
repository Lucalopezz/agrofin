import * as z from 'zod/mini'

// Aplique as mesmas normalizações da API antes de verificar o formato.
// Maiúsculas no acesso e nomes de exibição com uma única palavra são válidos.
const loginName = z.string().check(
  z.trim(),
  z.toLowerCase(),
  z.minLength(1, { error: 'Informe seu nome de acesso.' }),
  z.minLength(3, { error: 'Use pelo menos 3 caracteres no nome de acesso.' }),
  z.maxLength(64, { error: 'Use no máximo 64 caracteres no nome de acesso.' }),
  z.regex(/^[a-z0-9][a-z0-9._-]*$/, {
    error: 'Comece com uma letra sem acento ou um número. Use apenas letras sem acento, números, ponto, hífen ou sublinhado.',
  }),
)

export const loginForm = z.object({
  loginName,
  password: z.string().check(z.minLength(1, { error: 'Informe sua senha.' })),
})

export const registrationForm = z.object({
  name: z.string().check(
    z.normalize(),
    z.trim(),
    z.minLength(1, { error: 'Informe seu nome.' }),
    z.maxLength(100, { error: 'Use no máximo 100 caracteres no nome.' }),
  ),
  loginName,
  // Espaços podem fazer parte da senha. Compare as duas entradas em NFC, como na API.
  password: z.string().check(
    z.normalize(),
    z.minLength(1, { error: 'Informe sua senha.' }),
    z.minLength(6, { error: 'Use pelo menos 6 caracteres na senha.' }),
    z.maxLength(128, { error: 'Use no máximo 128 caracteres na senha.' }),
  ),
  confirmation: z.string().check(
    z.normalize(),
    z.minLength(1, { error: 'Confirme sua senha.' }),
  ),
}).check(
  z.refine(({ password, confirmation }) => !confirmation || password === confirmation, {
    path: ['confirmation'],
    error: 'As senhas não coincidem.',
  }),
  z.refine(({ password, loginName }) => !loginName || password.toLowerCase() !== loginName, {
    path: ['password'],
    error: 'Escolha uma senha diferente do seu nome de acesso.',
  }),
)

const fieldOrder = ['name', 'loginName', 'password', 'confirmation'] as const
export type AuthFieldName = (typeof fieldOrder)[number]
export type AuthFieldErrors = Partial<Record<AuthFieldName, string>>

export function authFieldErrors(issues: readonly z.core.$ZodIssue[]): AuthFieldErrors {
  const fields: AuthFieldErrors = {}
  for (const name of fieldOrder) {
    const issue = issues.find(({ path }) => path[0] === name)
    if (issue) fields[name] = issue.message
  }
  return fields
}
