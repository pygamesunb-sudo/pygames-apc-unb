/**
 * Troca as telas do aplicativo conforme o hash e a sessao do aluno.
 * Branch comment: leitura academica do codigo, sem mudar o comportamento.
 */
import { useState, useEffect } from 'react';
import { 
  Play, 
  Terminal, 
  Award, 
  Trophy, 
  History, 
  LogOut, 
  ArrowRight, 
  Sparkles, 
  Code,
  User,
  BookOpen
} from 'lucide-react';
import Home from './pages/Home';
import Exercise from './pages/Exercise';
import MiniGame from './components/MiniGame';
import Leaderboard from './components/Leaderboard';
import SubmissionHistory from './components/SubmissionHistory';
import ApiDocs from './pages/ApiDocs';
import PrivacyPage from './pages/PrivacyPage';
import TermsPage from './pages/TermsPage';
import SocraticPage from './pages/SocraticPage';
import LandingPage from './components/LandingPage';
import Navbar from './components/Navbar';
import BottomNav from './components/BottomNav';
import LoadingView from './components/LoadingView';
import Tutors from './features/tutors/pages/Tutors';
import ToolsHub from './pages/ToolsHub';
import ExamTutor from './features/examTutor/pages/ExamTutor';
import GeminiApiSettings from './components/GeminiApiSettings';
import FloatingTutor from './features/tutors/components/FloatingTutor';
import MyConversations from './features/conversations/MyConversations';
import { resumeTarget } from './features/conversations/conversationLibrary';
import { writeConversationInUrl } from './features/tutors/tutorHistory';
import { markReadyExerciseProgress } from './features/readyExercises/services/readyExercisesApi';


import { generateProblemStream, generateProblem, validateProblem, reviewProblem, submitCode, getUserProfile } from './services/api';
import { parsePartialJson } from './utils/partialJsonParser';
import { auth, logout } from './services/firebase';
import { VIEW, goToHub, isLegacyHomeHash, resolveAuthenticatedView, resolveGuestView } from './navigation';
import BackToHub from './components/BackToHub';
import './App.css';

