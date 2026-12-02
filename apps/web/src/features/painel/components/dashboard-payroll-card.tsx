import { Wallet } from 'lucide-react'
import { usePayroll } from '@/features/pagamentos/hooks/use-payroll'
import { payrollTotal } from '@/features/pagamentos/lib/payroll-total'
import { Button } from '@/shared/components/ui/button'
import type { Period } from '@/shared/lib/period'
import { MetricCard } from './page-ui'

export function DashboardPayrollCard({ period }: { period: Period }) {
  // A folha vincula a baixa à semana trabalhada. O relatório de caixa
  // considera a data em que o pagamento saiu e pode mostrar outro valor.
  const query = usePayroll(period)
  const employees = query.isSuccess ? query.data.employees : undefined

  return (
    <MetricCard
      label="Devido à equipe"
      hint="Caixas e diárias da semana"
      value={employees && payrollTotal(employees, 'due_amount_cents')}
      icon={Wallet}
      tone="orange"
    >
      {employees && (
        <dl className="dashboard-payroll-totals">
          <div>
            <dt>Já pago</dt>
            <dd>{payrollTotal(employees, 'paid_amount_cents')}</dd>
          </div>
          <div>
            <dt>Falta pagar</dt>
            <dd>{payrollTotal(employees, 'remaining_amount_cents')}</dd>
          </div>
        </dl>
      )}
      {query.isPending && <p role="status">Carregando pagamentos da equipe…</p>}
      {query.isError && (
        <div className="dashboard-payroll-error" role="alert">
          <p>Não foi possível carregar os pagamentos da equipe.</p>
          <Button variant="outline" onClick={() => void query.refetch()}>Tentar novamente</Button>
        </div>
      )}
    </MetricCard>
  )
}
