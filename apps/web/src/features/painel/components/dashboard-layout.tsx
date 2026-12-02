import type { ReactNode } from 'react'
import {
  CalendarDays,
  ChartNoAxesCombined,
  ClipboardList,
  Droplets,
  LayoutDashboard,
  Leaf,
  Package,
  ReceiptText,
  Store,
  Users,
  Wallet,
} from 'lucide-react'
import { FooterCopyright } from '@/shared/components/footer-copyright'
import { Navbar } from '@/shared/components/navbar'
import { sentenceCase } from '@/features/painel/lib/sentence-case'

export type PanelPage =
  | 'inicio'
  | 'colheitas'
  | 'funcionarios'
  | 'pagamentos'
  | 'vendas'
  | 'despesas'
  | 'insumos'
  | 'pulverizacoes'
  | 'calendario'
  | 'relatorios'
  | 'configuracoes'

const navigation: { id: PanelPage; label: string; icon: typeof Leaf; group: string }[] = [
  { id: 'inicio', label: 'Visão geral', icon: LayoutDashboard, group: 'produção' },
  { id: 'funcionarios', label: 'Funcionários', icon: Users, group: 'produção' },
  { id: 'colheitas', label: 'Colheitas', icon: ClipboardList, group: 'produção' },
  { id: 'pagamentos', label: 'Pagamentos', icon: Wallet, group: 'produção' },
  { id: 'vendas', label: 'Vendas', icon: Store, group: 'financeiro' },
  { id: 'despesas', label: 'Despesas', icon: ReceiptText, group: 'financeiro' },
  { id: 'insumos', label: 'Insumos', icon: Package, group: 'manejo' },
  { id: 'pulverizacoes', label: 'Pulverizações', icon: Droplets, group: 'manejo' },
  { id: 'calendario', label: 'Calendário', icon: CalendarDays, group: 'manejo' },
  { id: 'relatorios', label: 'Relatórios', icon: ChartNoAxesCombined, group: 'gestão' },
]

type DashboardLayoutProps = {
  page: PanelPage
  onNavigate: (page: PanelPage | 'landing') => void
  children: ReactNode
  userName: string
}

export function DashboardLayout({
  page,
  onNavigate,
  children,
  userName,
}: DashboardLayoutProps) {
  const groups = [...new Set(navigation.map((item) => item.group))]
  const active = navigation.find((item) => item.id === page)
  const accountSelected = page === 'configuracoes'

  return (
    <div className="demo-shell">
      <aside className="demo-sidebar" aria-label="Navegação principal">
        <button
          className="brand-lockup"
          onClick={() => onNavigate('inicio')}
          aria-label="Ir para visão geral"
        >
          <img src="/images/marca/icone-agrofin.png" alt="" width="46" height="46" />
          <span>
            <strong>agrofin</strong>
            <small>{sentenceCase('gestão do pomar')}</small>
          </span>
        </button>
        <div className="sidebar-farm">
          <span className="farm-avatar">
            <Leaf size={17} aria-hidden="true" />
          </span>
          <span>
            <strong>{userName}</strong>
            <small>{sentenceCase('produção de limão')}</small>
          </span>
        </div>
        <nav className="side-navigation">
          {groups.map((group) => (
            <div className="nav-group" key={group}>
              <p>{sentenceCase(group)}</p>
              {navigation
                .filter((item) => item.group === group)
                .map((item) => {
                  const Icon = item.icon
                  return (
                    <button
                      key={item.id}
                      className={`nav-link ${page === item.id ? 'is-active' : ''}`}
                      onClick={() => onNavigate(item.id)}
                      aria-current={page === item.id ? 'page' : undefined}
                    >
                      <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
                      <span>{sentenceCase(item.label)}</span>
                    </button>
                  )
                })}
            </div>
          ))}
        </nav>
        <div className="sidebar-help">
          <span className="help-icon">
            <Leaf size={17} aria-hidden="true" />
          </span>
          <strong>Feito para a rotina do campo</strong>
          <p>Registros simples para acompanhar cada etapa da produção.</p>
        </div>
        <a
          className="sidebar-profile"
          href="#/painel/configuracoes"
          aria-label={`Configurações da conta de ${userName}`}
          aria-current={accountSelected ? 'page' : undefined}
        >
          <span className="profile-avatar" aria-hidden="true">{userName.charAt(0).toUpperCase()}</span>
          <span>
            <strong>{userName}</strong>
            <small>Configurações da conta</small>
          </span>
        </a>
      </aside>

      <div className="demo-main-column">
        <Navbar
          variant="panel"
          pageLabel={active ? sentenceCase(active.label) : 'Configurações'}
          userName={userName}
          accountSelected={accountSelected}
        />
        <nav className="mobile-navigation" aria-label="Navegação das áreas">
          {navigation.map((item) => {
            const Icon = item.icon
            return (
              <button
                key={item.id}
                className={page === item.id ? 'is-active' : ''}
                onClick={() => onNavigate(item.id)}
                aria-current={page === item.id ? 'page' : undefined}
              >
                <Icon size={17} aria-hidden="true" />
                {sentenceCase(item.label)}
              </button>
            )
          })}
        </nav>
        <main className="demo-content" id="conteudo">
          {children}
        </main>
        <footer className="demo-footer">
          <button
            type="button"
            onClick={() => onNavigate('landing')}
            aria-label="Agrofin, voltar à página inicial"
          >
            Agrofin
          </button>
          <FooterCopyright />
        </footer>
      </div>
    </div>
  )
}
