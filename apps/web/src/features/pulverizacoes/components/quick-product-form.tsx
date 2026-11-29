import { useState } from 'react'
import { OpeningStockForm } from '@/features/insumos/components/opening-stock-form'
import { ProductForm } from '@/features/insumos/components/product-form'
import type { Product } from '@/features/insumos/types'

type Props = {
  applicationDate?: string
  onDone: (product?: Product) => void
}

export function QuickProductForm({ applicationDate, onDone }: Props) {
  const [product, setProduct] = useState<Product>()

  return (
    <div className="quick-add-form">
      {product ? (
        // O insumo já tem ID. Uma falha no saldo mantém esta etapa aberta para tentar só a conferência.
        <OpeningStockForm
          product={product}
          initialDate={applicationDate}
          cancelLabel="Deixar estoque a conferir"
          onClose={() => onDone(product)}
        />
      ) : (
        <ProductForm onSaved={setProduct} onCancel={() => onDone()} />
      )}
    </div>
  )
}
