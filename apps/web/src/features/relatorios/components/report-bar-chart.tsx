import { useId, type CSSProperties } from 'react'
import type { ChartValue } from '../types'

const axisNumber = new Intl.NumberFormat('pt-BR', {
  notation: 'compact',
  maximumFractionDigits: 2,
})
const axisMoney = new Intl.NumberFormat('pt-BR', {
  currency: 'BRL',
  style: 'currency',
  notation: 'compact',
  maximumFractionDigits: 2,
})
const tickPositions = [3, 2, 1, 0]
const axisMultipliers = [1, 2, 3, 5]

function axisStep(maximum: number) {
  // Usa intervalos inteiros na unidade original (caixas ou centavos).
  const target = Math.max(1, Math.ceil(maximum / 3))
  const magnitude = 10 ** Math.floor(Math.log10(target))
  const multiplier = axisMultipliers.find((step) => step * magnitude >= target) ?? 10
  return multiplier * magnitude
}

type Props = {
  label: string
  values: ChartValue[]
  format: (value: number) => string
  emptyMessage: string
  currency?: boolean
}

export function ReportBarChart({ label, values, format, emptyMessage, currency }: Props) {
  const titleId = useId()
  const maximum = Math.max(0, ...values.map(({ value }) => value))
  const step = axisStep(maximum)
  const columns = { '--report-columns-count': values.length } as CSSProperties

  return (
    <figure className="report-figure" aria-labelledby={titleId} style={columns}>
      <figcaption id={titleId}>{label}</figcaption>
      {maximum > 0 ? (
        <div className="report-column-plot" aria-hidden="true">
          <div className="report-column-grid">
            {tickPositions.map((position) => (
              <div key={position}>
                <span>{currency ? axisMoney.format(position * step / 100) : axisNumber.format(position * step)}</span>
              </div>
            ))}
          </div>
          <div className="report-columns">
            {values.map(({ label, value, tone }) => (
              <div
                key={label}
                className="report-column"
                style={{ blockSize: `${(value / (3 * step)) * 100}%` }}
                data-tone={tone}
              />
            ))}
          </div>
        </div>
      ) : (
        <p className="report-chart-empty">{emptyMessage}</p>
      )}
      <dl className="report-column-labels">
        {values.map(({ label, value, tone }) => (
          <div key={label}>
            <dt><i className="report-chart-key" data-tone={tone} aria-hidden="true" />{label}</dt>
            <dd>{format(value)}</dd>
          </div>
        ))}
      </dl>
    </figure>
  )
}
