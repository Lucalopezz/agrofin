import { useState, type FormEvent } from 'react'
import { Button } from '@/shared/components/ui/button'
import type { User } from '../types'

type Props = {
  user: User
  disabled: boolean
  saving: boolean
  error?: string
  onSave: (name: string) => Promise<boolean>
}

export function ProfileSettingsForm({ user, disabled, saving, error, onSave }: Props) {
  const [draft, setDraft] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const name = draft ?? user.name
  const nextName = name.trim()
  const canSave = nextName.length > 0 && nextName !== user.name

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (disabled || !canSave) return
    if (await onSave(nextName)) {
      // O nome confirmado pelo servidor pode ter sido normalizado.
      setDraft(null)
      setSaved(true)
    }
  }

  return (
    <section className="section-card" aria-labelledby="account-profile-heading">
      <header className="section-heading">
        <h2 id="account-profile-heading">Perfil</h2>
      </header>
      <form className="demo-form account-settings-form" onSubmit={submit}>
        <label className="form-field">
          Nome de exibição
          <input
            className="form-control"
            autoComplete="name"
            required
            disabled={disabled}
            value={name}
            onChange={(event) => {
              setDraft(event.target.value)
              setSaved(false)
            }}
          />
        </label>
        <div className="form-field">
          <label htmlFor="account-login-name">Nome de acesso</label>
          <input
            id="account-login-name"
            className="form-control"
            name="username"
            autoComplete="username"
            readOnly
            value={user.login_name}
            aria-describedby="account-login-name-hint"
          />
          <small id="account-login-name-hint">Use este nome para entrar na sua conta.</small>
        </div>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <div className="form-actions account-settings-actions">
          <Button type="submit" disabled={disabled || !canSave}>
            {saving ? 'Salvando...' : 'Salvar nome'}
          </Button>
          {saved && <span className="account-settings-saved" role="status">Nome atualizado.</span>}
        </div>
      </form>
    </section>
  )
}
