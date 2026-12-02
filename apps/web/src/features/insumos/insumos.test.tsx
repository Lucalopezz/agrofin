import { fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { App } from '@/app/app'
import { SessionProvider } from '@/features/auth/session'
import { renderWithQuery } from '@/render-with-query'
import type { Product } from './types'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

function openProducts(handle: (request: RequestInit, url: string) => Response | Promise<Response>) {
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, options = {}) => {
    if (String(url) === '/api/v1/auth/me') return json({ user: { id: 'cliente', name: 'Cliente' } })
    expect(String(url)).toMatch(/^\/api\/v1\/input-products(?:\/p1\/opening-stock)?$/)
    return handle(options, String(url))
  })
  window.history.replaceState(null, '', '#/painel/insumos')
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
      products.push({ ...input, id: 'produto-1', stock_control_state: 'pending', stock_balance: null })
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

it('registra a compra fracionada e atualiza o total pago e o saldo informado pela API', async () => {
  let stockBalance = '10.000000'
  const post = vi.fn(async () => {
    stockBalance = '12.500000'
    return json({ id: 'compra-1', amount_cents: 3125 }, 201)
  })
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, options = {}) => {
    if (String(url).endsWith('/auth/me')) return json({ user: { id: 'cliente', name: 'Cliente' } })
    if (String(url).endsWith('/input-products')) return json([{
      id: 'p1', name: 'Adubo', category: 'fertilizante', default_unit: 'kg',
      stock_control_state: 'tracked', stock_balance: stockBalance,
    }])
    expect(url).toBe('/api/v1/input-purchases')
    expect(options.method).toBe('POST')
    expect(JSON.parse(String(options.body))).toEqual({
      product_id: 'p1', quantity: '2.5', unit_cost_cents: 1250, purchased_at: '2026-11-20',
    })
    return post()
  })
  window.history.replaceState(null, '', '#/painel/insumos')
  renderWithQuery(<SessionProvider><App /></SessionProvider>)
  fireEvent.click(await screen.findByRole('button', { name: 'Registrar compra de Adubo' }))
  fireEvent.change(screen.getByLabelText('Data da compra'), { target: { value: '2026-11-20' } })
  fireEvent.change(screen.getByLabelText('Quantidade (kg)'), { target: { value: '2,5' } })
  fireEvent.change(screen.getByLabelText('Custo por kg (R$)'), { target: { value: '12,50' } })
  const form = screen.getByRole('form', { name: 'Compra de Adubo' })
  fireEvent.submit(form)
  fireEvent.submit(form)
  expect(await screen.findByText('Compra de Adubo registrada. Total pago de R$ 31,25.')).toBeVisible()
  expect(await screen.findByText('Saldo registrado: 12,5 kg')).toBeVisible()
  expect(post).toHaveBeenCalledTimes(1)
})

const pendingProduct: Product = {
  id: 'p1', name: 'Adubo', category: 'fertilizante', default_unit: 'kg',
  stock_control_state: 'pending', stock_balance: null,
}

it('confirma saldo inicial zero e mostra o saldo retornado pela listagem', async () => {
  let product = pendingProduct
  const patch = vi.fn((request: RequestInit, url: string) => {
    expect(url).toBe('/api/v1/input-products/p1/opening-stock')
    expect(JSON.parse(String(request.body))).toEqual({ opened_at: '2026-11-01', quantity: '0.0' })
    product = { ...product, stock_control_state: 'tracked', stock_balance: '0.000000' }
    return new Response(null, { status: 204 })
  })
  openProducts((request, url) => request.method === 'PATCH' ? patch(request, url) : json([product]))

  const open = await screen.findByRole('button', { name: 'Conferir estoque de Adubo' })
  expect(screen.getByText('Estoque a conferir')).toBeVisible()
  fireEvent.click(open)
  const quantity = screen.getByLabelText('Quantidade inicial (kg)')
  expect(quantity).toHaveFocus()
  fireEvent.change(screen.getByLabelText('Data do saldo inicial'), { target: { value: '2026-11-01' } })
  fireEvent.change(quantity, { target: { value: '-1' } })
  fireEvent.click(screen.getByRole('button', { name: 'Salvar saldo inicial' }))
  expect(screen.getByRole('alert')).toHaveTextContent('Informe zero ou uma quantidade positiva')
  expect(patch).not.toHaveBeenCalled()

  fireEvent.change(quantity, { target: { value: '0,0' } })
  fireEvent.click(screen.getByRole('button', { name: 'Salvar saldo inicial' }))
  expect(await screen.findByText('Saldo inicial de Adubo registrado.')).toBeVisible()
  expect(screen.getByText('Saldo registrado: 0 kg')).toHaveFocus()
  expect(open).not.toBeInTheDocument()
  expect(patch).toHaveBeenCalledTimes(1)
})

