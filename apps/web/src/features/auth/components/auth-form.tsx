import { useEffect, useRef, useState, type FormEvent } from 'react'
import { AuthField } from '@/features/auth/components/auth-field'
import { useRegister } from '@/features/auth/hooks/use-register'
import {
  authFieldErrors,
  loginForm,
  registrationForm,
  type AuthFieldName,
} from '@/features/auth/lib/form-validation'
import { authRequestFeedback } from '@/features/auth/lib/request-feedback'
import { useSession } from '@/features/auth/session-context'

type AuthFormProps = {
  mode: 'login' | 'register'
  onRegistered: () => void
  onLogin: () => void
}

type FormFeedback = ReturnType<typeof authRequestFeedback> & { focus?: boolean }

export function AuthForm({ mode, onRegistered, onLogin }: AuthFormProps) {
  const { login } = useSession()
  const register = useRegister()
  const formRef = useRef<HTMLFormElement>(null)
  const alertRef = useRef<HTMLParagraphElement>(null)
  const [values, setValues] = useState({ name: '', loginName: '', password: '', confirmation: '' })
  const [feedback, setFeedback] = useState<FormFeedback | null>(null)
  const [busy, setBusy] = useState(false)
  const registering = mode === 'register'
  const errors = feedback?.fields

  useEffect(() => {
    // O foco só muda depois que o erro está no DOM e o campo voltou a aceitar edição.
    if (!feedback?.focus || busy) return
    const first = formRef.current?.querySelector<HTMLInputElement>('input[aria-invalid="true"]')
    const target = first ?? alertRef.current
    target?.focus()
  }, [feedback, busy])

  function edit(field: AuthFieldName, value: string) {
    setValues((previous) => ({ ...previous, [field]: value }))
    // Mantenha os erros dos outros campos visíveis sem mover o foco durante a digitação.
    setFeedback((previous) => {
      if (!previous?.fields) return null
      const fields = { ...previous.fields }
      delete fields[field]
      if (field === 'password') delete fields.confirmation
      return Object.keys(fields).length ? { fields } : null
    })
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return

    const parsed = registering ? registrationForm.safeParse(values) : loginForm.safeParse(values)
    if (!parsed.success) {
      setFeedback({ fields: authFieldErrors(parsed.error.issues), focus: true })
      return
    }

    setFeedback(null)
    setBusy(true)
    const { loginName, password } = parsed.data
    const credentials = { login_name: loginName, password }

    try {
      if ('name' in parsed.data && typeof parsed.data.name === 'string') {
        await register({ name: parsed.data.name, ...credentials })
        onRegistered()
      } else {
        await login(credentials)
        onLogin()
      }
    } catch (error) {
      setFeedback({ ...authRequestFeedback(error, registering), focus: true })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form ref={formRef} onSubmit={submit} noValidate aria-busy={busy}>
      {registering && (
        <AuthField
          name="name"
          label="Nome"
          autoComplete="name"
          required
          readOnly={busy}
          value={values.name}
          error={errors?.name}
          onChange={(e) => edit('name', e.target.value)}
        />
      )}
      <AuthField
        name="loginName"
        label="Nome de acesso"
        autoComplete="username"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        required
        readOnly={busy}
        hint={registering
          ? 'Use de 3 a 64 caracteres. Comece com uma letra sem acento ou um número.'
          : undefined}
        value={values.loginName}
        error={errors?.loginName}
        onChange={(e) => edit('loginName', e.target.value)}
      />
      <AuthField
        name="password"
        label="Senha"
        type="password"
        autoComplete={registering ? 'new-password' : 'current-password'}
        required
        readOnly={busy}
        hint={registering ? 'Use de 6 a 128 caracteres.' : undefined}
        value={values.password}
        error={errors?.password}
        onChange={(e) => edit('password', e.target.value)}
      />
      {registering && (
        <AuthField
          name="confirmation"
          label="Confirmar senha"
          type="password"
          autoComplete="new-password"
          required
          readOnly={busy}
          value={values.confirmation}
          error={errors?.confirmation}
          onChange={(e) => edit('confirmation', e.target.value)}
        />
      )}
      {feedback && (
        <p ref={alertRef} className="auth-error auth-form-feedback" role="alert" tabIndex={-1}>
          {feedback.message ?? 'Confira os campos destacados para continuar.'}
        </p>
      )}
      <button className="auth-submit" disabled={busy} type="submit">
        {registering ? (busy ? 'Criando conta...' : 'Criar conta') : (busy ? 'Entrando...' : 'Entrar')}
      </button>
    </form>
  )
}
