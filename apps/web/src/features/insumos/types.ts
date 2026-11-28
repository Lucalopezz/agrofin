export type ProductInput = {
  name: string
  category: 'fertilizante' | 'defensivo'
  default_unit: string
  notes?: string
}

export type Product = ProductInput & {
  id: string
  stock_control_state: 'pending' | 'tracked'
}
