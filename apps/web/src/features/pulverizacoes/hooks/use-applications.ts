import { useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { privateQueries } from '@/app/query-client'
import { useSession } from '@/features/auth/session-context'
import { refreshProducts } from '@/features/insumos/hooks/use-products'
import { ApiError } from '@/shared/lib/api-client'
import type { Period } from '@/shared/lib/period'
import { correctApplicationInput, createApplication, listApplications } from '../api/applications'

const applicationsKey = (userId?: string) => [...privateQueries, userId, 'spray-applications'] as const

export function useApplications(period: Period) {
  const { user, refresh } = useSession()
  const query = useQuery({
    queryKey: [...applicationsKey(user?.id), period],
    queryFn: ({ signal }) => listApplications(period, signal),
    enabled: Boolean(user),
    gcTime: 0,
  })

  useEffect(() => {
    if (query.error instanceof ApiError && query.error.status === 401) void refresh()
  }, [query.error, refresh])
  return query
}

export function useCreateApplication() {
  return useApplicationWrite(createApplication)
}

export function useCorrectApplicationInput() {
  return useApplicationWrite(correctApplicationInput)
}

function useApplicationWrite<Input, Result>(mutationFn: (input: Input) => Promise<Result>) {
  const { user, refresh } = useSession()
  const client = useQueryClient()
  return useMutation({
    mutationFn,
    gcTime: 0,
    retry: false,
    onSuccess: async () => {
      // Uma consulta anterior à gravação pode terminar sem a nova aplicação.
      const filter = { queryKey: applicationsKey(user?.id) }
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
