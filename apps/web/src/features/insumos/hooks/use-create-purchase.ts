import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useSession } from '@/features/auth/session-context'
import { reportsKey } from '@/features/relatorios/hooks/use-period-summary'
import { ApiError } from '@/shared/lib/api-client'
import { createPurchase } from '../api/purchases'

export function useCreatePurchase() {
  const { user, refresh } = useSession()
  const client = useQueryClient()
  return useMutation({
    mutationFn: createPurchase,
    retry: false,
    gcTime: 0,
    onSuccess: async () => {
      // O pagamento entra no resumo do dia da compra e dos períodos que o incluem.
      const filter = { queryKey: reportsKey(user?.id) }
      await client.cancelQueries(filter)
      await client.invalidateQueries(filter)
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 401) void refresh()
    },
  })
}
