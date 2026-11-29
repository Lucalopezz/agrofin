import { fireEvent, screen, waitFor } from '@testing-library/react'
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

function openApplications(post: (input: ApplicationInput) => Response | Promise<Response>) {
  const products = [oil]
  const applications: Application[] = []
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, options = {}) => {
    const endpoint = new URL(String(url), 'http://localhost')
    if (endpoint.pathname.endsWith('/auth/me')) return json({ user: { id: 'cliente', name: 'Cliente' } })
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
  window.history.replaceState(null, '', '#/demo/pulverizacoes')
  renderWithQuery(<SessionProvider><App /></SessionProvider>)
}

async function fillApplication() {
  fireEvent.click(await screen.findByRole('checkbox', { name: /Óleo mineral/ }))
  fireEvent.change(screen.getByLabelText('Data da aplicação'), { target: { value: '2026-11-21' } })
  fireEvent.change(screen.getByLabelText('Quantidade de Óleo mineral (L)'), { target: { value: '2,5' } })
  fireEvent.change(screen.getByLabelText('Observação da aplicação (opcional)'), { target: { value: 'Pomar' } })
}

afterEach(() => vi.restoreAllMocks())

it('cadastra e seleciona um insumo no rascunho e mostra a aplicação salva no calendário', async () => {
  const post = vi.fn(() => json({ id: 'aplicacao' }, 201))
  openApplications(post)
  await fillApplication()

  const add = screen.getByRole('button', { name: 'Cadastrar insumo sem sair daqui' })
  fireEvent.click(add)
  expect(screen.getByLabelText('Nome')).toHaveFocus()
  fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Adubo' } })
  fireEvent.change(screen.getByLabelText('Unidade padrão'), { target: { value: 'kg' } })
  fireEvent.click(screen.getByRole('button', { name: 'Salvar insumo' }))

  const quantity = await screen.findByLabelText('Quantidade de Adubo (kg)')
  expect(quantity).toBeEnabled()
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
    applied_at: '2026-11-21', notes: 'Pomar',
    inputs: [{ product_id: 'oleo', quantity: '2.5' }, { product_id: 'adubo', quantity: '10' }],
  })
  expect(await screen.findByText('Adubo · 10 kg')).toBeVisible()
  expect(screen.getByLabelText('Observação da aplicação (opcional)')).toHaveValue('')

  fireEvent.click(calendar)
  expect(await screen.findByRole('heading', { name: '21 de novembro' })).toBeVisible()
  expect(await screen.findByText('Óleo mineral · 2,5 L')).toBeVisible()
  expect(screen.getByRole('button', { name: 'Dia 21, pulverização' })).toHaveAttribute('aria-pressed', 'true')
  fireEvent.click(screen.getByRole('button', { name: 'Próximo mês' }))
  expect(await screen.findByText('Sem pulverizações')).toBeVisible()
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