it('mantém os campos do saldo inicial após falha e envia uma única alteração enquanto salva', async () => {
  let resolve!: (response: Response) => void
  const pending = new Promise<Response>((done) => { resolve = done })
  const patch = vi.fn(() => pending)
  openProducts((request) => request.method === 'PATCH' ? patch() : json([pendingProduct]))

  const open = await screen.findByRole('button', { name: 'Conferir estoque de Adubo' })
  fireEvent.click(open)
  const date = screen.getByLabelText('Data do saldo inicial')
  const quantity = screen.getByLabelText('Quantidade inicial (kg)')
  fireEvent.change(date, { target: { value: '2026-11-01' } })
  fireEvent.change(quantity, { target: { value: '1,25' } })
  const form = screen.getByRole('form', { name: 'Saldo inicial de Adubo' })
  fireEvent.submit(form)
  fireEvent.submit(form)
  await waitFor(() => expect(screen.getByRole('button', { name: 'Salvando...' })).toBeDisabled())

  resolve(json({ error: 'O saldo inicial já foi definido' }, 409))
  expect(await screen.findByRole('alert')).toHaveTextContent('O saldo inicial já foi definido')
  expect(date).toHaveValue('2026-11-01')
  expect(quantity).toHaveValue('1,25')
  expect(patch).toHaveBeenCalledTimes(1)
  fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
  expect(open).toHaveFocus()
})

it('envia a contagem física e exibe a diferença e o novo saldo confirmados', async () => {
  let stockBalance = '12.000000'
  const adjust = vi.fn((request: RequestInit) => {
    expect(JSON.parse(String(request.body))).toEqual({
      counted_at: '2026-11-21', quantity: '10.75', reason: 'Conferência do depósito',
    })
    stockBalance = '10.750000'
    return json({ adjustment: '-1.250000' }, 201)
  })
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, options = {}) => {
    const path = String(url)
    if (path.endsWith('/auth/me')) return json({ user: { id: 'cliente', name: 'Cliente' } })
    if (path.endsWith('/input-products')) {
      return json([{ ...pendingProduct, stock_control_state: 'tracked', stock_balance: stockBalance }])
    }
    expect(path).toBe('/api/v1/input-products/p1/stock-adjustments')
    expect(options.method).toBe('POST')
    return adjust(options)
  })
  window.history.replaceState(null, '', '#/painel/insumos')
  renderWithQuery(<SessionProvider><App /></SessionProvider>)

  const open = await screen.findByRole('button', { name: 'Ajustar estoque de Adubo' })
  fireEvent.click(open)
  fireEvent.change(screen.getByLabelText('Data da contagem'), { target: { value: '2026-11-21' } })
  fireEvent.change(screen.getByLabelText('Quantidade contada (kg)'), { target: { value: '10,75' } })
  const save = screen.getByRole('button', { name: 'Salvar ajuste' })
  fireEvent.click(save)
  expect(screen.getByRole('alert')).toHaveTextContent('Informe o motivo do ajuste')
  expect(adjust).not.toHaveBeenCalled()
  fireEvent.change(screen.getByLabelText('Motivo do ajuste'), { target: { value: ' Conferência do depósito ' } })
  fireEvent.click(save)
  expect(await screen.findByText('Saldo registrado: 10,75 kg')).toBeVisible()
  expect(await screen.findByText('Ajuste registrado para Adubo: -1,25 kg.')).toBeVisible()
  expect(open).toHaveFocus()
  expect(adjust).toHaveBeenCalledTimes(1)
})
