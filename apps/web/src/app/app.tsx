import { useEffect, useState } from 'react'
import { useSession } from '@/features/auth/session-context'
import { AuthPage } from '@/features/auth/pages/auth-page'
import { AccountSettingsPage } from '@/features/auth/pages/account-settings-page'
import type { SessionEnd } from '@/features/auth/hooks/use-account-actions'
import { DashboardLayout, type PanelPage } from '@/features/painel/components/dashboard-layout'
import { LandingPage } from '@/features/inicio/pages/landing-page'
import { DashboardPage } from '@/features/painel/pages/dashboard-page'
import { FuncionariosPage } from '@/features/funcionarios/pages/funcionarios-page'
import { ColheitaPage } from '@/features/colheita/pages/colheita-page'
import type { Period } from '@/features/colheita/types'
import { PagamentosPage } from '@/features/pagamentos/pages/pagamentos-page'
import { VendasPage } from '@/features/vendas/pages/vendas-page'
import { DespesasPage } from '@/features/despesas/pages/despesas-page'
import { InsumosPage } from '@/features/insumos/pages/insumos-page'
import { PulverizacoesPage } from '@/features/pulverizacoes/pages/pulverizacoes-page'
import { CalendarioPage } from '@/features/calendario/pages/calendario-page'
import { RelatoriosPage } from '@/features/relatorios/pages/relatorios-page'
import { isCivilDate } from '@/shared/lib/period'
import { periodFromHash } from '@/features/relatorios/lib/period'

type Route = PanelPage | 'landing' | 'login' | 'register'

const panelPages: PanelPage[] = [
  'inicio', 'funcionarios', 'colheitas', 'pagamentos', 'vendas', 'despesas',
  'insumos', 'pulverizacoes', 'calendario', 'relatorios', 'configuracoes',
]

const loginNotices: Record<SessionEnd, string> = {
  password: 'Senha alterada. Entre novamente com a nova senha.',
  deactivated: 'Conta desativada. A reativação precisa ser feita por um operador.',
  logout: '',
  expired: 'Sua sessão terminou. Entre novamente para continuar.',
}

function readRoute(hash: string): Route {
  if (hash === '#/login') return 'login'
  if (hash === '#/cadastro') return 'register'

  const [path] = hash.split('?')
  if (path === '#/painel' || path === '#/painel/') return 'inicio'
  return panelPages.find((page) => path === `#/painel/${page}`) ?? 'landing'
}

function canonicalPanelHash(hash: string) {
  return hash.replace(/^#\/demo(?=\/|\?|$)/, '#/painel')
}

export function App() {
  const [hash, setHash] = useState(() => canonicalPanelHash(window.location.hash))
  const route = readRoute(hash)
  const session = useSession()
  const [loginNotice, setLoginNotice] = useState('')

  useEffect(() => {
    function syncRoute() {
      const current = window.location.hash
      const panelHash = canonicalPanelHash(current)
      // Links salvos continuam válidos. Preserve os filtros e evite criar uma
      // entrada de histórico que voltaria ao endereço antigo.
      if (panelHash !== current) window.history.replaceState(window.history.state, '', panelHash)
      setHash(panelHash)
    }

    syncRoute()
    window.addEventListener('hashchange', syncRoute)
    return () => window.removeEventListener('hashchange', syncRoute)
  }, [])

  function navigate(page: Route) {
    if (page !== 'login') setLoginNotice('')
    const hash = page === 'landing' ? '#/' : page === 'login' ? '#/login' : page === 'register' ? '#/cadastro' : `#/painel/${page}`
    window.location.hash = hash
  }

  function returnToLogin(reason: SessionEnd) {
    setLoginNotice(loginNotices[reason])
    navigate('login')
  }

  function openReport(period: Period) {
    // Guardar o intervalo no endereço preserva a consulta ao recarregar ou voltar.
    window.location.hash = `#/painel/relatorios?${new URLSearchParams(period)}`
  }

  if (route === 'landing') {
    return (
      <LandingPage
        onOpenPanel={() => navigate('inicio')}
        onLogin={() => navigate('login')}
        onRegister={() => navigate('register')}
      />
    )
  }
  if (route === 'login' || route === 'register') {
    return (
      <AuthPage
        key={route}
        mode={route}
        notice={route === 'login' ? loginNotice : undefined}
        onNavigate={navigate}
      />
    )
  }
  if (session.status === 'loading') return <main className="auth-page"><p>Verificando sessão...</p></main>
  if (session.status === 'error') return <main className="auth-page"><section className="auth-card"><h1>Não foi possível verificar a sessão</h1><p>Confira a conexão e tente novamente.</p><button className="auth-submit" onClick={() => void session.refresh()}>Tentar novamente</button></section></main>
  if (session.status === 'anonymous') {
    return (
      <AuthPage
        key="login"
        mode="login"
        onNavigate={(page) => {
          // A sessão recém-aberta já libera o endereço solicitado, inclusive seus filtros.
          if (page !== 'inicio') navigate(page)
        }}
      />
    )
  }

  const calendarDate = new URLSearchParams(hash.split('?')[1]).get('date') ?? ''
  const pageContent = {
    inicio: (
      <DashboardPage
        userName={session.user?.name ?? ''}
        onNavigate={navigate}
        onOpenReport={openReport}
      />
    ),
    funcionarios: <FuncionariosPage key={session.user?.id} />,
    colheitas: (
      <ColheitaPage
        key={session.user?.id}
        onOpenEmployees={() => navigate('funcionarios')}
      />
    ),
    pagamentos: <PagamentosPage key={session.user?.id} />,
    vendas: <VendasPage key={session.user?.id} />,
    despesas: <DespesasPage key={session.user?.id} />,
    insumos: <InsumosPage key={session.user?.id} />,
    pulverizacoes: <PulverizacoesPage key={session.user?.id} />,
    calendario: <CalendarioPage
      key={`${session.user?.id}/${hash}`}
      initialDate={isCivilDate(calendarDate) ? calendarDate : undefined}
    />,
    relatorios: (
      <RelatoriosPage
        key={`${session.user?.id}/${hash}`}
        selectedPeriod={periodFromHash(hash)}
        onApplyPeriod={openReport}
      />
    ),
    configuracoes: session.user && (
      <AccountSettingsPage
        key={session.user.id}
        user={session.user}
        onSessionEnded={returnToLogin}
      />
    ),
  }[route]

  return (
    <DashboardLayout page={route} onNavigate={navigate} userName={session.user?.name ?? ''}>
      {pageContent}
    </DashboardLayout>
  )
}
