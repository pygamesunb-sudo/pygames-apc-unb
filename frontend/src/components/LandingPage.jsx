/**
 * Site publico. Cada item da navbar abre uma pagina, sem rolar a mesma tela.
 * O login continua sendo o Google ja existente.
 */
import { useEffect, useId, useRef, useState } from 'react';
import { Bot, Code2, FileCode, Gamepad2, Menu, Sparkles, X } from 'lucide-react';
import { loginWithGoogle } from '../services/firebase';
import { VIEW } from '../navigation';
import PrivacyPage from '../pages/PrivacyPage';
import TermsPage from '../pages/TermsPage';
import './LandingPage.css';

const NAV = [
  { page: 'home', hash: 'inicio', label: 'Início' },
  { page: 'resources', hash: 'recursos', label: 'Recursos' },
  { page: 'how', hash: 'como-funciona', label: 'Como Funciona' },
  { page: 'about', hash: 'sobre', label: 'Sobre' },
  { page: 'story', hash: 'historia', label: 'História' },
  { page: 'contact', hash: 'contato', label: 'Contato' },
  { page: 'privacy', hash: VIEW.PRIVACY, label: 'Privacidade', footer: 'Política de Privacidade' },
  { page: 'terms', hash: VIEW.TERMS, label: 'Termos de Uso' },
];

const FEATURES = [
  {
    icon: Bot,
    title: 'Tutores IA',
    text: 'LOGAN, CAIO, DEBI, TITO e MIRA ajudam você a entender conceitos e resolver problemas por meio de perguntas e orientações.',
  },
  {
    icon: Sparkles,
    title: 'Gerador de Exercícios',
    text: 'Crie desafios personalizados com base nos seus interesses, no conteúdo de APC e no nível de dificuldade.',
  },
  {
    icon: Gamepad2,
    title: 'Minigames',
    text: 'Reforce conceitos de programação com atividades interativas.',
  },
  {
    icon: FileCode,
    title: 'Prova com Tutoria',
    text: 'Importe questões em XML compatível e utilize a tutoria contextual para estudar.',
  },
];

const JOURNEY = [
  'Escolha uma ferramenta de aprendizagem.',
  'Selecione o conteúdo ou desafio.',
  'Desenvolva sua solução.',
  'Receba orientação de um tutor.',
  'Acompanhe seu progresso.',
];

const PRINCIPLES = [
  'Aprendizagem ativa',
  'Autonomia do estudante',
  'Tutoria socrática',
  'Acessibilidade cognitiva',
  'Uso responsável da inteligência artificial',
];

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3.1l5.7-5.7C34.2 6.1 29.4 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.7-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 16 19 12 24 12c3.1 0 5.8 1.2 8 3.1l5.7-5.7C34.2 6.1 29.4 4 24 4 16.3 4 9.6 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 10-2 13.6-5.2l-6.3-5.3C29.3 35.1 26.8 36 24 36c-5.3 0-9.7-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.3 4.2-4.1 5.6l.1.1 6.3 5.3C39.2 37.4 44 32 44 24c0-1.3-.1-2.7-.4-3.5z" />
    </svg>
  );
}

function Consent({ onOpenTerms, onOpenPrivacy }) {
  return (
    <p className="public-consent">
      Ao continuar, você concorda com os{' '}
      <button type="button" className="landing-link" onClick={onOpenTerms}>Termos de Uso</button>
      {' '}e confirma ciência da{' '}
      <button type="button" className="landing-link" onClick={onOpenPrivacy}>Política de Privacidade</button>.
    </p>
  );
}

function ArcadeScreen() {
  return (
    <div className="public-screen" aria-hidden="true">
      <div className="public-screen__top">
        <span />
        <span />
        <span />
      </div>
      <pre>
        <span>def praticar():</span>
        {'\n    pensar()'}
        {'\n    '}
        <span>return</span>
        {' solucao'}
      </pre>
    </div>
  );
}

