import { apiRequest } from '@/shared/lib/api-client'
import type { User } from '../types'

export type PasswordChange = {
  current_password: string
  new_password: string
}

export async function updateProfileName(name: string) {
  const { user } = await apiRequest<{ user: User }>('/auth/me', {
    method: 'PATCH',
    body: JSON.stringify({ name }),
  })
  return user
}

export function changeAccountPassword(input: PasswordChange) {
  return apiRequest<void>('/auth/me/password', {
    method: 'PATCH',
    body: JSON.stringify(input),
  })
}

export async function deactivateAccount() {
  await apiRequest<{ active: false }>('/auth/me/status', {
    method: 'PATCH',
    body: JSON.stringify({ active: false }),
  })
}
