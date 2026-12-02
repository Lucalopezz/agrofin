import { ArrowDown, ArrowRight } from 'lucide-react'
import { useSession } from '@/features/auth/session-context'
import { FooterCopyright } from '@/shared/components/footer-copyright'
import { Navbar } from '@/shared/components/navbar'
import { Button } from '@/shared/components/ui/button'
import { LandingFeatures } from '../components/landing-features'
import './landing-page.css'

type LandingPageProps = {
  onOpenPanel: () => void
  onLogin: () => void
  onRegister: () => void
}

export function LandingPage({ onOpenPanel, onLogin, onRegister }: LandingPageProps) {
  const session = useSession()
  const signedIn = session.status === 'authenticated'
  const primaryAction = signedIn ? onOpenPanel : onRegister
  const primaryLabel = signedIn ? 'Abrir meu painel' : 'Criar minha conta'

  return (
    <div className="landing-page">
      <Navbar
        variant="public"
        status={session.status}
        userName={session.user?.name}
        onLogin={onLogin}
        onRegister={onRegister}
        onOpenPanel={onOpenPanel}
        onRetry={() => void session.refresh()}
      />

      <main>
        <section className="landing-hero landing-container" aria-labelledby="landing-title">
          <div className="landing-hero-copy">
            <h1 id="landing-title">
              Sua produção de limão, <em>do pomar ao caixa.</em>
            </h1>
            <p>
              Registre colheitas, feche os pagamentos da equipe e acompanhe vendas, estoque
              e pulverizações pelo celular ou computador.
            </p>
            <div className="landing-hero-actions">
              <Button size="lg" onClick={primaryAction}>
                {primaryLabel}
                <ArrowRight aria-hidden="true" />
              </Button>
              <a href="#recursos">
                Ver funcionalidades
                <ArrowDown size={17} aria-hidden="true" />
              </a>
            </div>
          </div>

          <figure className="landing-hero-figure">
            <div className="landing-hero-visual">
              <img
                className="landing-hero-photo"
                src="/images/fotos/pomar-de-limao-768.webp"
                width={768}
                height={512}
                alt=""
              />
              <img
                className="landing-hero-screenshot"
                src="/images/telas/painel.webp"
                width={2056}
                height={1036}
                alt="Painel do Agrofin com resumo semanal de caixas, valores devidos à equipe e saldo de caixa."
                fetchPriority="high"
              />
            </div>
            <figcaption>Telas do Agrofin com dados de exemplo.</figcaption>
          </figure>
        </section>

        <LandingFeatures />

        <section className="landing-container" aria-labelledby="landing-cta-title">
          <div className="landing-start">
            <div>
              <h2 id="landing-cta-title">Planeje a próxima semana no Agrofin</h2>
              <p>
                {signedIn
                  ? 'Abra o painel para acompanhar os lançamentos da sua conta.'
                  : 'Crie sua conta para começar a registrar sua produção.'}
              </p>
            </div>
            <Button size="lg" onClick={primaryAction}>
              {primaryLabel}
              <ArrowRight aria-hidden="true" />
            </Button>
          </div>
        </section>
      </main>

      <footer className="landing-footer landing-container">
        <a className="landing-brand" href="/" aria-label="Agrofin, início">
          <img
            src="/images/marca/logo-agrofin.png"
            alt="Agrofin"
            width={960}
            height={326}
          />
        </a>
        <FooterCopyright />
      </footer>
    </div>
  )
}
