import { useState } from 'react'
import { LogOut, UserRoundX } from 'lucide-react'
import { FormDialog } from '@/shared/components/form-dialog'
import { Button } from '@/shared/components/ui/button'

type Props = {
  disabled: boolean
  leaving: boolean
  deactivating: boolean
  logoutError?: string
  deactivateError?: string
  onLogout: () => Promise<boolean>
  onDeactivate: () => Promise<boolean>
}

export function AccountAccessSettings({
  disabled,
  leaving,
  deactivating,
  logoutError,
  deactivateError,
  onLogout,
  onDeactivate,
}: Props) {
  const [confirming, setConfirming] = useState(false)

  return (
    <section className="section-card account-access-settings" aria-labelledby="account-access-heading">
      <header className="section-heading">
        <h2 id="account-access-heading">Acesso à conta</h2>
      </header>
      {logoutError && <p className="auth-error" role="alert">{logoutError}</p>}
      <div className="form-actions account-settings-actions">
        <Button type="button" variant="outline" disabled={disabled} onClick={() => void onLogout()}>
          <LogOut aria-hidden="true" /> {leaving ? 'Saindo...' : 'Sair da conta'}
        </Button>
        <Button type="button" variant="destructive" disabled={disabled} onClick={() => setConfirming(true)}>
          <UserRoundX aria-hidden="true" /> Desativar conta
        </Button>
      </div>
      {confirming && (
        <FormDialog title="Desativar conta" busy={deactivating} onClose={() => setConfirming(false)}>
          <p>
            Você sairá da conta em todos os dispositivos. Seus registros serão preservados.
            Para voltar a acessar, um operador precisará reativar a conta.
          </p>
          {deactivateError && <p className="auth-error" role="alert">{deactivateError}</p>}
          <div className="form-actions">
            <Button type="button" variant="outline" disabled={deactivating} onClick={() => setConfirming(false)}>
              Cancelar
            </Button>
            <Button type="button" variant="destructive" disabled={deactivating} onClick={() => void onDeactivate()}>
              {deactivating ? 'Desativando...' : 'Confirmar desativação'}
            </Button>
          </div>
        </FormDialog>
      )}
    </section>
  )
}
