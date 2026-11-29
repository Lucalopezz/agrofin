import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useSession } from '@/features/auth/session-context'
import { reportsKey } from '@/features/relatorios/hooks/use-period-summary'
import { ApiError } from '@/shared/lib/api-client'
import { createPurchase } from '../api/purchases'
import { refreshProducts } from './use-products'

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
      await Promise.all([
        client.cancelQueries(filter).then(() => client.invalidateQueries(filter)),
        refreshProducts(client, user?.id),
      ])
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 401) void refresh()
    },
  })
}
