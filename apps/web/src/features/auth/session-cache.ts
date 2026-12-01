import type { QueryClient } from '@tanstack/react-query'
import { privateQueries } from '@/app/query-client'
import { sessionQuery } from './hooks/use-session-query'

export async function clearSession(client: QueryClient) {
  // Uma leitura iniciada com o cookie revogado poderia restaurar o perfil antigo.
  await client.cancelQueries({ queryKey: sessionQuery.queryKey })
  client.setQueryData(sessionQuery.queryKey, null)
  client.removeQueries({ queryKey: privateQueries })
}
