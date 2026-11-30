type BarValue = {
  label: string
  value: number
  outflow?: boolean
}

type Props = {
  label: string
  values: BarValue[]
  format: (value: number) => string
}

export function ReportBarChart({ label, values, format }: Props) {
  // Cada grupo usa a própria escala para comparar apenas valores da mesma unidade.
  const maximum = Math.max(0, ...values.map(({ value }) => value))

  return (
    <dl className="report-values report-bar-chart" aria-label={label}>
      {values.map(({ label, value, outflow }) => {
        const percentage = maximum === 0 ? 0 : (value / maximum) * 100

        return (
          <div key={label}>
            <dt>{label}</dt>
            <dd>
              {format(value)}
              <span className="report-bar-track" aria-hidden="true">
                <span
                  className="report-bar-fill"
                  data-outflow={outflow}
                  style={{ inlineSize: `${percentage}%` }}
                />
              </span>
            </dd>
          </div>
        )
      })}
    </dl>
  )
}
