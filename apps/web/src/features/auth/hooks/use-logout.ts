import { useMutation, useQueryClient } from '@tanstack/react-query'
import { logout } from '../api/logout'
import { clearSession } from '../session-cache'

export function useLogout() {
  const client = useQueryClient()
  const { mutateAsync } = useMutation({
    mutationFn: logout,
    onSuccess: () => clearSession(client),
  })
  return mutateAsync
}
