import { useRef, useState } from 'react'
import { Package } from 'lucide-react'
import { Feedback, SectionCard } from '@/features/painel/components/page-ui'
import { Button } from '@/shared/components/ui/button'
import { useProducts } from '../hooks/use-products'
import { formatQuantity } from '../lib/quantity'
import { OpeningStockForm } from './opening-stock-form'
import { PurchaseForm } from './purchase-form'
import { StockAdjustmentForm } from './stock-adjustment-form'

const productForms = {
  opening: OpeningStockForm,
  purchase: PurchaseForm,
  adjustment: StockAdjustmentForm,
}

type ProductAction = keyof typeof productForms

export function ProductList() {
  const [activeForm, setActiveForm] = useState<{ id: string; action: ProductAction } | null>(null)
  const [notice, setNotice] = useState('')
  const opener = useRef<HTMLButtonElement | null>(null)
  const stockLabel = useRef<HTMLElement | null>(null)
  const query = useProducts()
  const products = query.data ?? []
  const pendingCount = products.filter((product) => product.stock_control_state === 'pending').length

  function openForm(id: string, action: ProductAction, button: HTMLButtonElement) {
    opener.current = button
    setNotice('')
    setActiveForm({ id, action })
  }

  function closeForm(message?: string) {
    // O botão de conferência sai da lista quando a API devolve o estado acompanhado.
    const focusTarget = message && activeForm?.action === 'opening' ? stockLabel.current : opener.current
    focusTarget?.focus()
    setNotice(message ?? '')
    setActiveForm(null)
  }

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
        {products.map((product) => {
          const active = activeForm?.id === product.id ? activeForm.action : undefined
          const Form = active ? productForms[active] : null
          const pending = product.stock_control_state === 'pending'
          const balance = product.stock_balance
          const recordedStock = balance == null
            ? 'Estoque acompanhado'
            : `Saldo registrado: ${formatQuantity(balance)} ${product.default_unit}`

          return (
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
                <strong ref={active ? stockLabel : undefined} tabIndex={-1}>
                  {pending ? 'Estoque a conferir' : recordedStock}
                </strong>
                <div className="inventory-actions">
                  {pending && (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={activeForm !== null && active !== 'opening'}
                      aria-expanded={active === 'opening'}
                      aria-label={`Conferir estoque de ${product.name}`}
                      onClick={(event) => openForm(product.id, 'opening', event.currentTarget)}
                    >
                      Conferir estoque
                    </Button>
                  )}
                  {!pending && (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={activeForm !== null && active !== 'adjustment'}
                      aria-expanded={active === 'adjustment'}
                      aria-label={`Ajustar estoque de ${product.name}`}
                      onClick={(event) => openForm(product.id, 'adjustment', event.currentTarget)}
                    >
                      Ajustar estoque
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    disabled={activeForm !== null && active !== 'purchase'}
                    aria-expanded={active === 'purchase'}
                    aria-label={`Registrar compra de ${product.name}`}
                    onClick={(event) => openForm(product.id, 'purchase', event.currentTarget)}
                  >
                    Registrar compra
                  </Button>
                </div>
              </div>
              {Form && (
                <div className="col-span-full min-w-0 pb-3">
                  <Form product={product} onClose={closeForm} />
                </div>
              )}
            </article>
          )
        })}
      </div>
    </SectionCard>
  )
}
