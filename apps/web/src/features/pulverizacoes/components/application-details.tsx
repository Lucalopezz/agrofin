import { moonLabels } from '@/features/calendario/lib/moon-phases'
import type { Application } from '../api/applications'

function displayQuantity(value: string) {
  const [whole, fraction = ''] = value.split('.')
  const decimals = fraction.replace(/0+$/, '')
  return decimals ? `${whole},${decimals}` : whole
}

export function ApplicationDetails({ application }: { application: Application }) {
  return (
    <>
      <ul className="spray-products">
        {application.inputs.map((item) => (
          <li key={item.product_id}>
            {item.product_name} · {displayQuantity(item.quantity)} {item.unit}
          </li>
        ))}
      </ul>
      {application.moon_phase && <p className="spray-notes">Fase da Lua: {moonLabels[application.moon_phase]}</p>}
      {application.notes && <p className="spray-notes">{application.notes}</p>}
    </>
  )
}
