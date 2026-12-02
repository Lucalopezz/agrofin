import { useId, type ComponentProps } from 'react'

type AuthFieldProps = ComponentProps<'input'> & {
  label: string
  hint?: string
  error?: string
}

export function AuthField({ label, hint, error, ...inputProps }: AuthFieldProps) {
  const id = useId()
  const hintId = hint ? `${id}-hint` : undefined
  const errorId = error ? `${id}-error` : undefined

  return (
    <div className="auth-field">
      <label htmlFor={id}>{label}</label>
      <input
        {...inputProps}
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={[errorId, hintId].filter(Boolean).join(' ') || undefined}
      />
      {hint && <small id={hintId} className="auth-field-hint">{hint}</small>}
      {error && <small id={errorId} className="auth-error">{error}</small>}
    </div>
  )
}
