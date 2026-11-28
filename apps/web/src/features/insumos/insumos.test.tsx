import { fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { App } from '@/app/app'
import { SessionProvider } from '@/features/auth/session'
import { renderWithQuery } from '@/render-with-query'
import type { Product } from './types'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

function openProducts(handle: (request: RequestInit) => Response | Promise<Response>) {
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, options = {}) => {
    if (String(url) === '/api/v1/auth/me') return json({ user: { id: 'cliente', name: 'Cliente' } })
    expect(url).toBe('/api/v1/input-products')
    return handle(options)
  })
  window.history.replaceState(null, '', '#/demo/insumos')
  renderWithQuery(<SessionProvider><App /></SessionProvider>)
}

afterEach(() => vi.restoreAllMocks())

it('cadastra o insumo e exibe os dados confirmados pela API', async () => {
  const products: Product[] = []
  openProducts((request) => {
    if (request.method === 'POST') {
      const input = JSON.parse(String(request.body))
      expect(input).toEqual({
        name: 'Adubo orgânico', category: 'fertilizante', default_unit: 'saco', notes: 'Galpão',
      })
      products.push({ ...input, id: 'produto-1', stock_control_state: 'pending' })
      return json(products[0], 201)
    }
    return json(products)
  })
  expect(await screen.findByText('Nenhum insumo cadastrado.')).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: 'Novo insumo' }))
  const save = screen.getByRole('button', { name: 'Salvar insumo' })
  fireEvent.change(screen.getByLabelText('Nome'), { target: { value: ' Adubo orgânico ' } })
  expect(save).toBeDisabled()
  fireEvent.change(screen.getByLabelText('Unidade padrão'), { target: { value: ' saco ' } })
  fireEvent.change(screen.getByLabelText('Observação (opcional)'), { target: { value: 'Galpão' } })
  fireEvent.click(save)
  expect(await screen.findByText('Insumo cadastrado. Estoque a conferir.')).toBeVisible()
  expect(screen.getByText('Adubo orgânico')).toBeVisible()
  expect(screen.getByText('Fertilizante · saco')).toBeVisible()
  expect(screen.getByText('Galpão')).toBeVisible()
  expect(screen.getByText('Estoque a conferir')).toBeVisible()
})

it('preserva o rascunho após falha e bloqueia envios simultâneos', async () => {
  let resolve!: (value: Response) => void
  const pending = new Promise<Response>((done) => { resolve = done })
  const create = vi.fn(() => pending)
  openProducts((request) => request.method === 'POST' ? create() : json([]))
  fireEvent.click(await screen.findByRole('button', { name: 'Novo insumo' }))
  fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Produto' } })
  fireEvent.change(screen.getByLabelText('Unidade padrão'), { target: { value: 'kg' } })

  const form = screen.getByRole('form', { name: 'Novo insumo' })
  fireEvent.submit(form)
  fireEvent.submit(form)
  await waitFor(() => expect(screen.getByRole('button', { name: 'Salvando...' })).toBeDisabled())
  resolve(json({}, 500))
  expect(await screen.findByRole('alert')).toHaveTextContent('Atualize a lista')
  expect(screen.getByLabelText('Nome')).toHaveValue('Produto')
  expect(create).toHaveBeenCalledTimes(1)
})

it('permite repetir uma consulta que falhou sem exibir uma lista vazia', async () => {
  let failed = true
  openProducts(() => failed ? json({}, 500) : json([]))
  expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível carregar')
  expect(screen.queryByText('Nenhum insumo cadastrado.')).not.toBeInTheDocument()
  failed = false
  fireEvent.click(screen.getByRole('button', { name: 'Atualizar lista' }))
  expect(await screen.findByText('Nenhum insumo cadastrado.')).toBeVisible()
})
