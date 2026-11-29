import { useRef, useState } from 'react'
import { Feedback } from '@/features/painel/components/page-ui'
import { Button } from '@/shared/components/ui/button'
import { displayDate, monthPeriod } from '@/shared/lib/period'
import { useApplications } from '../hooks/use-applications'
import { ApplicationDetails } from './application-details'
import { InputCorrectionForm } from './input-correction-form'

export function ApplicationHistory({ month }: { month: string }) {
  const applications = useApplications(monthPeriod(month))
  const [editing, setEditing] = useState<{ applicationId: string; productId: string }>()
  const [notice, setNotice] = useState('')
  const opener = useRef<HTMLButtonElement>(null)

  if (applications.isPending) return <p role="status">Carregando aplicações...</p>
  if (applications.isError) {
    return (
      <div>
        <p role="alert">Não foi possível carregar as aplicações.</p>
        <Button variant="outline" onClick={() => void applications.refetch()}>Atualizar histórico</Button>
      </div>
    )
  }
  if (applications.data.length === 0) return <p>Nenhuma aplicação neste mês.</p>

  return (
    <div className="table-mobile-list spray-history-list">
      {notice && <Feedback>{notice}</Feedback>}
      {applications.data.map((application) => (
        <article className="mobile-record" key={application.id}>
          <div>
            <strong>{displayDate(application.applied_at)}</strong>
            <ApplicationDetails
              application={application}
              renderInputAction={(item) => {
                const active = editing?.applicationId === application.id && editing.productId === item.product_id
                return (
                  <div className="my-2">
                    <Button
                      type="button"
                      variant="outline"
                      aria-label={`Corrigir quantidade de ${item.product_name} em ${displayDate(application.applied_at)}`}
                      aria-expanded={active}
                      disabled={editing !== undefined && !active}
                      onClick={(event) => {
                        opener.current = event.currentTarget
                        setNotice('')
                        setEditing({ applicationId: application.id, productId: item.product_id })
                      }}
                    >
                      Corrigir quantidade
                    </Button>
                    {active && (
                      <InputCorrectionForm
                        applicationId={application.id}
                        item={item}
                        onClose={(saved) => {
                          setEditing(undefined)
                          setNotice(saved ? `Quantidade de ${item.product_name} corrigida.` : '')
                          opener.current?.focus()
                        }}
                      />
                    )}
                  </div>
                )
              }}
            />
          </div>
        </article>
      ))}
    </div>
  )
}
