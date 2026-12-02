import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { App } from '@/app/app'
import { renderWithQuery } from '@/render-with-query'
import { SessionProvider } from './session'

const user = { id: '1', name: 'Ana', login_name: 'ana', active: true }

function renderPanel(path = 'configuracoes') {
  window.history.replaceState(null, '', `#/painel/${path}`)
  renderWithQuery(<SessionProvider><App /></SessionProvider>)
}

describe('Configurações da conta no painel', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    window.history.replaceState(null, '', '#/')
  })

  it('exige sessão para abrir as configurações diretamente', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 401 }))
    renderPanel()

    expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeVisible()
    expect(screen.queryByRole('heading', { name: 'Configurações da conta' })).not.toBeInTheDocument()
  })

  it('abre pelo ícone e mantém o rascunho até o nome ser confirmado pela API', async () => {
    const updated = { ...user, name: 'Ana Silva' }
    const fetchMock = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(Response.json({ user }))
      .mockResolvedValueOnce(Response.json([]))
      .mockRejectedValueOnce(new TypeError('offline'))
      .mockResolvedValueOnce(Response.json({ user: updated }))
    renderPanel('funcionarios')

    await screen.findByText('Nenhum funcionário encontrado.')
    const navbar = within(screen.getByRole('banner'))
    fireEvent.click(navbar.getByRole('link', { name: 'Configurações da conta' }))
    const heading = await screen.findByRole('heading', { name: 'Configurações da conta' })
    expect(heading).toHaveFocus()
    expect(navbar.getByRole('link', { name: 'Configurações da conta' })).toHaveAttribute('aria-current', 'page')

    const name = screen.getByLabelText('Nome de exibição')
    const login = screen.getByRole('textbox', { name: 'Nome de acesso' })
    expect(name).toHaveValue('Ana')
    expect(login).toHaveValue('ana')
    expect(login).toHaveAttribute('readonly')
    fireEvent.change(name, { target: { value: ' Ana Silva ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar nome' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível salvar o nome.')
    expect(name).toHaveValue(' Ana Silva ')
    expect(navbar.getByText('Ana')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Salvar nome' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Nome atualizado.')
    expect(name).toHaveValue(updated.name)
    expect(navbar.getByText(updated.name)).toBeInTheDocument()
    expect(fetchMock).toHaveBeenLastCalledWith('/api/v1/auth/me', expect.objectContaining({
      method: 'PATCH',
      body: JSON.stringify({ name: 'Ana Silva' }),
    }))
  })

  it('confirma a senha no formulário e volta ao login após a troca', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(Response.json({ user }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
    renderPanel()

    fireEvent.change(await screen.findByLabelText('Senha atual'), { target: { value: 'senha atual' } })
    fireEvent.change(screen.getByLabelText('Nova senha', { exact: true }), { target: { value: 'outra senha' } })
    fireEvent.change(screen.getByLabelText('Confirmar nova senha'), { target: { value: 'senha diferente' } })
    fireEvent.click(screen.getByRole('button', { name: 'Trocar senha' }))
    expect(screen.getByRole('alert')).toHaveTextContent('As senhas não coincidem.')
    expect(fetchMock).toHaveBeenCalledTimes(1)

    fireEvent.change(screen.getByLabelText('Confirmar nova senha'), { target: { value: 'outra senha' } })
    fireEvent.click(screen.getByRole('button', { name: 'Trocar senha' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Senha alterada. Entre novamente com a nova senha.')
    expect(fetchMock).toHaveBeenLastCalledWith('/api/v1/auth/me/password', expect.objectContaining({
      method: 'PATCH',
      body: JSON.stringify({ current_password: 'senha atual', new_password: 'outra senha' }),
    }))
    expect(screen.getByRole('heading', { name: 'Entrar' })).toBeVisible()
  })

  it('permite cancelar e desativa só depois da confirmação explícita', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(Response.json({ user }))
      .mockResolvedValueOnce(Response.json({ active: false }))
    renderPanel()

    const deactivate = await screen.findByRole('button', { name: 'Desativar conta' })
    fireEvent.click(deactivate)
    let dialog = within(screen.getByRole('dialog', { name: 'Desativar conta' }))
    expect(dialog.getByText(/um operador precisará reativar/)).toBeVisible()
    fireEvent.click(dialog.getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(1)

    fireEvent.click(deactivate)
    dialog = within(screen.getByRole('dialog', { name: 'Desativar conta' }))
    fireEvent.click(dialog.getByRole('button', { name: 'Confirmar desativação' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Conta desativada.')
    expect(fetchMock).toHaveBeenLastCalledWith('/api/v1/auth/me/status', expect.objectContaining({
      method: 'PATCH',
      body: JSON.stringify({ active: false }),
    }))
    await waitFor(() => expect(window.location.hash).toBe('#/login'))
  })
})
