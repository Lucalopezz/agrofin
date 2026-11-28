import { useRef, useState } from 'react'
import { Plus } from 'lucide-react'
import { Feedback, PageHeading, SectionCard } from '@/features/painel/components/page-ui'
import { Button } from '@/shared/components/ui/button'
import { ProductForm } from '../components/product-form'
import { ProductList } from '../components/product-list'

export function InsumosPage() {
  const [showForm, setShowForm] = useState(false)
  const [saved, setSaved] = useState(false)
  const newButton = useRef<HTMLButtonElement>(null)

  function closeForm() {
    setShowForm(false)
    newButton.current?.focus()
  }

  return (
    <>
      <PageHeading
        eyebrow="Manejo"
        title="Insumos"
        description="Consulte e cadastre os produtos do pomar."
        action={
          <Button
            ref={newButton}
            aria-expanded={showForm}
            onClick={() => {
              setSaved(false)
              setShowForm(true)
            }}
          >
            <Plus size={16} aria-hidden="true" /> Novo insumo
          </Button>
        }
      />
      {saved && <Feedback>Insumo cadastrado. Estoque a conferir.</Feedback>}
      {showForm && (
        <SectionCard title="Novo insumo">
          <ProductForm
            onSaved={() => {
              closeForm()
              setSaved(true)
            }}
            onCancel={closeForm}
          />
        </SectionCard>
      )}
      <ProductList />
    </>
  )
}
