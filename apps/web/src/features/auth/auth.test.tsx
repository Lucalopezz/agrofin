import { renderWithQuery } from '@/render-with-query'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SessionProvider } from './session'
import { useSession } from './session-context'
import { AuthPage } from './pages/auth-page'

function response(status: number, data?: unknown) {
  return new Response(data === undefined ? null : JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function fillRegistration(overrides: Record<string, string> = {}) {
  const fields = {
    Nome: 'Ana',
    'Nome de acesso': 'ana',
    Senha: 'uma senha de teste',
    'Confirmar senha': 'uma senha de teste',
    ...overrides,
  }
  for (const [label, value] of Object.entries(fields)) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } })
  }
}

function openRegistration() {
  renderWithQuery(
    <SessionProvider>
      <AuthPage mode="register" onNavigate={vi.fn()} />
    </SessionProvider>,
  )
}

function Status() {
  const session = useSession()
  return (
    <>
      <span>{session.status}</span>
      <span>{session.user?.name}</span>
      <button onClick={() => void session.logout()}>Sair</button>
      <button onClick={() => void session.refresh()}>Atualizar</button>
    </>
  )
}

describe('Autenticação', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('recupera a sessão e encerra após confirmação da API', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        response(200, {
          authenticated: true,
          user: { id: '1', name: 'Ana', login_name: 'ana', active: true },
        }),
      )
      .mockResolvedValueOnce(response(204))
    renderWithQuery(
      <SessionProvider>
        <Status />
      </SessionProvider>,
    )
    expect(await screen.findByText('Ana')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Sair' }))
    expect(await screen.findByText('anonymous')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/v1/auth/logout',
      expect.objectContaining({
        method: 'POST',
        credentials: 'same-origin',
        headers: expect.any(Headers),
      }),
    )
    expect(
      (fetchMock.mock.calls[1][1]!.headers as Headers).get('X-Agrofin-Request'),
    ).toBe('1')
  })

  it('distingue sessão ausente de falha de conexão', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockRejectedValueOnce(new TypeError('offline'))
      .mockResolvedValueOnce(response(401, { error: 'autenticação necessária' }))
    renderWithQuery(
      <SessionProvider>
        <Status />
      </SessionProvider>,
    )
    expect(await screen.findByText('error')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Atualizar' }))
    expect(await screen.findByText('anonymous')).toBeInTheDocument()
  })

  it('informa credenciais inválidas sem navegar', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(response(401))
      .mockResolvedValueOnce(response(401, { error: 'credenciais inválidas' }))
    const navigate = vi.fn()
    renderWithQuery(
      <SessionProvider>
        <AuthPage mode="login" onNavigate={navigate} />
      </SessionProvider>,
    )
    await waitFor(() => expect(globalThis.fetch).toHaveBeenCalledTimes(1))
    fireEvent.change(screen.getByLabelText('Nome de acesso'), {
      target: { value: 'cliente' },
    })
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'incorreta' } })
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Nome de acesso ou senha inválidos.',
    )
    expect(navigate).not.toHaveBeenCalled()
  })

  it('não envia cadastro quando a confirmação difere', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(response(401))
    openRegistration()
    await waitFor(() => expect(globalThis.fetch).toHaveBeenCalledTimes(1))
    fillRegistration({ 'Confirmar senha': 'outra senha' })
    fireEvent.click(screen.getByRole('button', { name: 'Criar conta' }))
    const confirmation = screen.getByLabelText('Confirmar senha')
    expect(confirmation).toHaveAccessibleDescription('As senhas não coincidem.')
    expect(confirmation).toHaveFocus()
    expect(globalThis.fetch).toHaveBeenCalledTimes(1)
  })

  it('mostra os campos vazios e mantém os outros erros enquanto o cliente digita', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(response(401))
    openRegistration()
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
    fireEvent.click(screen.getByRole('button', { name: 'Criar conta' }))

    const name = screen.getByLabelText('Nome')
    const login = screen.getByLabelText('Nome de acesso')
    expect(name).toHaveAccessibleDescription('Informe seu nome.')
    expect(name).toHaveFocus()
    expect(login).toHaveAccessibleDescription(/Informe seu nome de acesso/)
    expect(screen.getByLabelText('Senha')).toHaveAccessibleDescription(/Informe sua senha/)
    expect(screen.getByLabelText('Confirmar senha')).toHaveAccessibleDescription('Confirme sua senha.')
    fireEvent.change(name, { target: { value: 'Ana' } })
    expect(name).not.toHaveAttribute('aria-invalid')
    expect(name).toHaveFocus()
    expect(login).toHaveAttribute('aria-invalid', 'true')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('explica o formato do nome de acesso antes de enviar', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(response(401))
    openRegistration()
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
    fillRegistration({ 'Nome de acesso': '.ana silva' })
    fireEvent.click(screen.getByRole('button', { name: 'Criar conta' }))

    const login = screen.getByLabelText('Nome de acesso')
    expect(login).toHaveAccessibleDescription(/Comece com uma letra sem acento ou um número/)
    expect(login).toHaveFocus()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('cadastra nome simples e envia o nome de acesso em minúsculas', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(response(401))
      .mockResolvedValueOnce(response(201, { registered: true }))
    openRegistration()
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
    fillRegistration({ Nome: ' Ana ', 'Nome de acesso': ' GERENTE_1 ' })
    fireEvent.click(screen.getByRole('button', { name: 'Criar conta' }))

    expect(await screen.findByRole('heading', { name: 'Conta criada' })).toBeVisible()
    expect(fetchMock).toHaveBeenLastCalledWith('/api/v1/auth/register', expect.objectContaining({
      body: JSON.stringify({ name: 'Ana', login_name: 'gerente_1', password: 'uma senha de teste' }),
    }))
  })

  it('entra e carrega o perfil antes de abrir o painel', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(response(401))
      .mockResolvedValueOnce(response(200, { authenticated: true }))
      .mockResolvedValueOnce(
        response(200, {
          authenticated: true,
          user: { id: '1', name: 'Ana', login_name: 'ana', active: true },
        }),
      )
    const navigate = vi.fn()
    renderWithQuery(
      <SessionProvider>
        <AuthPage mode="login" onNavigate={navigate} />
        <Status />
      </SessionProvider>,
    )
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
    fireEvent.change(screen.getByLabelText('Nome de acesso'), {
      target: { value: 'ana' },
    })
    fireEvent.change(screen.getByLabelText('Senha'), {
      target: { value: 'senha de teste segura' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }))
    expect(await screen.findByText('Ana')).toBeInTheDocument()
    expect(navigate).toHaveBeenCalledWith('inicio')
  })

  it('informa conflito no cadastro', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(response(401))
      .mockResolvedValueOnce(response(409, { error: 'nome de acesso já está em uso' }))
    openRegistration()
    await waitFor(() => expect(globalThis.fetch).toHaveBeenCalledTimes(1))
    fillRegistration()
    fireEvent.click(screen.getByRole('button', { name: 'Criar conta' }))
    expect(await screen.findByText('Este nome de acesso já está em uso. Escolha outro.')).toBeVisible()
    expect(screen.getByLabelText('Nome de acesso')).toHaveFocus()
    expect(screen.getByLabelText('Nome')).toHaveValue('Ana')
    expect(screen.getByLabelText('Senha')).toHaveValue('uma senha de teste')
  })

  it('mostra no campo a senha comum rejeitada pela API', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(response(401))
      .mockResolvedValueOnce(response(400, { error: 'escolha uma senha menos comum' }))
    openRegistration()
    await waitFor(() => expect(globalThis.fetch).toHaveBeenCalledTimes(1))
    fillRegistration()
    fireEvent.click(screen.getByRole('button', { name: 'Criar conta' }))

    expect(await screen.findByText('Esta senha é muito comum. Escolha uma combinação diferente.')).toBeVisible()
    expect(screen.getByLabelText('Senha')).toHaveFocus()
  })

  it('explica a indisponibilidade e libera nova tentativa com os dados preenchidos', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(response(401))
      .mockResolvedValueOnce(response(503))
    openRegistration()
    await waitFor(() => expect(globalThis.fetch).toHaveBeenCalledTimes(1))
    fillRegistration()
    fireEvent.click(screen.getByRole('button', { name: 'Criar conta' }))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(
      'O Agrofin está temporariamente indisponível. Aguarde um pouco e tente novamente.',
    )
    expect(alert).toHaveFocus()
    expect(screen.getByLabelText('Nome de acesso')).toHaveValue('ana')
    expect(screen.getByRole('button', { name: 'Criar conta' })).toBeEnabled()
  })
})
