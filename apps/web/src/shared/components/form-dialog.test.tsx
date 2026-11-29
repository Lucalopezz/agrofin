import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { useState } from 'react'
import { FormDialog } from './form-dialog'

function Example() {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  return (
    <>
      <button onClick={() => setOpen(true)}>Abrir formulário</button>
      {open && (
        <FormDialog title="Dados da venda" busy={busy} onClose={() => setOpen(false)}>
          <button onClick={() => setBusy(true)}>Simular salvamento</button>
          <button onClick={() => setBusy(false)}>Concluir salvamento</button>
        </FormDialog>
      )}
    </>
  )
}

it('mantém o diálogo aberto durante o salvamento e devolve o foco ao fechar', () => {
  render(<Example />)
  const opener = screen.getByRole('button', { name: 'Abrir formulário' })
  opener.focus()
  fireEvent.click(opener)
  const dialog = screen.getByRole('dialog', { name: 'Dados da venda' })
  expect(screen.getByRole('heading', { name: 'Dados da venda' })).toHaveFocus()
  fireEvent.click(screen.getByRole('button', { name: 'Simular salvamento' }))
  expect(screen.getByRole('button', { name: 'Fechar' })).toBeDisabled()
  fireEvent(dialog, new Event('cancel', { cancelable: true }))
  expect(dialog).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: 'Concluir salvamento' }))
  fireEvent(dialog, new Event('cancel', { cancelable: true }))
  expect(dialog).not.toBeInTheDocument()
  expect(opener).toHaveFocus()
})
