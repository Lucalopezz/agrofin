import { useId } from 'react'
import type { ChartValue } from '../types'

const percent = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 1 })

type Props = {
  label: string
  values: ChartValue[]
  total: number
  format: (value: number) => string
}

export function ReportDonutChart({ label, values, total, format }: Props) {
  const titleId = useId()
  const stops: string[] = []
  let boundary = 0
  for (const { value, tone } of values) {
    if (value <= 0) continue
    // O CSS recebe as proporções originais. Arredondar antes faria fatias
    // pequenas sumirem ou deixaria um espaço vazio no fim do círculo.
    const start = boundary
    boundary += value
    const color = `var(--report-chart-${tone})`
    stops.push(`${color} ${start / total}turn, ${color} ${boundary / total}turn`)
  }
  const background = stops.length > 0 ? `conic-gradient(${stops.join(', ')})` : undefined

  return (
    <figure className="report-figure" aria-labelledby={titleId}>
      <figcaption id={titleId}>{label}</figcaption>
      <div className="report-donut">
        <div className="report-donut-ring" style={{ background }}>
          <div className="report-donut-total">
            <strong>{format(total)}</strong>
            <span>Caixas vendidas</span>
          </div>
        </div>
        <dl className="report-donut-labels">
          {values.map(({ label, value, tone }) => {
            const share = total > 0 ? value / total : 0
            return (
              <div key={label}>
                <dt><i className="report-chart-key" data-tone={tone} aria-hidden="true" />{label}</dt>
                <dd>
                  <strong>{format(value)}</strong>
                  <span>{share > 0 && share < 0.001 ? '<0,1%' : percent.format(share)}</span>
                </dd>
              </div>
            )
          })}
        </dl>
      </div>
    </figure>
  )
}
