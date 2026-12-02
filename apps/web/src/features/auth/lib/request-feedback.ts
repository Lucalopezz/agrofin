import { ApiError } from '@/shared/lib/api-client'
import type { AuthFieldErrors } from './form-validation'

type Feedback = {
  message?: string
  fields?: AuthFieldErrors
}

export function authRequestFeedback(error: unknown, registering: boolean): Feedback {
  if (error instanceof ApiError) {
    if (registering && error.status === 409) {
      return { fields: { loginName: 'Este nome de acesso já está em uso. Escolha outro.' } }
    }
    if (registering && error.status === 400 && error.message === 'escolha uma senha menos comum') {
      // A lista de senhas comuns pertence à API e pode mudar sem atualizar o formulário.
      return { fields: { password: 'Esta senha é muito comum. Escolha uma combinação diferente.' } }
    }
    if (error.status === 400) {
      return { message: 'Confira os dados informados e tente novamente.' }
    }
    if (error.status === 403) {
      return { message: 'O envio foi bloqueado. Abra o endereço oficial do Agrofin e tente novamente.' }
    }
    if (!registering && error.status === 401) {
      return { message: 'Nome de acesso ou senha inválidos.' }
    }
    if (error.status === 429) {
      return { message: 'Muitas tentativas em pouco tempo. Aguarde um pouco e tente novamente.' }
    }
    if (error.status === 503) {
      return { message: 'O Agrofin está temporariamente indisponível. Aguarde um pouco e tente novamente.' }
    }
  }
  if (error instanceof Error && error.name === 'TimeoutError' && registering) {
    return { message: 'O cadastro demorou a responder. Tente entrar com os dados informados para conferir se a conta foi criada.' }
  }
  if (error instanceof TypeError) {
    return { message: 'Confira sua conexão com a internet e tente novamente.' }
  }
  return {
    message: registering
      ? 'Não foi possível criar sua conta. Tente novamente.'
      : 'Não foi possível entrar. Tente novamente.',
  }
}
