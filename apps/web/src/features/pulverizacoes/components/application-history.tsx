import { Button } from '@/shared/components/ui/button'
import { displayDate, monthPeriod } from '@/shared/lib/period'
import { useApplications } from '../hooks/use-applications'
import { ApplicationDetails } from './application-details'

export function ApplicationHistory({ month }: { month: string }) {
  const applications = useApplications(monthPeriod(month))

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
      {applications.data.map((application) => (
        <article className="mobile-record" key={application.id}>
          <div>
            <strong>{displayDate(application.applied_at)}</strong>
            <ApplicationDetails application={application} />
          </div>
        </article>
      ))}
    </div>
  )
}
