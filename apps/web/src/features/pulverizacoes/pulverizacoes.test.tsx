import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { App } from '@/app/app'
import { SessionProvider } from '@/features/auth/session'
import type { Product } from '@/features/insumos/types'
import { renderWithQuery } from '@/render-with-query'
import type { Application, ApplicationInput } from './api/applications'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
const oil: Product = {
  id: 'oleo', name: 'Óleo mineral', category: 'defensivo', default_unit: 'L', stock_control_state: 'pending',
  stock_balance: null,
}

function openApplications(
  post: (input: ApplicationInput) => Response | Promise<Response>,
  patchOpening?: (request: RequestInit) => Response,
) {
  const products = [oil]
  const applications: Application[] = []
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, options = {}) => {
    const endpoint = new URL(String(url), 'http://localhost')
    if (endpoint.hostname === 'aa.usno.navy.mil') return json({}, 503)
    if (endpoint.pathname.endsWith('/auth/me')) return json({ user: { id: 'cliente', name: 'Cliente' } })
    if (endpoint.pathname === '/api/v1/input-products/adubo/opening-stock') {
      expect(options.method).toBe('PATCH')
      if (!patchOpening) throw new Error('Abertura de estoque inesperada')
      const response = patchOpening(options)
      if (response.ok) {
        const product = products.find(({ id }) => id === 'adubo')!
        product.stock_control_state = 'tracked'
        product.stock_balance = '4.250000'
      }
      return response
    }
    if (endpoint.pathname.endsWith('/input-products')) {
      if (options.method !== 'POST') return json(products)
      const product = {
        ...JSON.parse(String(options.body)), id: 'adubo', stock_control_state: 'pending', stock_balance: null,
      }
      products.push(product)
      return json(product, 201)
    }
    expect(endpoint.pathname).toBe('/api/v1/spray-applications')
    if (options.method !== 'POST') {
      const start = endpoint.searchParams.get('start_date')!
      const end = endpoint.searchParams.get('end_date')!
      return json(applications.filter(({ applied_at }) => applied_at >= start && applied_at <= end))
    }
    const input: ApplicationInput = JSON.parse(String(options.body))
    const response = await post(input)
    if (response.ok) {
      applications.push({
        ...input,
        id: 'aplicacao',
        inputs: input.inputs.map((item) => {
          const product = products.find(({ id }) => id === item.product_id)!
          return { ...item, product_name: product.name, unit: product.default_unit }
        }),
      })
    }
    return response
  })
  window.history.replaceState(null, '', '#/painel/pulverizacoes')
  renderWithQuery(<SessionProvider><App /></SessionProvider>)
  return products
}

async function fillApplication() {
  fireEvent.click(await screen.findByRole('checkbox', { name: /Óleo mineral/ }))
  fireEvent.change(screen.getByLabelText('Data da aplicação'), { target: { value: '2026-11-21' } })
  fireEvent.change(screen.getByLabelText('Quantidade de Óleo mineral (L)'), { target: { value: '2,5' } })
  fireEvent.change(screen.getByLabelText('Observação da aplicação (opcional)'), { target: { value: 'Pomar' } })
}

afterEach(() => vi.restoreAllMocks())

