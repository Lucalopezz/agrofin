import { useEffect, useRef } from 'react'
import { AccountAccessSettings } from '../components/account-access-settings'
import { PasswordSettingsForm } from '../components/password-settings-form'
import { ProfileSettingsForm } from '../components/profile-settings-form'
import { useAccountActions, type SessionEnd } from '../hooks/use-account-actions'
import type { User } from '../types'

type Props = {
  user: User
  onSessionEnded: (reason: SessionEnd) => void
}

export function AccountSettingsPage({ user, onSessionEnded }: Props) {
  const heading = useRef<HTMLHeadingElement>(null)
  const { saveName, changePassword, logout, deactivate, pending, failure } = useAccountActions(onSessionEnded)
  const disabled = pending !== null

  useEffect(() => {
    // Na navegação por hash, leva o foco ao título da nova tela.
    heading.current?.focus()
  }, [])

  return (
    <div className="account-settings">
      <header className="page-heading">
        <h1 ref={heading} tabIndex={-1}>Configurações da conta</h1>
      </header>
      <div className="account-settings-grid">
        <ProfileSettingsForm
          user={user}
          disabled={disabled}
          saving={pending === 'profile'}
          error={failure?.action === 'profile' ? failure.message : undefined}
          onSave={saveName}
        />
        <PasswordSettingsForm
          disabled={disabled}
          saving={pending === 'password'}
          error={failure?.action === 'password' ? failure.message : undefined}
          onChangePassword={changePassword}
        />
        <AccountAccessSettings
          disabled={disabled}
          leaving={pending === 'logout'}
          deactivating={pending === 'deactivate'}
          logoutError={failure?.action === 'logout' ? failure.message : undefined}
          deactivateError={failure?.action === 'deactivate' ? failure.message : undefined}
          onLogout={logout}
          onDeactivate={deactivate}
        />
      </div>
    </div>
  )
}
