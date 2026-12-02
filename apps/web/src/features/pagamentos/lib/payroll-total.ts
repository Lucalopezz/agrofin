import { money } from '@/shared/lib/money'
import type { EmployeePayroll } from '../types'

type TotalField = 'due_amount_cents' | 'paid_amount_cents' | 'remaining_amount_cents'

export function payrollTotal(employees: readonly EmployeePayroll[], field: TotalField) {
  // Cada valor da API precisa ser exato antes da conversão. A soma, por sua
  // vez, pode ultrapassar a faixa segura do JavaScript sem perder centavos.
  let sum = 0n
  for (const employee of employees) {
    const cents = employee[field]
    if (!Number.isSafeInteger(cents)) return 'Valor fora do limite de exibição'
    sum += BigInt(cents)
  }
  return money(sum)
}
