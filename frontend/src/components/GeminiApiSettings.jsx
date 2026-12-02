import { useEffect, useId, useRef, useState } from 'react';
import { Eye, EyeOff, User, X } from 'lucide-react';
import {
  readGeminiSettings,
  removeGeminiSettings,
  saveGeminiSettings,
} from '../services/geminiKeySession';
import './GeminiApiSettings.css';

function profileRows(currentUser, userProfile) {
  const rows = [];
  const name = currentUser?.displayName || userProfile?.name;
  const email = currentUser?.email;
  if (name) rows.push(['Nome', name]);
  if (email) rows.push(['E-mail', email]);
  if (typeof userProfile?.coding_points === 'number') rows.push(['XP acumulado', String(userProfile.coding_points)]);
  if (Array.isArray(userProfile?.solved_problems)) {
    rows.push(['Desafios resolvidos', String(userProfile.solved_problems.length)]);
  }
  if (typeof userProfile?.total_score === 'number') rows.push(['Pontuação total', String(userProfile.total_score)]);
  if (userProfile?.games) {
    rows.push(['Doodle Jump', `${userProfile.games.doodle || 0} pts`]);
    rows.push(['Snake.py', `${userProfile.games.snake || 0} pts`]);
    rows.push(['Bug Invaders', `${userProfile.games.invaders || 0} pts`]);
  }
  return rows;
}

function playerInitials(currentUser) {
  const name = String(currentUser?.displayName || '').trim();
  const parts = name.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  const email = String(currentUser?.email || '').trim();
  return email ? email[0].toUpperCase() : '';
}

function PlayerAvatar({ currentUser }) {
  const photo = typeof currentUser?.photoURL === 'string' ? currentUser.photoURL.trim() : '';
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
  }, [photo]);

  if (photo && !failed) {
    return (
      <img
        src={photo}
        alt=""
        width={48}
        height={48}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
      />
    );
  }

  const initials = playerInitials(currentUser);
  return (
    <span className="gemini-settings__avatar" aria-hidden="true">
      {initials || <User size={20} />}
    </span>
  );
}

function keyStatusLabel(settings) {
  if (settings.useCustomKey) return 'Chave Gemini personalizada ativa.';
  if (settings.hasCustomKey) return 'Chave pessoal configurada — usando chave padrão.';
  return 'Nenhuma chave pessoal cadastrada.';
}

export default function GeminiApiSettings({ open, onClose, currentUser, userProfile, onOpenConversations }) {
  const titleId = useId();
  const fieldId = useId();
  const closeRef = useRef(null);
  const keyRef = useRef(null);
  const [key, setKey] = useState('');
  const [enabled, setEnabled] = useState(false);
  const [visible, setVisible] = useState(false);
  const [saved, setSaved] = useState(() => readGeminiSettings());
  const [notice, setNotice] = useState('');
  const [warning, setWarning] = useState('');

  useEffect(() => {
    if (!open) return undefined;
    const current = readGeminiSettings();
    setKey(current.key);
    setEnabled(current.enabled);
    setSaved(current);
    setVisible(false);
    setNotice('');
    setWarning('');
    closeRef.current?.focus();

    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const rows = profileRows(currentUser, userProfile);
  const status = keyStatusLabel(saved);

  const save = () => {
    const typed = keyRef.current?.value ?? key;
    const result = saveGeminiSettings({ key: typed, enabled });
    if (!result.ok) {
      setWarning('Informe a chave para utilizar a opção personalizada.');
      setNotice('');
      return;
    }
    setKey(result.key);
    setEnabled(result.enabled);
    setSaved(result);
    setWarning('');
    setNotice('Configuração salva nesta aba.');
  };

  const remove = () => {
    const result = removeGeminiSettings();
    setKey(result.key);
    setEnabled(result.enabled);
    setSaved(result);
    setVisible(false);
    setWarning('');
    setNotice('Chave removida. As chamadas voltam ao comportamento padrão.');
  };

  return (
    <div className="gemini-settings" role="presentation" onClick={onClose}>
      <section
        className="gemini-settings__panel card"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(event) => event.stopPropagation()}
      >
        <header className="gemini-settings__header">
          <h2 id={titleId}>Configurações</h2>
          <button
            ref={closeRef}
            type="button"
            className="btn-secondary gemini-settings__close"
            onClick={onClose}
            aria-label="Fechar configurações"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </header>

        <section className="gemini-settings__block" aria-labelledby={`${titleId}-profile`}>
          <h3 id={`${titleId}-profile`}>Perfil do Jogador</h3>
          <p className="gemini-settings__hint">Informações pessoais e progresso educacional.</p>
          <div className="gemini-settings__identity">
            <PlayerAvatar currentUser={currentUser} />
            <dl>
              {rows.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </div>
          {rows.length === 0 && (
            <p className="gemini-settings__hint">Nenhum dado de perfil disponível nesta sessão.</p>
          )}
          <button type="button" className="btn-secondary gemini-settings__conversations" onClick={() => onOpenConversations?.()}>
            Minhas Conversas
          </button>
        </section>

        <section className="gemini-settings__block" aria-labelledby={`${titleId}-key`}>
          <h3 id={`${titleId}-key`}>Custom AI Key</h3>
          <p className="gemini-settings__hint">Gerenciamento da chave pessoal do Google Gemini.</p>
        <p className={`gemini-settings__status ${saved.useCustomKey ? 'gemini-settings__status--on' : ''}`}>
          {status}
        </p>

        <label className="gemini-settings__toggle" htmlFor={`${fieldId}-toggle`}>
          <input
            id={`${fieldId}-toggle`}
            type="checkbox"
            checked={enabled}
            onChange={(event) => setEnabled(event.target.checked)}
          />
          Utilizar minha própria chave
        </label>

        <label htmlFor={fieldId}>Sua chave da API Gemini</label>
        <div className="gemini-settings__field">
          <input
            ref={keyRef}
            id={fieldId}
            className="input"
            name="gemini-api-key"
            type={visible ? 'text' : 'password'}
            autoComplete="off"
            spellCheck="false"
            value={key}
            onChange={(event) => setKey(event.target.value)}
            onInput={(event) => setKey(event.target.value)}
          />
          <button
            type="button"
            className="btn-secondary gemini-settings__reveal"
            onClick={() => setVisible((current) => !current)}
            aria-pressed={visible}
            aria-label={visible ? 'Ocultar chave' : 'Mostrar chave'}
          >
            {visible ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
          </button>
        </div>

        <p className="gemini-settings__hint">
          A chave fica apenas na memória desta aba e segue nas chamadas Gemini já existentes.
          Ela não é gravada no servidor.
        </p>

        <a
          className="gemini-settings__link"
          href="https://aistudio.google.com/apikey"
          target="_blank"
          rel="noreferrer"
        >
          Obter chave no Google AI Studio
        </a>

        {warning && <p className="gemini-settings__warning" role="alert">{warning}</p>}
        {notice && <p className="gemini-settings__notice">{notice}</p>}

        <div className="gemini-settings__actions">
          <button type="button" className="btn-primary" onClick={save}>
            Salvar configuração
          </button>
          <button type="button" className="btn-secondary" onClick={remove}>
            Remover chave
          </button>
        </div>
        </section>
      </section>
    </div>
  );
}
