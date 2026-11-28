import { Package } from 'lucide-react'
import { SectionCard } from '@/features/painel/components/page-ui'
import { Button } from '@/shared/components/ui/button'
import { useProducts } from '../hooks/use-products'

export function ProductList() {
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
            </div>
          </article>
        ))}
      </div>
    </SectionCard>
  )
}
