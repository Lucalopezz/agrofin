import type { ReactNode } from 'react'
import { moonLabels } from '@/features/calendario/lib/moon-phases'
import { formatQuantity } from '@/features/insumos/lib/quantity'
import { displayDate, operationalDate } from '@/shared/lib/period'
import type { Application, ApplicationItem } from '../api/applications'

export function ApplicationDetails({ application, renderInputAction }: {
  application: Application
  renderInputAction?: (item: ApplicationItem) => ReactNode
}) {
  return (
    <>
      <ul className="spray-products">
        {application.inputs.map((item) => (
          <li key={item.product_id}>
            <div>{item.product_name} · {formatQuantity(item.quantity)} {item.unit}</div>
            {item.corrections && item.corrections.length > 0 && (
              <details>
                <summary>Histórico de correções</summary>
                <ul>
                  {item.corrections.map((correction, index) => (
                    <li key={`${correction.created_at}-${index}`}>
                      {displayDate(operationalDate(new Date(correction.created_at)))} ·{' '}
                      {formatQuantity(correction.previous_quantity)} {item.unit} para{' '}
                      {formatQuantity(correction.corrected_quantity)} {item.unit}
                    </li>
                  ))}
                </ul>
              </details>
            )}
            {renderInputAction?.(item)}
          </li>
        ))}
      </ul>
      {application.moon_phase && <p className="spray-notes">Fase da Lua: {moonLabels[application.moon_phase]}</p>}
      {application.notes && <p className="spray-notes">{application.notes}</p>}
    </>
  )
}
