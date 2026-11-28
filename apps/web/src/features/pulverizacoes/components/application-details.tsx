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
      {application.notes && <p className="spray-notes">{application.notes}</p>}
    </>
  )
}
