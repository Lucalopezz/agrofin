import { useRef, useState } from 'react'
import { Package } from 'lucide-react'
import { Feedback, SectionCard } from '@/features/painel/components/page-ui'
import { Button } from '@/shared/components/ui/button'
import { useProducts } from '../hooks/use-products'

import { PurchaseForm } from './purchase-form'

export function ProductList() {
  const [buying, setBuying] = useState<string | null>(null)
  const [notice, setNotice] = useState('')
  const opener = useRef<HTMLButtonElement | null>(null)
  const query = useProducts()
  const products = query.data ?? []
  const pendingCount = products.filter((product) => product.stock_control_state === 'pending').length

  return (
    <SectionCard
      title="Produtos cadastrados"
      action={
        <Button variant="outline" disabled={query.isFetching} onClick={() => void query.refetch()}>
          Atualizar lista
        </Button>
      }
    >
      {notice && <Feedback>{notice}</Feedback>}
      {query.isPending && <p role="status">Carregando insumos...</p>}
      {query.isError && <p role="alert">Não foi possível carregar a lista de insumos.</p>}
      {query.isSuccess && products.length === 0 && <p>Nenhum insumo cadastrado.</p>}
      {products.length > 0 && (
        <p className="inventory-count">
          {products.length} {products.length === 1 ? 'insumo' : 'insumos'}
          <span>·</span>
          {pendingCount} {pendingCount === 1 ? 'estoque a conferir' : 'estoques a conferir'}
        </p>
      )}
      <div className="inventory-list">
        {products.map((product) => (
          <article className="inventory-row" key={product.id}>
            <span className="inventory-product-icon"><Package size={18} aria-hidden="true" /></span>
            <div className="inventory-product">
              <strong>{product.name}</strong>
              <small>
                {product.category === 'fertilizante' ? 'Fertilizante' : 'Defensivo'} · {product.default_unit}
              </small>
              {product.notes && <small>{product.notes}</small>}
            </div>
            <div className="inventory-stock">
              <strong>
                {product.stock_control_state === 'pending' ? 'Estoque a conferir' : 'Estoque acompanhado'}
              </strong>
              <Button
                type="button"
                variant="outline"
                disabled={buying !== null && buying !== product.id}
                aria-expanded={buying === product.id}
                aria-label={`Registrar compra de ${product.name}`}
                onClick={event => {
                  opener.current = event.currentTarget
                  setNotice('')
                  setBuying(product.id)
                }}
              >
                Registrar compra
              </Button>
            </div>
            {buying === product.id && (
              <div className="col-span-full min-w-0 pb-3">
                <PurchaseForm
                  product={product}
                  onClose={message => {
                    setBuying(null)
                    setNotice(message ?? '')
                    opener.current?.focus()
                  }}
                />
              </div>
            )}
          </article>
        ))}
      </div>
    </SectionCard>
  )
}
