import { useId, useState, type ReactNode } from 'react'
import { money } from '@/features/colheita/lib/rates'
import { SectionCard } from '@/features/painel/components/page-ui'
import { sentenceCase } from '@/features/painel/lib/sentence-case'
import { Button } from '@/shared/components/ui/button'
import { saleLabels, saleTypes, type SaleType } from '@/features/vendas/types'
import type { ChartValue, PeriodSummary } from '../types'
import { ReportBarChart } from './report-bar-chart'
import { ReportDonutChart } from './report-donut-chart'
import {
  DailyWorkDetails, ExpenseDetails, HarvestDetails, PaymentDetails,
  ReceiptDetails, SoldDetails,
} from './report-details'

const saleTones: Record<SaleType, ChartValue['tone']> = {
  exportacao: 'green',
  mercado: 'gold',
  moagem: 'purple',
}

function count(value: number) {
  return value.toLocaleString('pt-BR')
}

function Total({ label, value }: { label: string; value: string }) {
  return <div><dt>{label}</dt><dd>{value}</dd></div>
}

function DetailToggle({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  return (
    <div className="report-disclosure">
      <Button type="button" variant="outline" aria-expanded={open} aria-controls={id}
        onClick={() => setOpen(!open)}>
        {open ? 'Ocultar' : 'Ver'} {label}
      </Button>
      <div id={id} hidden={!open}>{open && children}</div>
    </div>
  )
}

export function ReportSections({ summary }: { summary: PeriodSummary }) {
  const { harvest, sales, payroll, cash, time_zone: timeZone } = summary
  const empty = harvest.total_boxes === 0 && sales.total_boxes === 0 &&
    payroll.due_amount_cents === 0 && payroll.paid_amount_cents === 0 &&
    cash.received_amount_cents === 0 && cash.paid_expenses_amount_cents === 0

  return (
    <div className="report-sections">
      {empty && <p role="status">Nenhum lançamento neste período.</p>}
      <SectionCard title="Colheita">
        <dl className="report-values report-section-total">
          <Total label="Caixas colhidas" value={count(harvest.total_boxes)} />
        </dl>
        <ReportBarChart
          label="Colheita por tipo de caixa"
          format={count}
          emptyMessage="Sem caixas colhidas no período."
          values={[
            { label: 'Caixas normais', value: harvest.normal_boxes, tone: 'green' },
            { label: 'Caixas de moagem', value: harvest.milling_boxes, tone: 'purple' },
          ]}
        />
        <DetailToggle label="caixas por funcionário e lançamentos">
          {harvest.by_employee.length > 0 && (
            <ul className="report-list">
              {harvest.by_employee.map((person) => (
                <li key={person.employee_id}>
                  <strong>{person.employee_name}</strong>
                  <span>Normais · {count(person.normal_boxes)} | Moagem · {count(person.milling_boxes)}</span>
                </li>
              ))}
            </ul>
          )}
          <HarvestDetails summary={summary} />
        </DetailToggle>
      </SectionCard>

      <SectionCard title="Vendas">
        <ReportDonutChart
          label="Vendas por tipo de caixa"
          format={count}
          total={sales.total_boxes}
          values={saleTypes.map((type) => ({
            label: saleLabels[type],
            value: sales.boxes_by_type[type],
            tone: saleTones[type],
          }))}
        />
        <dl className="report-values">
          <Total label="Valor bruto vendido" value={money(sales.gross_amount_cents)} />
          <Total label="Descontos" value={money(sales.discount_amount_cents)} />
          <Total label="Valor líquido vendido" value={money(sales.net_amount_cents)} />
          <Total label="Preço médio líquido por caixa" value={sales.average_net_price_cents === null
            ? 'Sem vendas no período'
            : money(sales.average_net_price_cents)} />
        </dl>
        <DetailToggle label="vendas e descontos"><SoldDetails period={summary} /></DetailToggle>
      </SectionCard>

      <SectionCard title="Equipe">
        <ReportBarChart
          label="Valores devidos e pagos à equipe"
          format={money}
          emptyMessage="Sem valores devidos ou pagos no período."
          currency
          values={[
            { label: 'Devido pelo trabalho', value: payroll.due_amount_cents, tone: 'gold' },
            { label: 'Pago no período', value: payroll.paid_amount_cents, tone: 'teal' },
          ]}
        />
        <p className="report-note">O valor devido segue a data do trabalho. O valor pago segue a data do pagamento.</p>
        <DetailToggle label="valores devidos por funcionário">
          {payroll.by_employee.length > 0 && (
            <ul className="report-list">
              {payroll.by_employee.map((person) => (
                <li key={person.employee_id}>
                  <strong>{person.employee_name} · {money(person.due_amount_cents)}</strong>
                  <span>Colheita · {money(person.harvest_amount_cents)}</span>
                  <span>Diárias · {money(person.daily_work_amount_cents)}</span>
                </li>
              ))}
            </ul>
          )}
          <HarvestDetails summary={summary} />
          <DailyWorkDetails period={summary} />
        </DetailToggle>
        <DetailToggle label="pagamentos à equipe"><PaymentDetails period={summary} timeZone={timeZone} /></DetailToggle>
      </SectionCard>

      <SectionCard title="Caixa">
        <ReportBarChart
          label="Entradas e saídas do caixa"
          format={money}
          emptyMessage="Sem entradas ou saídas no período."
          currency
          values={[
            { label: 'Valor recebido', value: cash.received_amount_cents, tone: 'green' },
            { label: 'Pagamentos à equipe', value: payroll.paid_amount_cents, tone: 'teal' },
            { label: 'Despesas pagas', value: cash.paid_expenses_amount_cents, tone: 'gold' },
          ]}
        />
        <dl className="report-values">
          {Object.entries(cash.paid_expenses_by_category).map(([category, amount]) => (
            <Total key={category} label={sentenceCase(category)} value={money(amount)} />
          ))}
        </dl>
        <dl className="report-balance" data-negative={cash.balance_amount_cents < 0}>
          <Total label="Saldo de caixa do período" value={money(cash.balance_amount_cents)} />
        </dl>
        <p className="report-note">Recebimentos menos pagamentos à equipe e despesas pagas no período.</p>
        <DetailToggle label="recebimentos"><ReceiptDetails period={summary} timeZone={timeZone} /></DetailToggle>
        <DetailToggle label="despesas pagas"><ExpenseDetails period={summary} /></DetailToggle>
        <DetailToggle label="lançamentos do saldo de caixa">
          <ReceiptDetails period={summary} timeZone={timeZone} />
          <PaymentDetails period={summary} timeZone={timeZone} />
          <ExpenseDetails period={summary} />
        </DetailToggle>
      </SectionCard>
    </div>
  )
}
