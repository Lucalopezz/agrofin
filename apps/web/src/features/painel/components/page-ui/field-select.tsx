import type { SelectHTMLAttributes } from 'react'

export function FieldSelect(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className="form-control" {...props} />
}
