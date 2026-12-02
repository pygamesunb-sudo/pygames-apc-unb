import { Bot, FileCode, Gamepad2, MessageCircleQuestion, Sparkles } from 'lucide-react';
import '../features/tutors/tutors.css';
import './ToolsHub.css';

const TOOLS = [
  {
    key: 'tutors',
    title: 'Tutores IA',
    description: 'Aprenda com tutores especializados que orientam seu raciocínio passo a passo.',
    names: 'LOGAN, CAIO, DEBI, TITO e MIRA.',
    action: 'Acessar Tutores',
    icon: Bot,
    color: '#22d3ee',
  },
  {
    key: 'minigames',
    title: 'Minigames',
    description: 'Pratique conceitos de programação com atividades interativas.',
    action: 'Explorar Minigames',
    icon: Gamepad2,
    color: '#10b981',
  },
  {
    key: 'generator',
    title: 'Gerador de Exercícios',
    description: 'Crie exercícios personalizados por tema, conteúdo e dificuldade.',
    action: 'Gerar Exercício',
    icon: Sparkles,
    color: '#a78bfa',
  },
  {
    key: 'exam',
    title: 'Prova com Tutoria',
    description: 'Importe uma prova em XML disponibilizada pelo professor e estude cada questão com o apoio dos Tutores IA.',
    action: 'Importar Prova',
    icon: FileCode,
    color: '#f59e0b',
  },
];

export default function ToolsHub({ destinations, onOpen }) {
  return (
    <section className="tutors-page animate-fade-in" aria-labelledby="tools-hub-title">
      <header className="tutors-page__intro">
        <h2 id="tools-hub-title">Hub de Ferramentas</h2>
        <p>Escolha como você quer praticar e aprender programação.</p>
      </header>

      <div className="tools-hub-grid">
        {TOOLS.map((tool) => {
          const Icon = tool.icon;
          return (
            <article key={tool.key} className="card tutor-card">
              <span className="tutor-card__icon" style={{ color: tool.color }} aria-hidden="true">
                <Icon size={22} />
              </span>
              <h3 className="tutor-card__title">{tool.title}</h3>
              <p className="tutor-card__description">{tool.description}</p>
              {tool.names && <p className="tutor-card__description">{tool.names}</p>}
              <button
                type="button"
                className="btn-primary"
                onClick={() => onOpen(destinations[tool.key])}
              >
                {tool.action}
              </button>
            </article>
          );
        })}
      </div>

      {destinations.socratic && (
        <p>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => onOpen(destinations.socratic)}
          >
            <MessageCircleQuestion size={16} aria-hidden="true" />
            Método socrático
          </button>
        </p>
      )}
    </section>
  );
}
