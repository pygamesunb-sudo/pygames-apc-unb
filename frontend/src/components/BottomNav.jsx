/**
 * componente compartilhado da interface (BottomNav.jsx).
 * Branch comment: leitura academica do codigo, sem mudar o comportamento.
 */
import React from 'react';
import { Sparkles, Trophy, History, LogOut, BookOpen, Bot, GraduationCap, Shield, MessageCircleQuestion, LayoutGrid, MessagesSquare } from 'lucide-react';
import './BottomNav.css';


export default function BottomNav({ 
  view, 
  setView, 
  VIEW, 
  onLogout, 
  setError, 
  setResult 
}) {
  const handleNavClick = (targetView) => {
    setError(null);
    setResult(null);
    setView(targetView);
  };

  return (
    <nav className="bottom-nav show-on-mobile-flex">
      <button
        className={`bottom-nav-item ${view === VIEW.HUB ? 'bottom-nav-item--active' : ''}`}
        onClick={() => handleNavClick(VIEW.HUB)}
      >
        <LayoutGrid size={20} style={{ color: '#c4b5fd' }} />
        <span>Hub</span>
      </button>

      <button 
        className={`bottom-nav-item ${view === VIEW.MINIGAME ? 'bottom-nav-item--active' : ''}`}
        onClick={() => handleNavClick(VIEW.MINIGAME)}
      >
        <Sparkles size={20} style={{ color: '#10b981' }} />
        <span>Fliperama</span>
      </button>

      <button 
        className={`bottom-nav-item ${view === VIEW.LEADERBOARD ? 'bottom-nav-item--active' : ''}`}
        onClick={() => handleNavClick(VIEW.LEADERBOARD)}
      >
        <Trophy size={20} style={{ color: '#f59e0b' }} />
        <span>Ranking</span>
      </button>

      <button
        className={`bottom-nav-item ${view === VIEW.LEARNING ? 'bottom-nav-item--active' : ''}`}
        onClick={() => handleNavClick(VIEW.LEARNING)}
      >
        <GraduationCap size={20} style={{ color: '#22d3ee' }} />
        <span>Aprendizados</span>
      </button>

      <button
        type="button"
        className={`bottom-nav-item ${view === VIEW.CONVERSATIONS ? 'bottom-nav-item--active' : ''}`}
        aria-label="Minhas Conversas"
        onClick={() => handleNavClick(VIEW.CONVERSATIONS)}
      >
        <MessagesSquare size={20} style={{ color: '#94a3b8' }} />
        <span>Conversas</span>
      </button>

      <button 
        className={`bottom-nav-item ${view === VIEW.HISTORY ? 'bottom-nav-item--active' : ''}`}
        onClick={() => handleNavClick(VIEW.HISTORY)}
      >
        <History size={20} style={{ color: '#ec4899' }} />
        <span>Historico</span>
      </button>

      <button
        className={`bottom-nav-item ${view === VIEW.TUTORS ? 'bottom-nav-item--active' : ''}`}
        onClick={() => handleNavClick(VIEW.TUTORS)}
      >
        <Bot size={20} style={{ color: '#22d3ee' }} />
        <span style={{ lineHeight: 1.05, textAlign: 'center' }}>Tutores agentes de aprendizagem</span>
      </button>

      <button
        className={`bottom-nav-item ${view === VIEW.SOCRATIC ? 'bottom-nav-item--active' : ''}`}
        onClick={() => handleNavClick(VIEW.SOCRATIC)}
      >
        <MessageCircleQuestion size={20} style={{ color: '#a78bfa' }} />
        <span style={{ lineHeight: 1.05, textAlign: 'center' }}>Método socrático</span>
      </button>

      {/* Docs Mobile Link */}
      <button 
        className={`bottom-nav-item ${view === VIEW.DOCS ? 'bottom-nav-item--active' : ''}`}
        onClick={() => handleNavClick(VIEW.DOCS)}
      >
        <BookOpen size={20} style={{ color: '#6366f1' }} />
        <span>Docs</span>
      </button>

      <button
        className={`bottom-nav-item ${view === VIEW.PRIVACY ? 'bottom-nav-item--active' : ''}`}
        onClick={() => handleNavClick(VIEW.PRIVACY)}
      >
        <Shield size={20} style={{ color: '#94a3b8' }} />
        <span>Privacidade</span>
      </button>

      <button 
        className="bottom-nav-item"
        style={{ color: '#ef4444' }}
        onClick={onLogout}
      >
        <LogOut size={20} />
        <span>Sair</span>
      </button>
    </nav>
  );
}
