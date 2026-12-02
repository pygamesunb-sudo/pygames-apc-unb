/**
 * peca de tela dos tutores (ExerciseGeneratorForm.jsx).
 * Branch comment: leitura academica do codigo, sem mudar o comportamento.
 */
import { useId, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { playUiSound, rollSurprise } from '../../../components/surpriseRoll';
import { drawMiraSurprise } from '../surpriseMira';
import {
  EXERCISE_DIFFICULTIES,
  EXERCISE_TOPICS,
  INPUT_TYPES,
  OUTPUT_TYPES,
  THEME_SUGGESTIONS,
} from '../tutorExerciseModel';
import '../../../components/surpriseButton.css';

export default function ExerciseGeneratorForm({
  theme,
  topic,
  difficulty,
  inputType,
  outputType,
  busy,
  onTheme,
  onTopic,
  onDifficulty,
  onInputType,
  onOutputType,
  onGenerate,
}) {
  const themeId = useId();
  const topicId = useId();
  const inputId = useId();
  const outputId = useId();
  const [rolling, setRolling] = useState(false);
  const canGenerate = theme.trim() && topic && difficulty && inputType && outputType && !busy && !rolling;

  const surprise = () => {
    if (busy || rolling) return;
    playUiSound('click');
    rollSurprise({
      pick: () => drawMiraSurprise(),
      onValue: (choice) => {
        onTheme(choice.theme);
        onTopic(choice.topic);
        onDifficulty(choice.difficulty);
        onInputType(choice.inputType);
        onOutputType(choice.outputType);
        playUiSound('roll');
      },
      onStart: () => setRolling(true),
      onFinish: () => {
        setRolling(false);
        playUiSound('success');
      },
    });
  };

  return (
    <form
      className="card tutor-exercise__setup"
      onSubmit={(event) => {
        event.preventDefault();
        if (canGenerate) onGenerate();
      }}
    >
      <label htmlFor={themeId}>Tema da história</label>
      <div className="tutor-exercise__theme-row">
        <input
          id={themeId}
          className="tutor-exercise__select"
          value={theme}
          maxLength={80}
          placeholder="Digite um tema, como parque de diversões"
          onChange={(event) => onTheme(event.target.value)}
          disabled={busy || rolling}
        />
        <button
          type="button"
          className={`btn-surprise cyber-surprise-btn ${rolling ? 'rolling' : ''}`}
          onClick={surprise}
          disabled={busy || rolling}
        >
          <Sparkles size={16} className={rolling ? 'animate-spin' : ''} aria-hidden="true" />
          <span>{rolling ? 'Sorteando...' : 'Surpreenda-me'}</span>
        </button>
      </div>
      <div className="tutor-exercise__quick" role="group" aria-label="Sugestões de tema">
        {THEME_SUGGESTIONS.map((item) => (
          <button
            key={item}
            type="button"
            className={`suggestion-filter-btn ${theme === item ? 'suggestion-filter-btn--active' : ''}`}
            onClick={() => onTheme(item)}
            disabled={busy || rolling}
          >
            {item}
          </button>
        ))}
      </div>

      <label htmlFor={topicId}>Conteúdo de APC</label>
      <select
        id={topicId}
        className="tutor-exercise__select"
        value={topic}
        onChange={(event) => onTopic(event.target.value)}
        disabled={busy || rolling}
      >
        {EXERCISE_TOPICS.map((item) => (
          <option key={item.id} value={item.id}>{item.label}</option>
        ))}
      </select>
      <p className="tutor-exercise__objectives">
        {(EXERCISE_TOPICS.find((item) => item.id === topic)?.objectives || []).join(' · ')}
      </p>

      <p className="tutor-exercise__label" id="tutor-exercise-difficulty">Dificuldade</p>
      <div className="tutor-exercise__difficulties" role="group" aria-labelledby="tutor-exercise-difficulty">
        {EXERCISE_DIFFICULTIES.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`suggestion-filter-btn ${difficulty === item.id ? 'suggestion-filter-btn--active' : ''}`}
            aria-pressed={difficulty === item.id}
            onClick={() => onDifficulty(item.id)}
            disabled={busy || rolling}
          >
            {item.label}
          </button>
        ))}
      </div>

      <label htmlFor={inputId}>Tipo de entrada</label>
      <select
        id={inputId}
        className="tutor-exercise__select"
        value={inputType}
        onChange={(event) => onInputType(event.target.value)}
        disabled={busy || rolling}
      >
        {INPUT_TYPES.map((item) => (
          <option key={item.id} value={item.id}>{item.label}</option>
        ))}
      </select>

      <label htmlFor={outputId}>Tipo de saída</label>
      <select
        id={outputId}
        className="tutor-exercise__select"
        value={outputType}
        onChange={(event) => onOutputType(event.target.value)}
        disabled={busy || rolling}
      >
        {OUTPUT_TYPES.map((item) => (
          <option key={item.id} value={item.id}>{item.label}</option>
        ))}
      </select>

      <button type="submit" className="btn-primary" disabled={!canGenerate}>
        {busy ? 'Gerando exercício...' : 'Gerar exercício'}
      </button>
    </form>
  );
}
