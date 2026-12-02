import { useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { ApiError } from '@/shared/lib/api-client'
import {
  changeAccountPassword,
  deactivateAccount,
  updateProfileName,
  type PasswordChange,
} from '../api/account-settings'
import { clearSession } from '../session-cache'
import { useSession } from '../session-context'
import { sessionQuery } from './use-session-query'

type AccountAction = 'profile' | 'password' | 'deactivate' | 'logout'
export type SessionEnd = 'password' | 'deactivated' | 'logout' | 'expired'

const failureMessages: Record<AccountAction, string> = {
  profile: 'Não foi possível salvar o nome. Tente novamente.',
  password: 'Não foi possível trocar a senha. Tente novamente.',
  deactivate: 'Não foi possível desativar a conta. Tente novamente.',
  logout: 'Não foi possível confirmar a saída. Tente novamente.',
}

export function useAccountActions(onSessionEnded: (reason: SessionEnd) => void) {
  const client = useQueryClient()
  const session = useSession()
  const running = useRef(false)
  const [pending, setPending] = useState<AccountAction | null>(null)
  const [failure, setFailure] = useState<{ action: AccountAction; message: string } | null>(null)

  async function run(action: AccountAction, operation: () => Promise<void>) {
    // Serializa as escritas da tela antes mesmo de React atualizar os botões.
    if (running.current) return false
    running.current = true
    setPending(action)
    setFailure(null)
    try {
      await operation()
      return true
    } catch (error) {
      let message = failureMessages[action]
      if (error instanceof ApiError) {
        const wrongPassword = action === 'password' && error.code === 'incorrect_current_password'
        // O conflito na troca também limpa o cookie, pois outra operação já alterou a conta.
        if ((error.status === 401 && !wrongPassword) || (action === 'password' && error.status === 409)) {
          await clearSession(client)
          onSessionEnded('expired')
          return false
        }
        if (wrongPassword || error.status === 400) {
          message = error.message.charAt(0).toUpperCase() + error.message.slice(1)
        }
      }
      setFailure({ action, message })
      return false
    } finally {
      running.current = false
      setPending(null)
    }
  }

  function saveName(name: string) {
    return run('profile', async () => {
      const user = await updateProfileName(name)
      await client.cancelQueries({ queryKey: sessionQuery.queryKey })
      // A resposta atualiza o nome no painel sem recriar uma sessão já encerrada.
      client.setQueryData(sessionQuery.queryKey, (current) => current?.id === user.id ? user : current)
    })
  }

  function changePassword(input: PasswordChange) {
    // Mantém as senhas fora das variáveis no cache de mutações do React Query.
    return run('password', async () => {
      await changeAccountPassword(input)
      await clearSession(client)
      onSessionEnded('password')
    })
  }

  function deactivate() {
    return run('deactivate', async () => {
      await deactivateAccount()
      await clearSession(client)
      onSessionEnded('deactivated')
    })
  }

  function logout() {
    return run('logout', async () => {
      await session.logout()
      onSessionEnded('logout')
    })
  }

  return { saveName, changePassword, deactivate, logout, pending, failure }
}