export default function App() {
  const [view, setView] = useState(() => {
    const hash = window.location.hash.replace('#', '');
    return resolveAuthenticatedView(hash, { hasProblem: false }) || VIEW.HUB;
  });
  const [problem, setProblem] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [isProblemReady, setIsProblemReady] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [validationStatus, setValidationStatus] = useState(''); // '', 'validating', 'reviewing', 'validated'
  const [phase, setPhase] = useState('');
  const [currentUser, setCurrentUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [exerciseCode, setExerciseCode] = useState('');
  const [apiSettingsOpen, setApiSettingsOpen] = useState(false);
  const [assistantResume, setAssistantResume] = useState(null);
  const [guestDoc, setGuestDoc] = useState(() => resolveGuestView(window.location.hash.replace('#', '')));

  useEffect(() => {
    if (currentUser) return undefined;
    const read = () => setGuestDoc(resolveGuestView(window.location.hash.replace('#', '')));
    read();
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, [currentUser]);

  // Sincroniza hash da URL somente quando o usuario estiver logado
  useEffect(() => {
    if (!currentUser) return;
    if (window.location.hash !== `#${view}`) {
      window.location.hash = view;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [view, currentUser]);

  // Escuta o evento hashchange do navegador para suportar botões de Voltar / Avançar
  useEffect(() => {
    if (!currentUser) return;

    const handleHashChange = () => {
      const hash = window.location.hash.replace('#', '');
      if (isLegacyHomeHash(hash)) {
        setView(VIEW.HUB);
        goToHub();
        return;
      }
      const next = resolveAuthenticatedView(hash, { hasProblem: Boolean(problem) });
      if (next) setView(next);
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [problem, currentUser]);

  // ETA dinamico e preciso
  const [eta, setEta] = useState(180);

  // Auto-redireciona para o exercicio ao terminar se o usuario nao estiver jogando
  useEffect(() => {
    if (isProblemReady && view !== VIEW.EXERCISE && view !== VIEW.MINIGAME && view !== VIEW.HUB) {
      setView(VIEW.EXERCISE);
      setIsProblemReady(false);
    }
  }, [isProblemReady, view]);

  // Monitora estado de login — nao bloqueia a UI com spinner
  useEffect(() => {
    if (!auth) return;

    let active = true;
    let sawSignedOut = false;
    let authReady = false;

    const applyUser = (user) => {
      if (!active) return;
      if (!user) {
        sawSignedOut = true;
        setCurrentUser(null);
        setUserProfile(null);
        localStorage.removeItem('gemini_api_key');
        localStorage.removeItem('use_custom_key');
        return;
      }

      const hash = window.location.hash.replace('#', '');
      const justLoggedIn = authReady && sawSignedOut;
      sawSignedOut = false;
      if (justLoggedIn || isLegacyHomeHash(hash)) {
        setView(VIEW.HUB);
        goToHub();
      }

      setCurrentUser(user);
      getUserProfile()
        .then((profile) => {
          if (!active) return;
          setUserProfile(profile);
          if (profile.gemini_api_key !== undefined) {
            if (profile.gemini_api_key) {
              localStorage.setItem('gemini_api_key', profile.gemini_api_key);
            } else {
              localStorage.removeItem('gemini_api_key');
            }
          }
          if (profile.use_custom_key !== undefined) {
            localStorage.setItem('use_custom_key', profile.use_custom_key ? 'true' : 'false');
          }
        })
        .catch((err) => {
          console.error('Falha ao carregar perfil do usuario logado:', err);
        });
    };

    const unsubscribe = auth.onAuthStateChanged(applyUser);

    if (typeof auth.authStateReady === 'function') {
      auth.authStateReady().then(() => {
        if (!active) return;
        applyUser(auth.currentUser);
        authReady = true;
      });
    } else {
      authReady = true;
    }

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  // Timer do ETA
  useEffect(() => {
    if (view !== 'loading') {
      setEta(180);
      setPhase('Agente 1: Iniciando conexao com o OpenRouter...');
      return;
    }

    const interval = setInterval(() => {
      setEta((prevEta) => {
        const nextEta = prevEta - 1;
        
        if (nextEta > 100) {
          setPhase('Agente 1: Gerando enunciado, casos de teste e solucao em Python...');
        } else if (nextEta > 20) {
          setPhase('Agentes 2 & 3: Executando solucao em Python e revisando qualidade...');
        } else if (nextEta > 5) {
          setPhase('Consolidando: Salvando o problema de programacao verificado...');
        } else {
          setPhase('Finalizando: Carregando area de exercicios...');
        }

        if (nextEta <= 3) {
          return 3;
        }
        return nextEta;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [view]);

  const handleGenerate = async (topic, difficulty) => {
    setError(null);
    setResult(null);
    setIsProblemReady(false);
    setIsGenerating(true);
    setValidationStatus('');
    
    // Inicia imediatamente a tela de exercicio com conteudo parcial
    setProblem({ title: 'Pensando...', description: 'Aguarde, gerando problema...', hints: [], test_cases: [], difficulty, topic });
    setView(VIEW.EXERCISE);

    let rawJson = "";
    let completeProblem = null;
    let fallbackUsed = false;

    try {
      try {
        await generateProblemStream(topic, difficulty, (chunk) => {
          rawJson += chunk;
          const partialData = parsePartialJson(rawJson);
          console.log("App.jsx onChunk callback: partial description length =", partialData?.description?.length, "title =", partialData?.title);
          setProblem(prev => ({ ...prev, ...partialData, difficulty, topic }));
        });
        
        try {
          completeProblem = JSON.parse(rawJson);
        } catch (e) {
          completeProblem = parsePartialJson(rawJson);
        }
      } catch (streamErr) {
        if (streamErr.status === 404) {
          console.warn("Streaming endpoint not found, falling back to traditional generation...");
          fallbackUsed = true;
          completeProblem = await generateProblem(topic, difficulty);
        } else {
          throw streamErr;
        }
      }

      if (!completeProblem || !completeProblem.title || !completeProblem.description) {
        throw new Error("Não foi possível gerar um problema de programação válido (JSON corrompido ou incompleto). Por favor, tente novamente.");
      }

      setProblem({ ...completeProblem, difficulty, topic });

      if (fallbackUsed) {
        // No backend antigo/tradicional, a validação e persistência são feitas inteiramente no servidor.
        setValidationStatus('validated');
        setIsProblemReady(true);
      } else {
        // Inicia a validacao local pos-streaming (backend com streaming e microsserviços de validação)
        setValidationStatus('validating');
        const valResponse = await validateProblem(completeProblem.solution || "", completeProblem.test_cases || []);
        
        if (valResponse.passed) {
          setValidationStatus('validated');
          setIsProblemReady(true);
        } else {
          setValidationStatus('reviewing');
          const reviewedProblem = await reviewProblem(completeProblem);
          setProblem(reviewedProblem);
          setValidationStatus('validated');
          setIsProblemReady(true);
        }
      }

    } catch (err) {
      const msg = err.message || 'Erro ao gerar o problema. Tente novamente.';
      setError(msg);
      setView(VIEW.HUB);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSubmit = async (code) => {
    if (!problem) return;
    if (problem.ready_exercise) {
      setIsSubmitting(true);
      setResult(null);
      try {
        await markReadyExerciseProgress(problem.problem_id, 'completed');
        setResult({
          ready_practice: true,
          message: 'Prática registrada. Isso fica no seu progresso e não entra no ranking.',
        });
      } catch (err) {
        setError('Não conseguimos registrar a prática agora.');
      } finally {
        setIsSubmitting(false);
      }
      return;
    }
    setIsSubmitting(true);
    setResult(null);
    try {
      const data = await submitCode(problem.problem_id, code);
      setResult(data);
      // Sincroniza os novos pontos obtidos localmente no perfil
      if (userProfile) {
        setUserProfile(prev => ({
          ...prev,
          coding_points: data.coding_points !== undefined ? data.coding_points : prev.coding_points,
          total_score: data.total_score !== undefined ? data.total_score : prev.total_score
        }));
      }
    } catch (err) {
      const msg = err?.response?.data?.detail || 'Erro ao submeter o codigo.';
      setError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const openHub = () => {
    setProblem(null);
    setResult(null);
    setError(null);
    setIsProblemReady(false);
    setView(VIEW.HUB);
    goToHub();
    if (currentUser) {
      getUserProfile()
        .then(profile => setUserProfile(profile))
        .catch(err => console.error(err));
    }
  };

  const openGenerator = () => {
    setProblem(null);
    setResult(null);
    setError(null);
    setIsProblemReady(false);
    setView(VIEW.GENERATOR);
  };

  const handleLogout = async () => {
    setView(VIEW.HUB);
    goToHub();
    try {
      await logout();
    } catch (e) {
      console.error(e);
    }
  };

  const handleSelectProblem = (selected) => {
    setError(null);
    setResult(null);
    setProblem(selected);
    setView(VIEW.EXERCISE);
  };

  const openPublicDoc = (hash) => {
    window.location.hash = hash;
  };

  const closePublicDoc = () => {
    window.location.hash = 'inicio';
  };

  if (!currentUser) {
    return (
      <LandingPage
        page={guestDoc}
        error={error}
        setError={setError}
        onOpenPrivacy={() => openPublicDoc(VIEW.PRIVACY)}
        onOpenTerms={() => openPublicDoc(VIEW.TERMS)}
        onBackHome={closePublicDoc}
      />
    );
  }

  return (
    <div className="app-layout">
      {/* Navbar com links de menu e API Docs */}
      <Navbar 
        view={view}
        setView={setView}
        VIEW={VIEW}
        currentUser={currentUser}
        userProfile={userProfile}
        onLogout={handleLogout}
        onOpenApiSettings={() => setApiSettingsOpen(true)}
        onCloseApiSettings={() => setApiSettingsOpen(false)}
        apiSettingsOpen={apiSettingsOpen}
        setError={setError}
        setResult={setResult}
      />
      <GeminiApiSettings
        open={apiSettingsOpen}
        onClose={() => setApiSettingsOpen(false)}
        currentUser={currentUser}
        userProfile={userProfile}
        onOpenConversations={() => {
          setApiSettingsOpen(false);
          setView(VIEW.CONVERSATIONS);
        }}
      />

      {/* Conteudo Principal */}
      <main className="main-content">
        <div className="container">
          {/* Banner de erro global */}
          {error && (
            <div className="error-banner animate-fade-in">
              <span>{error}</span>
              <button onClick={() => setError(null)} className="error-close">x</button>
            </div>
          )}

          {view === VIEW.GENERATOR && (
            <Home
              mode="generator"
              onGenerate={handleGenerate}
              onSelectProblem={handleSelectProblem}
              isLoading={isGenerating}
              userProfile={userProfile}
              currentUser={currentUser}
              onOpenSettings={() => setApiSettingsOpen(true)}
              onBack={openHub}
            />
          )}

          {view === VIEW.LOADING && (
            <LoadingView
              isProblemReady={isProblemReady}
              phase={phase}
              eta={eta}
              userProfile={userProfile}
              setView={setView}
              VIEW={VIEW}
              setIsProblemReady={setIsProblemReady}
              onBackToHub={openHub}
            />
          )}

          {view === VIEW.EXERCISE && problem && (
            <Exercise
              problem={problem}
              onSubmit={handleSubmit}
              isSubmitting={isSubmitting}
              result={result}
              onBackToHub={openHub}
              onNewProblem={openGenerator}
              validationStatus={validationStatus}
              isGenerating={isGenerating}
              onDraftChange={setExerciseCode}
            />
          )}

          {view === VIEW.TUTORS && (
            <Tutors onBackToHub={openHub} />
          )}

          {view === VIEW.EXAM && (
            <ExamTutor onBackToHub={openHub} />
          )}

          {view === VIEW.HUB && (
            <ToolsHub
              destinations={{
                tutors: VIEW.TUTORS,
                minigames: VIEW.MINIGAME,
                generator: VIEW.GENERATOR,
                exam: VIEW.EXAM,
                socratic: VIEW.SOCRATIC,
              }}
              onOpen={setView}
            />
          )}

          {view === VIEW.MINIGAME && (
            <div className="loading-view animate-fade-in" style={{ width: '100%' }}>
              <div className="arcade-header flex items-center justify-between w-full" style={{ marginBottom: 20, maxWidth: 900, gap: 12, flexWrap: 'wrap' }}>
                <BackToHub onClick={openHub} embedded />
                <h2 style={{ margin: 0, color: '#f8fafc', fontWeight: 600 }}>Modo Arcade Retro</h2>
              </div>
              <MiniGame 
                visible={true} 
                isProblemReady={isProblemReady}
                userProfile={userProfile}
                onGoToExercise={() => {
                  setView(VIEW.EXERCISE);
                  setView(VIEW.EXERCISE);
                  setIsProblemReady(false);
                }}
              />
            </div>
          )}

          {(view === VIEW.LEADERBOARD || view === VIEW.LEARNING) && (
            <Leaderboard
              key={view}
              onBack={openHub}
              initialBoard={view === VIEW.LEARNING ? 'learning' : 'score'}
            />
          )}

          {view === VIEW.HISTORY && (
            <SubmissionHistory onBack={openHub} />
          )}

          {view === VIEW.CONVERSATIONS && (
            <MyConversations
              onBackToHub={openHub}
              onNewConversation={() => {
                writeConversationInUrl('');
                setView(VIEW.TUTORS);
              }}
              onResume={(item) => {
                const target = resumeTarget(item);
                if (!target || target.createsConversation) return;
                if (target.kind === 'assistant') {
                  setAssistantResume({ id: target.conversationId, nonce: Date.now() });
                  return;
                }
                if (target.kind === 'tutor') {
                  writeConversationInUrl(target.conversationId);
                  setView(VIEW.TUTORS);
                }
              }}
            />
          )}

          {/* Rota para Documentação da API */}
          {view === VIEW.DOCS && (
            <ApiDocs 
              currentUser={currentUser}
              userProfile={userProfile}
              setUserProfile={setUserProfile}
              onBackToHub={openHub}
            />
          )}

          {view === VIEW.PRIVACY && (
            <PrivacyPage onBackToHub={openHub} onOpenTerms={() => setView(VIEW.TERMS)} />
          )}

          {view === VIEW.TERMS && (
            <TermsPage onBackToHub={openHub} onOpenPrivacy={() => setView(VIEW.PRIVACY)} />
          )}

          {view === VIEW.SOCRATIC && (
            <SocraticPage onBackToHub={openHub} />
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="footer">
        <div className="container">
          <p>Python Arcade APC &mdash; Problemas gerados por IA, revisados por pares LLM.</p>
        </div>
      </footer>

      <FloatingTutor
        problemId={view === VIEW.EXERCISE ? problem?.problem_id : null}
        code={view === VIEW.EXERCISE ? exerciseCode : null}
        raised={(isGenerating && view !== VIEW.LOADING) || (isProblemReady && view !== VIEW.EXERCISE && view !== VIEW.LOADING)}
        resumeRequest={assistantResume}
      />

      {/* Floating Action Button (FAB) de Progresso da IA */}
      {((isGenerating && view !== VIEW.LOADING) || (isProblemReady && view !== VIEW.EXERCISE && view !== VIEW.LOADING)) && (
        <button 
          className={`floating-generator-fab ${isProblemReady ? 'floating-generator-fab--ready' : ''}`}
          onClick={() => {
            if (isProblemReady) {
              setView(VIEW.EXERCISE);
              setIsProblemReady(false);
            } else {
              setView(VIEW.LOADING);
            }
          }}
        >
          {isProblemReady ? (
            <>
              <Sparkles size={16} className="animate-pulse" style={{ color: '#10b981' }} />
              <span>Desafio Pronto! Iniciar</span>
            </>
          ) : (
            <>
              <div className="spinner" style={{ width: 14, height: 14, borderColor: '#6366f1' }} />
              <span>Gerando Desafio: {eta}s</span>
            </>
          )}
        </button>
      )}

      {/* Barra de Navegação Inferior (Bottom Navigation Bar) - Visível apenas no Mobile */}
      <BottomNav 
        view={view}
        setView={setView}
        VIEW={VIEW}
        onLogout={handleLogout}
        setError={setError}
        setResult={setResult}
      />
    </div>
  );
}
