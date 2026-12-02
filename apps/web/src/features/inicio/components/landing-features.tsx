import { CalendarDays, ClipboardList, Expand, Wallet } from 'lucide-react'

const features = [
  {
    area: 'Produção e equipe',
    title: 'Feche a semana da equipe',
    description: 'Registre caixas e diárias por funcionário. Confira o valor devido, o que já foi pago e o que falta pagar.',
    icon: ClipboardList,
    image: '/images/telas/colheita.webp',
    imageWidth: 1520,
    imageHeight: 1254,
    alt: 'Formulário de colheita com tarifas, quantidades de caixas e valor estimado.',
  },
  {
    area: 'Vendas e financeiro',
    title: 'Saiba o que entrou no caixa',
    description: 'Registre vendas ao barracão, recebimentos e despesas. Compare os valores por período em gráficos e exporte o relatório em CSV.',
    icon: Wallet,
    image: '/images/telas/relatorios.webp',
    imageWidth: 1916,
    imageHeight: 1004,
    alt: 'Relatório de caixa com barras para recebimentos, pagamentos à equipe e despesas.',
  },
  {
    area: 'Estoque e manejo',
    title: 'Acompanhe o manejo do pomar',
    description: 'Controle compras e estoque de insumos. Registre pulverizações e consulte as aplicações e as fases da Lua no calendário.',
    icon: CalendarDays,
    image: '/images/telas/calendario.webp',
    imageWidth: 2056,
    imageHeight: 1156,
    alt: 'Calendário do pomar com datas de pulverização, fases da Lua e detalhes da aplicação selecionada.',
  },
]

export function LandingFeatures() {
  return (
    <section className="landing-features" id="recursos" aria-labelledby="landing-features-title">
      <div className="landing-container">
        <h2 id="landing-features-title">Por que usar o Agrofin?</h2>
        <div className="landing-feature-grid">
          {features.map(({ area, title, description, icon: Icon, image, imageWidth, imageHeight, alt }) => (
            <article className="landing-feature" key={area}>
              <div className="landing-feature-copy">
                <p className="landing-feature-area">
                  <Icon size={19} aria-hidden="true" />
                  {area}
                </p>
                <h3>{title}</h3>
                <p>{description}</p>
              </div>
              <a className="landing-feature-shot" href={image} aria-label={`Ampliar captura de ${area.toLocaleLowerCase('pt-BR')}`}>
                <img src={image} width={imageWidth} height={imageHeight} alt={alt} loading="lazy" />
                <span aria-hidden="true"><Expand size={16} /></span>
              </a>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
