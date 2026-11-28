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

it('registra a compra com quantidade fracionada e mostra o total confirmado pela API', async () => {
  const post = vi.fn(async () => json({ id: 'compra-1', amount_cents: 3125 }, 201))
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, options = {}) => {
    if (String(url).endsWith('/auth/me')) return json({ user: { id: 'cliente', name: 'Cliente' } })
    if (String(url).endsWith('/input-products')) return json([{
      id: 'p1', name: 'Adubo', category: 'fertilizante', default_unit: 'kg', stock_control_state: 'pending',
    }])
    expect(url).toBe('/api/v1/input-purchases')
    expect(options.method).toBe('POST')
    expect(JSON.parse(String(options.body))).toEqual({
      product_id: 'p1', quantity: '2.5', unit_cost_cents: 1250, purchased_at: '2026-11-20',
    })
    return post()
  })
  window.history.replaceState(null, '', '#/demo/insumos')
  renderWithQuery(<SessionProvider><App /></SessionProvider>)
  fireEvent.click(await screen.findByRole('button', { name: 'Registrar compra de Adubo' }))
  fireEvent.change(screen.getByLabelText('Data da compra'), { target: { value: '2026-11-20' } })
  fireEvent.change(screen.getByLabelText('Quantidade (kg)'), { target: { value: '2,5' } })
  fireEvent.change(screen.getByLabelText('Custo por kg (R$)'), { target: { value: '12,50' } })
  const form = screen.getByRole('form', { name: 'Compra de Adubo' })
  fireEvent.submit(form)
  fireEvent.submit(form)
  expect(await screen.findByText('Compra de Adubo registrada. Total pago de R$ 31,25.')).toBeVisible()
  expect(post).toHaveBeenCalledTimes(1)
})
