import { useState, type FormEvent } from 'react'
import { Button } from '@/shared/components/ui/button'
import type { PasswordChange } from '../api/account-settings'

type Props = {
  disabled: boolean
  saving: boolean
  error?: string
  onChangePassword: (input: PasswordChange) => Promise<boolean>
}

export function PasswordSettingsForm({ disabled, saving, error, onChangePassword }: Props) {
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [mismatch, setMismatch] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (disabled) return
    // A API normaliza as senhas em NFC, então a confirmação usa a mesma equivalência.
    if (newPassword.normalize('NFC') !== confirmation.normalize('NFC')) {
      setMismatch(true)
      return
    }
    setMismatch(false)
    await onChangePassword({ current_password: currentPassword, new_password: newPassword })
  }

  return (
    <section className="section-card" aria-labelledby="account-password-heading">
      <header className="section-heading">
        <div>
          <h2 id="account-password-heading">Senha</h2>
          <p>Ao trocar a senha, você sairá da conta em todos os dispositivos.</p>
        </div>
      </header>
      <form className="demo-form account-settings-form" onSubmit={submit}>
        <label className="form-field">
          Senha atual
          <input
            className="form-control"
            type="password"
            name="current-password"
            autoComplete="current-password"
            required
            disabled={disabled}
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
          />
        </label>
        <div className="form-field">
          <label htmlFor="account-new-password">Nova senha</label>
          <input
            id="account-new-password"
            className="form-control"
            type="password"
            name="new-password"
            autoComplete="new-password"
            required
            disabled={disabled}
            value={newPassword}
            aria-describedby="account-password-hint"
            onChange={(event) => {
              setNewPassword(event.target.value)
              setMismatch(false)
            }}
          />
          <small id="account-password-hint">Use de 6 a 128 caracteres.</small>
        </div>
        <label className="form-field">
          Confirmar nova senha
          <input
            className="form-control"
            type="password"
            name="confirm-password"
            autoComplete="new-password"
            required
            disabled={disabled}
            value={confirmation}
            aria-invalid={mismatch || undefined}
            aria-describedby={mismatch ? 'account-password-mismatch' : undefined}
            onChange={(event) => {
              setConfirmation(event.target.value)
              setMismatch(false)
            }}
          />
        </label>
        {mismatch ? (
          <p id="account-password-mismatch" className="auth-error" role="alert">As senhas não coincidem.</p>
        ) : error && <p className="auth-error" role="alert">{error}</p>}
        <div className="form-actions account-settings-actions">
          <Button type="submit" disabled={disabled}>
            {saving ? 'Trocando senha...' : 'Trocar senha'}
          </Button>
        </div>
      </form>
    </section>
  )
}
