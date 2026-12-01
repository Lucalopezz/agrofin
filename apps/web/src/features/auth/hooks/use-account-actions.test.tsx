import { QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook } from '@testing-library/react'
import type { PropsWithChildren } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createQueryClient, privateQueries } from '@/app/query-client'
import { SessionProvider } from '../session'
import { useAccountActions } from './use-account-actions'
import { sessionQuery } from './use-session-query'

const user = { id: '1', name: 'Ana', login_name: 'ana', active: true }
const passwordChange = { current_password: 'senha atual', new_password: 'outra senha' }

function openAccount() {
  const client = createQueryClient()
  const privateKey = [...privateQueries, user.id, 'employees']
  const onSessionEnded = vi.fn()
  client.setQueryData(sessionQuery.queryKey, user)
  client.setQueryData(privateKey, ['Funcionário de teste'])

  const { result } = renderHook(() => useAccountActions(onSessionEnded), {
    wrapper: ({ children }: PropsWithChildren) => (
      <QueryClientProvider client={client}>
        <SessionProvider>{children}</SessionProvider>
      </QueryClientProvider>
    ),
  })
  return { client, privateKey, onSessionEnded, result }
}

describe('Integração das configurações com a sessão', () => {
  afterEach(() => vi.restoreAllMocks())

  it('mantém a sessão quando a senha atual erra e limpa o cache após a troca', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(Response.json({
        error: 'senha atual incorreta',
        code: 'incorrect_current_password',
      }, { status: 401 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
    const { client, privateKey, onSessionEnded, result } = openAccount()

    await act(() => result.current.changePassword(passwordChange))
    expect(result.current.failure).toEqual({ action: 'password', message: 'Senha atual incorreta' })
    expect(client.getQueryData(sessionQuery.queryKey)).toEqual(user)
    expect(client.getQueryData(privateKey)).toBeDefined()
    expect(onSessionEnded).not.toHaveBeenCalled()

    await act(() => result.current.changePassword(passwordChange))
    expect(fetchMock).toHaveBeenLastCalledWith('/api/v1/auth/me/password', expect.objectContaining({
      method: 'PATCH',
      credentials: 'same-origin',
      body: JSON.stringify(passwordChange),
    }))
    expect(new Headers(fetchMock.mock.lastCall?.[1]?.headers).get('X-Agrofin-Request')).toBe('1')
    expect(client.getQueryData(sessionQuery.queryKey)).toBeNull()
    expect(client.getQueryData(privateKey)).toBeUndefined()
    expect(onSessionEnded).toHaveBeenCalledWith('password')
  })

  it('encerra a sessão local quando a API recusa uma sessão expirada', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      Response.json({ error: 'autenticação necessária' }, { status: 401 }),
    )
    const { client, privateKey, onSessionEnded, result } = openAccount()

    await act(() => result.current.changePassword(passwordChange))
    expect(onSessionEnded).toHaveBeenCalledWith('expired')
    expect(client.getQueryData(sessionQuery.queryKey)).toBeNull()
    expect(client.getQueryData(privateKey)).toBeUndefined()
  })
})