it('mantém o estoque pendente no cadastro rápido e mostra a aplicação salva no calendário', async () => {
  const post = vi.fn(() => json({ id: 'aplicacao' }, 201))
  const patch = vi.fn(() => new Response(null, { status: 204 }))
  openApplications(post, patch)
  await fillApplication()

  const add = screen.getByRole('button', { name: 'Cadastrar insumo sem sair daqui' })
  fireEvent.click(add)
  expect(screen.getByLabelText('Nome')).toHaveFocus()
  fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Adubo' } })
  fireEvent.change(screen.getByLabelText('Unidade padrão'), { target: { value: 'kg' } })
  fireEvent.click(screen.getByRole('button', { name: 'Salvar insumo' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Deixar estoque a conferir' }))
  expect(patch).not.toHaveBeenCalled()

  const quantity = await screen.findByLabelText('Quantidade de Adubo (kg)')
  expect(quantity).toBeEnabled()
  expect(screen.getByRole('checkbox', { name: /^Adubo.*Estoque a conferir$/ })).toBeChecked()
  expect(add).toHaveFocus()
  expect(screen.getByLabelText('Quantidade de Óleo mineral (L)')).toHaveValue('2,5')
  expect(screen.getByLabelText('Observação da aplicação (opcional)')).toHaveValue('Pomar')
  expect(screen.getByLabelText('Data da aplicação')).toHaveValue('2026-11-21')

  fireEvent.click(screen.getByRole('button', { name: 'Salvar pulverização' }))
  expect(await screen.findByText('Informe uma quantidade positiva com até seis casas decimais.')).toBeVisible()
  expect(post).not.toHaveBeenCalled()

  fireEvent.change(quantity, { target: { value: '10' } })
  fireEvent.click(screen.getByRole('button', { name: 'Salvar pulverização' }))
  const calendar = await screen.findByRole('link', { name: 'Ver no calendário' })
  expect(post).toHaveBeenCalledWith({
    applied_at: '2026-11-21', notes: 'Pomar', moon_phase: 'waxing_gibbous',
    inputs: [{ product_id: 'oleo', quantity: '2.5' }, { product_id: 'adubo', quantity: '10' }],
  })
  expect(await screen.findByText('Adubo · 10 kg')).toBeVisible()
  expect(screen.getByLabelText('Observação da aplicação (opcional)')).toHaveValue('')

  fireEvent.click(calendar)
  expect(await screen.findByRole('heading', { name: '21 de novembro' })).toBeVisible()
  expect(await screen.findByText('Óleo mineral · 2,5 L')).toBeVisible()
  expect(screen.getByRole('button', { name: 'Dia 21, pulverização, Gibosa crescente' })).toHaveAttribute('aria-pressed', 'true')
  fireEvent.click(screen.getByRole('button', { name: 'Próximo mês' }))
  expect(await screen.findByText('Sem pulverizações')).toBeVisible()
  // O evento de 9 de dezembro às 00:52 em Tempo Universal cai no dia 8 no pomar.
  fireEvent.click(screen.getByRole('button', { name: 'Dia 8, Lua nova, mudança de fase' }))
  expect(screen.getByText('Mudança de fase às 21:52')).toBeVisible()
})

it('define o saldo pelo cadastro rápido e preserva o rascunho após erro ao salvar o saldo', async () => {
  const post = vi.fn(() => json({ id: 'aplicacao' }, 201))
  const firstResponse = json({ error: 'Corpo inválido' }, 400)
  const patch = vi.fn<(request: RequestInit) => Response>()
    .mockReturnValueOnce(firstResponse)
    .mockReturnValue(new Response(null, { status: 204 }))
  const products = openApplications(post, patch)
  await fillApplication()

  fireEvent.click(screen.getByRole('button', { name: 'Cadastrar insumo sem sair daqui' }))
  fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Adubo' } })
  fireEvent.change(screen.getByLabelText('Unidade padrão'), { target: { value: 'kg' } })
  fireEvent.click(screen.getByRole('button', { name: 'Salvar insumo' }))

  const opening = within(await screen.findByRole('form', { name: 'Saldo inicial de Adubo' }))
  const date = opening.getByLabelText('Data do saldo inicial')
  const quantity = opening.getByLabelText('Quantidade inicial (kg)')
  const save = opening.getByRole('button', { name: 'Salvar saldo inicial' })
  expect(date).toHaveValue('2026-11-21')
  expect(quantity).toHaveFocus()
  expect(screen.getByRole('button', { name: 'Salvar pulverização' })).toBeDisabled()
  fireEvent.change(date, { target: { value: '2026-11-19' } })
  fireEvent.change(quantity, { target: { value: '4,25' } })
  fireEvent.click(save)
  expect(await opening.findByRole('alert')).toHaveTextContent('Corpo inválido')
  expect(date).toHaveValue('2026-11-19')
  expect(quantity).toHaveValue('4,25')

  fireEvent.click(save)
  await waitFor(() => expect(screen.queryByRole('form', { name: 'Saldo inicial de Adubo' })).toBeNull())
  expect(patch).toHaveBeenCalledTimes(2)
  expect(JSON.parse(String(patch.mock.calls[1][0].body))).toEqual({
    opened_at: '2026-11-19', quantity: '4.25',
  })
  expect(products).toHaveLength(2)
  expect(screen.getByRole('checkbox', { name: /^Adubo$/ })).toBeChecked()
  expect(screen.getByLabelText('Quantidade de Adubo (kg)')).toBeEnabled()
  expect(screen.getByLabelText('Quantidade de Óleo mineral (L)')).toHaveValue('2,5')
  expect(screen.getByLabelText('Observação da aplicação (opcional)')).toHaveValue('Pomar')
  expect(screen.getByLabelText('Data da aplicação')).toHaveValue('2026-11-21')
  expect(post).not.toHaveBeenCalled()
})

it('bloqueia dois envios simultâneos e conserva o rascunho em caso de falha', async () => {
  let resolve!: (response: Response) => void
  const pending = new Promise<Response>((done) => { resolve = done })
  const post = vi.fn(() => pending)
  openApplications(post)
  await fillApplication()

  const form = screen.getByRole('form', { name: 'Nova aplicação' })
  fireEvent.submit(form)
  fireEvent.submit(form)
  await waitFor(() => expect(screen.getByRole('button', { name: 'Salvando...' })).toBeDisabled())
  resolve(json({}, 500))
  expect(await screen.findByRole('alert')).toHaveTextContent('Confira o histórico')
  expect(screen.getByLabelText('Quantidade de Óleo mineral (L)')).toHaveValue('2,5')
  expect(screen.getByLabelText('Observação da aplicação (opcional)')).toHaveValue('Pomar')
  expect(post).toHaveBeenCalledTimes(1)
})

it('corrige uma quantidade no histórico e mostra o valor anterior', async () => {
  const application: Application = {
    id: 'app-1',
    applied_at: '2026-11-21',
    moon_phase: 'waxing_gibbous',
    inputs: [{ product_id: 'oleo', product_name: 'Óleo mineral', quantity: '3.000000', unit: 'L' }],
  }
  const correct = vi.fn((request: RequestInit) => {
    expect(JSON.parse(String(request.body))).toEqual({ quantity: '2.5' })
    application.inputs[0].quantity = '2.500000'
    application.inputs[0].corrections = [{
      previous_quantity: '3.000000',
      corrected_quantity: '2.500000',
      created_at: '2026-11-23T12:00:00Z',
    }]
    return new Response(null, { status: 204 })
  })
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, options = {}) => {
    const endpoint = new URL(String(url), 'http://localhost')
    if (endpoint.hostname === 'aa.usno.navy.mil') return json({}, 503)
    if (endpoint.pathname.endsWith('/auth/me')) return json({ user: { id: 'cliente', name: 'Cliente' } })
    if (endpoint.pathname.endsWith('/input-products')) return json([oil])
    if (endpoint.pathname.endsWith('/spray-applications')) return json([application])
    expect(endpoint.pathname).toBe('/api/v1/spray-applications/app-1/inputs/oleo')
    expect(options.method).toBe('PATCH')
    return correct(options)
  })
  window.history.replaceState(null, '', '#/painel/pulverizacoes')
  renderWithQuery(<SessionProvider><App /></SessionProvider>)

  fireEvent.click(await screen.findByRole('button', { name: 'Corrigir quantidade de Óleo mineral em 21/11/2026' }))
  const quantity = screen.getByLabelText('Quantidade corrigida (L)')
  expect(quantity).toHaveValue('3')
  expect(quantity).toHaveFocus()
  const save = screen.getByRole('button', { name: 'Salvar correção' })
  expect(save).toBeDisabled()
  fireEvent.change(quantity, { target: { value: '2,5' } })
  fireEvent.click(save)
  expect(await screen.findByText('Óleo mineral · 2,5 L')).toBeVisible()
  expect(await screen.findByText('Quantidade de Óleo mineral corrigida.')).toBeVisible()
  fireEvent.click(screen.getByText('Histórico de correções'))
  expect(screen.getByText('23/11/2026 · 3 L para 2,5 L')).toBeVisible()
  expect(correct).toHaveBeenCalledTimes(1)
})
