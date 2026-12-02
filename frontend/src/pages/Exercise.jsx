/**
 * pagina principal da interface (Exercise.jsx).
 * Branch comment: leitura academica do codigo, sem mudar o comportamento.
 */
import ProblemSolver from '../components/ProblemSolver';
import BackToHub from '../components/BackToHub';
import './Exercise.css';


/**
 * Tela de resolucao do problema gerado.
 */
export default function Exercise({ problem, onSubmit, isSubmitting, result, onBackToHub, onNewProblem, validationStatus, isGenerating, onDraftChange }) {
  return (
    <div className="exercise-container animate-fade-in">
      <div className="exercise-header">
        <div className="exercise-header__nav">
          <BackToHub onClick={onBackToHub} embedded />
          {!problem.ready_exercise && (
            <button className="btn-secondary" onClick={onNewProblem} id="back-btn" type="button">
              Novo Problema
            </button>
          )}
        </div>
        <div className="flex items-center gap-3">
          <span className="text-muted" style={{ fontSize: '0.85rem' }}>
            {problem.ready_exercise ? (
              <>Fonte: {problem.source_label || 'Pygames'} • <code className="font-mono text-secondary">#{problem.external_id}</code></>
            ) : (
              <>ID: <code className="font-mono text-secondary">{problem.problem_id || 'Gerando...'}</code></>
            )}
          </span>
        </div>
      </div>
      <ProblemSolver
        problem={problem}
        onSubmit={onSubmit}
        isSubmitting={isSubmitting}
        result={result}
        validationStatus={validationStatus}
        isGenerating={isGenerating}
        onDraftChange={onDraftChange}
      />
    </div>
  );
}