export default function LandingPage({
  page = 'home',
  error,
  setError,
  onOpenPrivacy,
  onOpenTerms,
  onBackHome,
}) {
  const menuId = useId();
  const titleRef = useRef(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const activePage = NAV.some((item) => item.page === page) ? page : '';

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    titleRef.current?.focus();
  }, [page]);

  const openPage = (hash) => {
    setMenuOpen(false);
    if (window.location.hash.replace('#', '') === hash) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      titleRef.current?.focus();
      return;
    }
    window.location.hash = hash;
  };

  const handleGoogleLogin = async () => {
    setError(null);
    setMenuOpen(false);
    setIsLoading(true);
    try {
      await loginWithGoogle(true);
    } catch (err) {
      setError(err.message || 'Falha ao autenticar com o Google.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="public">
      <a className="public-skip" href="#conteudo">Pular para o conteúdo</a>

      <header className="public-nav">
        <div className="public-nav__bar">
          <button type="button" className="public-logo" onClick={() => openPage('inicio')}>
            <span className="landing-logo__icon" aria-hidden="true">
              <Code2 size={16} />
            </span>
            <span className="landing-logo__text">
              <span className="landing-logo__python">PYTHON</span>
              <span className="landing-logo__arcade">ARCADE APC</span>
            </span>
          </button>

          <button
            type="button"
            className="public-burger"
            aria-expanded={menuOpen}
            aria-controls={menuId}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
            <span className="public-sr">{menuOpen ? 'Fechar menu' : 'Abrir menu'}</span>
          </button>

          <nav id={menuId} className={`public-nav__links ${menuOpen ? 'is-open' : ''}`} aria-label="Páginas do site">
            {NAV.map((item) => (
              <button
                key={item.page}
                type="button"
                className={`public-nav__link ${activePage === item.page ? 'is-active' : ''}`}
                aria-current={activePage === item.page ? 'page' : undefined}
                onClick={() => openPage(item.hash)}
              >
                {item.label}
              </button>
            ))}
            <button type="button" className="public-nav__enter" onClick={handleGoogleLogin} disabled={isLoading}>
              <GoogleMark />
              Entrar com Google
            </button>
          </nav>
        </div>
      </header>

      <main id="conteudo">
        {page === 'resources' && (
          <section className="public-section" aria-labelledby="titulo-recursos">
            <div className="public-section__head">
              <h1 id="titulo-recursos" ref={titleRef} tabIndex={-1}>Ferramentas para aprender do seu jeito.</h1>
              <p>Conheça os recursos que apoiam sua jornada de aprendizagem em programação.</p>
            </div>
            <div className="public-grid">
              {FEATURES.map(({ icon: Icon, title, text }) => (
                <article key={title} className="public-card">
                  <span className="public-card__icon" aria-hidden="true"><Icon size={20} /></span>
                  <h2>{title}</h2>
                  <p>{text}</p>
                </article>
              ))}
            </div>
            <div className="public-cta">
              <button type="button" className="public-btn public-btn--primary" onClick={handleGoogleLogin} disabled={isLoading}>
                Começar a estudar
              </button>
              <Consent onOpenTerms={onOpenTerms} onOpenPrivacy={onOpenPrivacy} />
            </div>
          </section>
        )}

        {page === 'how' && (
          <section className="public-section" aria-labelledby="titulo-passos">
            <div className="public-section__head">
              <h1 id="titulo-passos" ref={titleRef} tabIndex={-1}>Aprender programação é construir o raciocínio.</h1>
            </div>
            <ol className="public-steps public-steps--stack">
              {JOURNEY.map((text, index) => (
                <li key={text}>
                  <span>{String(index + 1).padStart(2, '0')}</span>
                  <h2>{text}</h2>
                </li>
              ))}
            </ol>
            <div className="public-note">
              <h2>Método socrático</h2>
              <p>O tutor utiliza perguntas e dicas para incentivar a reflexão, sem entregar o programa completo.</p>
              <h2>Modo Foco</h2>
              <p>O Modo Foco é uma preferência opcional de estudo. As respostas ficam curtas e avançam um passo de cada vez.</p>
            </div>
          </section>
        )}

        {page === 'about' && (
          <section className="public-section public-about" aria-labelledby="titulo-sobre">
            <div>
              <h1 id="titulo-sobre" ref={titleRef} tabIndex={-1}>Sobre o Python Arcade APC</h1>
              <p>
                O Python Arcade APC é um projeto educacional desenvolvido no contexto da disciplina de Algoritmos e Programação de Computadores (APC), da Universidade de Brasília.
              </p>
              <p>
                A iniciativa explora o uso de inteligência artificial e atividades práticas como apoio ao desenvolvimento do pensamento computacional e à aprendizagem introdutória de Python.
              </p>
              <p className="public-credit">Gabrielle Cristine Rodrigues e Silva</p>
            </div>
            <div>
              <h2>Princípios</h2>
              <ul className="public-principles">
                {PRINCIPLES.map((item) => <li key={item}>{item}</li>)}
              </ul>
            </div>
          </section>
        )}

        {page === 'story' && (
          <section className="public-section public-story" aria-labelledby="titulo-historia">
            <header className="public-story__intro">
              <h1 id="titulo-historia" ref={titleRef} tabIndex={-1}>Python Arcade APC</h1>
              <p className="public-story__lead">
                Aprendizagem, acessibilidade e formação docente em Computação.
              </p>
              <p>
                O projeto se coloca em uma discussão maior: acessibilidade, permanência na universidade e formação de professores que poderão ensinar Computação na educação básica.
              </p>
            </header>

            <div className="public-story__blocks">
              <article>
                <h2>A importância de APC</h2>
                <p>
                  A disciplina de <strong>Algoritmos e Programação de Computadores (APC)</strong> representa uma etapa fundamental da formação inicial em Computação na Universidade de Brasília (UnB). Na Licenciatura em Computação, constitui o primeiro contato estruturado dos estudantes com a programação, contribuindo para o desenvolvimento do pensamento computacional, do raciocínio lógico e da capacidade de resolver problemas por meio de algoritmos.
                </p>
                <p>
                  Ao longo da disciplina, os estudantes trabalham conteúdos que vão dos fundamentos da lógica computacional até funções, estruturas de dados e recursividade. Mais do que aprender a sintaxe de Python, são incentivados a interpretar problemas, desenvolver estratégias, testar hipóteses e compreender o funcionamento de suas próprias soluções.
                </p>
                <p>
                  Por ser um componente introdutório e estruturante, APC também representa uma oportunidade importante para fortalecer o acolhimento acadêmico, a autonomia e a continuidade dos estudos.
                </p>
              </article>

              <article>
                <h2>A trajetória 2026.1–2026.2</h2>
                <p>
                  O <strong>Python Arcade APC</strong> é uma iniciativa educacional desenvolvida no contexto da Universidade de Brasília, com atividades de desenvolvimento e aprimoramento ao longo dos semestres <strong>2026.1 e 2026.2</strong>.
                </p>
                <p>
                  A equipe é multidisciplinar e articula conhecimentos de Ciência da Computação, Educação, desenvolvimento tecnológico, design de interfaces, inteligência artificial e acessibilidade digital.
                </p>
                <p>
                  O objetivo é construir recursos educacionais que respeitem diferentes ritmos e formas de aprendizagem, com oportunidades de estudo mais contextualizadas, progressivas e acessíveis.
                </p>
                <p>
                  A plataforma reúne tutores de inteligência artificial com mediação socrática, geração personalizada de exercícios, atividades interativas e ferramentas de acompanhamento da aprendizagem.
                </p>
                <p>
                  Nessa abordagem, a tecnologia não substitui a atuação docente nem o raciocínio do estudante. Ela funciona como um instrumento complementar para apoiar a compreensão dos conteúdos e a construção de conhecimento.
                </p>
              </article>

              <article>
                <h2>Acessibilidade e permanência</h2>
                <p>
                  Aprender programação exige habilidades que se desenvolvem progressivamente. Interpretar enunciados, compreender estruturas algorítmicas e identificar erros pode representar desafios diferentes para cada estudante.
                </p>
                <p>
                  O Python Arcade APC busca contribuir para a redução dessas barreiras por meio de linguagem clara, exercícios contextualizados, feedback progressivo, recursos de acessibilidade e um Modo Foco, que permite interações mais objetivas e organizadas em pequenas etapas.
                </p>
                <p>
                  A proposta considera a diversidade de perfis de aprendizagem, incluindo estudantes que se beneficiam de estratégias de redução da sobrecarga cognitiva.
                </p>
                <p>
                  A permanência estudantil é um objetivo do projeto: oferecer apoio complementar no estudo de conteúdos fundamentais. Não é um resultado comprovado por pesquisa e não substitui as políticas institucionais de assistência e acessibilidade.
                </p>
              </article>

              <article>
                <h2>Formação docente</h2>
                <p>
                  A Licenciatura em Computação da UnB possui um papel que vai além da formação técnica em programação: preparar educadores capazes de ensinar Computação e integrar tecnologias digitais às práticas pedagógicas da educação básica.
                </p>
                <p>
                  Essa formação ganha relevância diante das diretrizes nacionais para o ensino de Computação nas escolas, incluindo as normas de Computação na Educação Básica e o complemento à Base Nacional Comum Curricular (BNCC).
                </p>
                <p>
                  Nesse cenário, o Python Arcade APC também representa uma possibilidade de experimentação de recursos didáticos digitais, metodologias ativas, aprendizagem baseada em problemas e uso responsável da inteligência artificial.
                </p>
                <p>
                  A iniciativa busca aproximar o desenvolvimento tecnológico da prática educativa e contribuir para a discussão sobre a formação inicial de professores, a elaboração de materiais acessíveis e o ensino de pensamento computacional.
                </p>
              </article>

              <article>
                <h2>Perspectivas acadêmicas</h2>
                <p>
                  Como iniciativa em desenvolvimento, o Python Arcade APC tem potencial para apoiar atividades de ensino, ações de extensão e futuras investigações. São perspectivas, não resultados já consolidados.
                </p>
                <p>
                  Entre as possibilidades estão oficinas de programação, produção de materiais didáticos, estudos sobre tutoria socrática com inteligência artificial e avaliação de estratégias de acessibilidade no ensino de Computação.
                </p>
                <p>
                  O compromisso é contribuir para uma aprendizagem de programação mais acessível, ativa e humana, valorizando tanto o desenvolvimento tecnológico quanto a formação de estudantes e futuros professores.
                </p>
              </article>
            </div>

            <footer className="public-story__refs">
              <h2>Referências institucionais</h2>
              <p>
                Documentos de contexto. A citação não indica parceria, chancela ou aprovação do projeto.
              </p>
              <ul>
                <li>
                  <a href="https://www.cic.unb.br/lic/ppc" target="_blank" rel="noreferrer">
                    Projeto Pedagógico da Licenciatura em Computação — UnB
                  </a>
                </li>
                <li>
                  <a href="https://www.cic.unb.br/lic/curriculo" target="_blank" rel="noreferrer">
                    Catálogo de disciplinas do CIC — UnB
                  </a>
                </li>
                <li>
                  <a href="https://www.gov.br/mec/pt-br/cne/pdf/resolucoes-do-cne/ceb/2022/rceb001_22.pdf" target="_blank" rel="noreferrer">
                    Normas de Computação na Educação Básica — MEC
                  </a>
                </li>
              </ul>
            </footer>
          </section>
        )}

        {page === 'contact' && (
          <section className="public-section" aria-labelledby="titulo-contato">
            <div className="public-section__head">
              <h1 id="titulo-contato" ref={titleRef} tabIndex={-1}>Entre em contato</h1>
              <p>Tem sugestões, dúvidas ou interesse em conhecer o projeto? Entre em contato com a equipe do Python Arcade APC.</p>
            </div>
            <div className="public-contact">
              <a href="mailto:pygamesunb@gmail.com">pygamesunb@gmail.com</a>
              <a href="https://github.com/pygamesunb-sudo/pygames-apc-unb" target="_blank" rel="noreferrer">
                github.com/pygamesunb-sudo/pygames-apc-unb
              </a>
            </div>
          </section>
        )}

        {page === 'privacy' && (
          <PrivacyPage onBack={onBackHome} onOpenTerms={onOpenTerms} />
        )}

        {page === 'terms' && (
          <TermsPage onBack={onBackHome} onOpenPrivacy={onOpenPrivacy} />
        )}

        {page === 'home' && (
          <section className="public-hero" aria-labelledby="titulo-principal">
            <div className="public-hero__copy">
              <h1 id="titulo-principal" ref={titleRef} tabIndex={-1}>
                Aprenda Python no seu ritmo.
                <span>Desenvolva seu raciocínio.</span>
              </h1>
              <p className="public-lead">
                Pratique programação com exercícios personalizados e tutores de IA que ajudam você a construir suas próprias soluções.
              </p>
              <div className="public-actions">
                <button type="button" className="public-btn public-btn--primary" onClick={handleGoogleLogin} disabled={isLoading}>
                  Começar com Google
                </button>
                <button type="button" className="public-btn public-btn--ghost" onClick={() => openPage('recursos')}>
                  Conhecer recursos
                </button>
              </div>
              <ArcadeScreen />
            </div>

            <div className="public-access">
              <h2>Comece sua jornada</h2>
              <p>Entre com sua conta Google para acessar suas ferramentas de aprendizagem.</p>
              {error && (
                <p className="public-alert" role="alert">
                  <span>{error}</span>
                  <button type="button" onClick={() => setError(null)} aria-label="Fechar aviso">×</button>
                </p>
              )}
              <button type="button" className="public-google" onClick={handleGoogleLogin} disabled={isLoading}>
                <GoogleMark />
                {isLoading ? 'Conectando...' : 'Continuar com Google'}
              </button>
              <Consent onOpenTerms={onOpenTerms} onOpenPrivacy={onOpenPrivacy} />
            </div>
          </section>
        )}
      </main>

      <footer className="public-footer">
        <div className="public-footer__brand">
          <strong>Python Arcade APC</strong>
          <p>Projeto educacional de programação.</p>
        </div>
        <nav aria-label="Links do rodapé">
          {NAV.map((item) => (
            <button key={item.page} type="button" onClick={() => openPage(item.hash)}>{item.footer || item.label}</button>
          ))}
          <a href="https://github.com/pygamesunb-sudo/pygames-apc-unb" target="_blank" rel="noreferrer">GitHub</a>
        </nav>
        <p className="public-footer__contact">
          <a href="mailto:pygamesunb@gmail.com">pygamesunb@gmail.com</a>
        </p>
      </footer>
    </div>
  );
}
