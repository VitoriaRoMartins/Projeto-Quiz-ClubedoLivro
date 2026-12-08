import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';
import {
  ShieldCheck,
  Lock,
  User,
  LogOut,
  ArrowLeft,
  Trophy,
  Users,
  RefreshCw,
  Trash2,
  Download,
  Copy,
  Check,
  Eye,
  EyeOff,
  Crown,
  Sparkles,
  Wifi,
  BookOpen,
  Settings,
  Database,
  CheckCircle2,
  Tv,
} from 'lucide-react';
import { QuizConfig } from '../config/presets';
import { PlayerRecord, quizStore } from '../utils/realtimeStore';
import { AvatarPreview } from './AvatarSystem';
import { sound } from '../utils/sound';

interface PresenterScreenProps {
  config: QuizConfig;
  players: PlayerRecord[];
  roomCode: string;
  setRoomCode: (code: string) => void;
  onExit: () => void;
}

type PresenterTab = 'LEADERBOARD' | 'QUESTIONS' | 'PODIUM' | 'SETTINGS';

const OPTION_LABELS = ['A', 'B', 'C', 'D'];

// Credenciais padrão do apresentador (podem ser sobrescritas via Vercel Env Vars)
const VALID_USERS = ['admin', 'vitoria', 'apresentador'];
const DEFAULT_HOST_PASSWORD =
  import.meta.env.VITE_HOST_PASSWORD || 'clube2026';

export const PresenterScreen: React.FC<PresenterScreenProps> = ({
  config,
  players,
  roomCode,
  setRoomCode,
  onExit,
}) => {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    return sessionStorage.getItem('clube_host_auth') === 'true';
  });

  // Estado do formulário de login
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState('');

  // Estado do painel autenticado
  const [activeTab, setActiveTab] = useState<PresenterTab>('LEADERBOARD');
  const [showAnswers, setShowAnswers] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Credenciais opcionais Supabase (fallback local)
  const [supaUrl, setSupaUrl] = useState(
    localStorage.getItem('quiz_supabase_url') || ''
  );
  const [supaKey, setSupaKey] = useState(
    localStorage.getItem('quiz_supabase_key') || ''
  );
  const [savedSupa, setSavedSupa] = useState(false);

  // Sincronização periódica de segurança enquanto o apresentador estiver no painel
  useEffect(() => {
    if (!isAuthenticated) return;
    quizStore.syncFromCloud();
    const interval = setInterval(() => {
      quizStore.syncFromCloud();
    }, 5000);
    return () => clearInterval(interval);
  }, [isAuthenticated, roomCode]);

  // Confetes ao abrir a aba de Pódio no telão
  useEffect(() => {
    if (isAuthenticated && activeTab === 'PODIUM' && players.length > 0) {
      sound.playFanfare();
      const end = Date.now() + 2500;
      const frame = () => {
        confetti({
          particleCount: 4,
          angle: 60,
          spread: 55,
          origin: { x: 0 },
          colors: [config.theme.primaryColor, '#fbbf24', '#ffffff'],
        });
        confetti({
          particleCount: 4,
          angle: 120,
          spread: 55,
          origin: { x: 1 },
          colors: [config.theme.primaryColor, '#fbbf24', '#ffffff'],
        });
        if (Date.now() < end) requestAnimationFrame(frame);
      };
      frame();
    }
  }, [isAuthenticated, activeTab, config.theme.primaryColor]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUser = username.trim().toLowerCase();
    const cleanPass = password.trim();

    if (VALID_USERS.includes(cleanUser) && cleanPass === DEFAULT_HOST_PASSWORD) {
      sessionStorage.setItem('clube_host_auth', 'true');
      setIsAuthenticated(true);
      setLoginError('');
      sound.playCorrect();
      quizStore.syncFromCloud();
    } else {
      setLoginError('Usuário ou senha incorretos. Tente novamente.');
      sound.playWrong();
    }
  };

  const handleLogout = () => {
    sound.playClick();
    sessionStorage.removeItem('clube_host_auth');
    setIsAuthenticated(false);
    setUsername('');
    setPassword('');
  };

  const handleManualSync = async () => {
    sound.playClick();
    setIsSyncing(true);
    await quizStore.syncFromCloud();
    setTimeout(() => setIsSyncing(false), 500);
  };

  const handleCopyInviteLink = async () => {
    sound.playClick();
    const url = window.location.origin;
    const text = `📚🔥 Bora jogar o Quiz do Clube do Livro (${config.edition})!\n\n👉 Acesse: ${url}\n🔑 Código da Sala: ${roomCode}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 3000);
    } catch {
      alert(text);
    }
  };

  const handleResetRoom = () => {
    sound.playClick();
    if (
      confirm(
        `Tem certeza que deseja ZERAR o placar da sala ${roomCode}? Todos os participantes serão removidos do ranking.`
      )
    ) {
      quizStore.resetRoom();
    }
  };

  const handleDownloadJsonTemplate = () => {
    const blob = new Blob([JSON.stringify(config, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'quiz-config.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveSupabase = (e: React.FormEvent) => {
    e.preventDefault();
    localStorage.setItem('quiz_supabase_url', supaUrl.trim());
    localStorage.setItem('quiz_supabase_key', supaKey.trim());
    setSavedSupa(true);
    setTimeout(() => {
      setSavedSupa(false);
      window.location.reload();
    }, 900);
  };

  // =========================================================================
  // TELA DE LOGIN DO APRESENTADOR
  // =========================================================================
  if (!isAuthenticated) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md mx-auto"
      >
        <div className="bg-zinc-900/90 backdrop-blur-xl border border-white/15 rounded-3xl p-6 sm:p-8 shadow-2xl">
          <div className="flex flex-col items-center text-center mb-6">
            <div
              className="w-14 h-14 rounded-2xl flex items-center justify-center text-zinc-950 shadow-lg mb-3"
              style={{ backgroundColor: config.theme.primaryColor }}
            >
              <ShieldCheck className="w-7 h-7" />
            </div>
            <span className="text-[11px] uppercase tracking-widest text-white/60 font-bold">
              Área Restrita • Clube do Livro
            </span>
            <h2
              className="text-2xl font-extrabold text-white mt-1"
              style={{ fontFamily: config.theme.headingFont || config.theme.fontFamily }}
            >
              Painel do Apresentador
            </h2>
            <p className="text-xs text-white/65 mt-1.5">
              Faça login para acompanhar o placar ao vivo, consultar o gabarito e gerenciar a sala.
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label
                htmlFor="host-user"
                className="block text-xs font-bold uppercase tracking-wider text-white/75 mb-1.5"
              >
                Usuário
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-white/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="host-user"
                  type="text"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    if (loginError) setLoginError('');
                  }}
                  placeholder="admin"
                  autoComplete="username"
                  autoFocus
                  className="w-full min-h-[48px] pl-10 pr-4 py-2.5 rounded-2xl bg-black/50 border-2 border-white/15 text-white placeholder-white/35 text-sm font-semibold focus:outline-none focus:border-amber-400 transition-colors"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="host-pass"
                className="block text-xs font-bold uppercase tracking-wider text-white/75 mb-1.5"
              >
                Senha
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-white/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="host-pass"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (loginError) setLoginError('');
                  }}
                  placeholder="Digite a senha do apresentador"
                  autoComplete="current-password"
                  className="w-full min-h-[48px] pl-10 pr-11 py-2.5 rounded-2xl bg-black/50 border-2 border-white/15 text-white placeholder-white/35 text-sm font-semibold focus:outline-none focus:border-amber-400 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-white/50 hover:text-white"
                  aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {loginError && (
              <div className="p-3 rounded-xl bg-rose-950/70 border border-rose-500/40 text-xs font-semibold text-rose-300">
                {loginError}
              </div>
            )}

            <button
              type="submit"
              className="w-full min-h-[52px] py-3.5 px-6 rounded-2xl font-extrabold text-base text-zinc-950 shadow-xl flex items-center justify-center gap-2 transition-transform active:scale-[0.98] hover:brightness-110"
              style={{ backgroundColor: config.theme.primaryColor }}
            >
              <ShieldCheck className="w-5 h-5" />
              <span>Entrar no Painel</span>
            </button>

            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onExit();
              }}
              className="w-full py-2.5 text-xs font-semibold text-white/60 hover:text-white flex items-center justify-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Voltar para a tela do jogador
            </button>
          </form>
        </div>
      </motion.div>
    );
  }

  // =========================================================================
  // PAINEL AUTENTICADO DO APRESENTADOR
  // =========================================================================
  const totalQuestions = Math.min(
    config.rules.totalQuestions || 10,
    config.questions.length
  );
  const leader = players[0];
  const finishedCount = players.filter((p) => p.totalAnswered >= totalQuestions).length;

  const first = players[0];
  const second = players[1];
  const third = players[2];

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="w-full max-w-5xl mx-auto space-y-5"
    >
      {/* Barra Superior do Apresentador */}
      <div className="bg-zinc-900/90 backdrop-blur-xl border border-white/15 rounded-3xl p-4 sm:p-5 shadow-2xl flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className="w-11 h-11 rounded-2xl flex items-center justify-center text-zinc-950 shadow-md shrink-0"
            style={{ backgroundColor: config.theme.primaryColor }}
          >
            <Tv className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2
                className="text-lg sm:text-xl font-extrabold text-white"
                style={{ fontFamily: config.theme.headingFont || config.theme.fontFamily }}
              >
                Painel do Apresentador
              </h2>
              <span
                className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full flex items-center gap-1 ${
                  quizStore.isSupabaseConnected()
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                }`}
              >
                <Wifi className="w-3 h-3" />
                {quizStore.isSupabaseConnected() ? 'Ao Vivo (Nuvem)' : 'Modo Local'}
              </span>
            </div>
            <p className="text-xs text-white/60">
              {config.edition} • Sala <strong className="text-white">{roomCode}</strong>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleCopyInviteLink}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold text-white flex items-center gap-1.5 transition-all"
          >
            {copiedLink ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span>Convite Copiado!</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-amber-400" />
                <span>Copiar Convite</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleManualSync}
            className="min-h-[40px] px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold text-white flex items-center gap-1.5 transition-all"
            title="Sincronizar placar da nuvem agora"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin text-emerald-400' : ''}`} />
            <span className="hidden sm:inline">Atualizar</span>
          </button>

          <button
            type="button"
            onClick={onExit}
            className="min-h-[40px] px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold text-white flex items-center gap-1.5 transition-all"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Quiz</span>
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="min-h-[40px] px-3 py-2 rounded-xl bg-rose-600/20 hover:bg-rose-600/30 border border-rose-500/40 text-xs font-bold text-rose-300 flex items-center gap-1.5 transition-all"
            title="Sair do painel do apresentador"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sair</span>
          </button>
        </div>
      </div>

      {/* Cards de Resumo em Tempo Real */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-zinc-900/85 border border-white/10 rounded-2xl p-4">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-white/60 mb-1">
            <Users className="w-4 h-4 text-sky-400" />
            Participantes
          </div>
          <div className="text-2xl font-black text-white">
            {players.length}{' '}
            <span className="text-xs font-semibold text-white/50">/ 15 no clube</span>
          </div>
        </div>

        <div className="bg-zinc-900/85 border border-white/10 rounded-2xl p-4">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-white/60 mb-1">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            Concluíram
          </div>
          <div className="text-2xl font-black text-white">
            {finishedCount}{' '}
            <span className="text-xs font-semibold text-white/50">
              de {players.length}
            </span>
          </div>
        </div>

        <div className="bg-zinc-900/85 border border-white/10 rounded-2xl p-4">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-white/60 mb-1">
            <Crown className="w-4 h-4 text-amber-400" />
            Líder Atual
          </div>
          <div className="text-lg font-extrabold text-amber-300 truncate">
            {leader ? leader.name : 'Aguardando...'}
          </div>
          <div className="text-xs text-white/60">
            {leader ? `${leader.score.toLocaleString('pt-BR')} pts` : 'Nenhum ponto ainda'}
          </div>
        </div>

        <div className="bg-zinc-900/85 border border-white/10 rounded-2xl p-4">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-white/60 mb-1">
            <BookOpen className="w-4 h-4 text-rose-400" />
            Sala Ativa
          </div>
          <input
            type="text"
            maxLength={14}
            value={roomCode}
            onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
            className="w-full bg-black/40 border border-white/15 rounded-lg px-2.5 py-1 text-sm font-black uppercase tracking-wider text-white focus:outline-none focus:border-amber-400"
          />
        </div>
      </div>

      {/* Navegação das Abas */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            sound.playClick();
            setActiveTab('LEADERBOARD');
          }}
          className={`min-h-[44px] px-4 py-2 rounded-2xl text-xs sm:text-sm font-extrabold flex items-center gap-2 border transition-all ${
            activeTab === 'LEADERBOARD'
              ? 'bg-white text-zinc-950 border-white shadow-lg'
              : 'bg-zinc-900/80 text-white/80 border-white/10 hover:bg-white/10'
          }`}
        >
          <Trophy className="w-4 h-4" />
          Placar Ao Vivo ({players.length})
        </button>

        <button
          type="button"
          onClick={() => {
            sound.playClick();
            setActiveTab('PODIUM');
          }}
          className={`min-h-[44px] px-4 py-2 rounded-2xl text-xs sm:text-sm font-extrabold flex items-center gap-2 border transition-all ${
            activeTab === 'PODIUM'
              ? 'bg-white text-zinc-950 border-white shadow-lg'
              : 'bg-zinc-900/80 text-white/80 border-white/10 hover:bg-white/10'
          }`}
        >
          <Sparkles className="w-4 h-4" />
          Pódio no Telão
        </button>

        <button
          type="button"
          onClick={() => {
            sound.playClick();
            setActiveTab('QUESTIONS');
          }}
          className={`min-h-[44px] px-4 py-2 rounded-2xl text-xs sm:text-sm font-extrabold flex items-center gap-2 border transition-all ${
            activeTab === 'QUESTIONS'
              ? 'bg-white text-zinc-950 border-white shadow-lg'
              : 'bg-zinc-900/80 text-white/80 border-white/10 hover:bg-white/10'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          Perguntas & Gabarito ({totalQuestions})
        </button>

        <button
          type="button"
          onClick={() => {
            sound.playClick();
            setActiveTab('SETTINGS');
          }}
          className={`min-h-[44px] px-4 py-2 rounded-2xl text-xs sm:text-sm font-extrabold flex items-center gap-2 border transition-all ${
            activeTab === 'SETTINGS'
              ? 'bg-white text-zinc-950 border-white shadow-lg'
              : 'bg-zinc-900/80 text-white/80 border-white/10 hover:bg-white/10'
          }`}
        >
          <Settings className="w-4 h-4" />
          Gerenciar Sala
        </button>
      </div>

      {/* =================================================================== */}
      {/* ABA 1: PLACAR AO VIVO (MODO TELÃO)                                  */}
      {/* =================================================================== */}
      {activeTab === 'LEADERBOARD' && (
        <div className="bg-zinc-900/90 backdrop-blur-xl border border-white/15 rounded-3xl p-5 sm:p-7 shadow-2xl">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h3 className="text-lg sm:text-xl font-extrabold text-white flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-400" />
                Ranking em Tempo Real • Sala {roomCode}
              </h3>
              <p className="text-xs text-white/60 mt-0.5">
                Atualiza automaticamente conforme os participantes respondem nos celulares.
              </p>
            </div>
            <button
              type="button"
              onClick={handleResetRoom}
              className="px-3.5 py-2 rounded-xl bg-rose-600/20 hover:bg-rose-600/30 border border-rose-500/40 text-rose-300 text-xs font-bold flex items-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Zerar Sala
            </button>
          </div>

          {players.length === 0 ? (
            <div className="py-14 text-center bg-black/30 rounded-2xl border border-dashed border-white/15">
              <Users className="w-10 h-10 text-white/30 mx-auto mb-3" />
              <p className="text-base font-bold text-white/80">
                Nenhum participante entrou na sala {roomCode} ainda
              </p>
              <p className="text-xs text-white/50 mt-1 max-w-md mx-auto">
                Envie o link no grupo do Clube do Livro. Assim que cada pessoa criar o avatar e clicar em &quot;Entrar na Batalha!&quot;, ela aparecerá aqui ao vivo!
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              <AnimatePresence>
                {players.slice(0, 15).map((p) => (
                  <motion.div
                    key={p.id}
                    layout
                    initial={{ opacity: 0, x: -16 }}
                    animate={{ opacity: 1, x: 0 }}
                    className={`p-3.5 sm:p-4 rounded-2xl border flex items-center justify-between gap-3 ${
                      p.currentRank === 1
                        ? 'bg-amber-500/10 border-amber-400/50'
                        : 'bg-black/40 border-white/10'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center font-black text-sm shrink-0 ${
                          p.currentRank === 1
                            ? 'bg-amber-400 text-zinc-950'
                            : p.currentRank === 2
                            ? 'bg-zinc-300 text-zinc-950'
                            : p.currentRank === 3
                            ? 'bg-amber-700 text-white'
                            : 'bg-white/10 text-white/80'
                        }`}
                      >
                        {p.currentRank}º
                      </div>
                      <AvatarPreview config={p.avatar} size={46} showBadge={true} />
                      <div className="min-w-0">
                        <div className="font-extrabold text-sm sm:text-base text-white truncate">
                          {p.name}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-white/60 mt-0.5">
                          <span>
                            Progresso:{' '}
                            <strong className="text-white/85">
                              {p.totalAnswered}/{totalQuestions}
                            </strong>
                          </span>
                          <span>• {p.correctCount} acertos</span>
                          <span>• {p.totalCorrectTimeSeconds.toFixed(1)}s</span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-lg sm:text-xl font-black text-white">
                        {p.score.toLocaleString('pt-BR')}{' '}
                        <span className="text-xs font-normal text-white/60">pts</span>
                      </div>
                      {p.totalAnswered >= totalQuestions ? (
                        <span className="inline-block text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                          Finalizou
                        </span>
                      ) : (
                        <span className="inline-block text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-white/10 text-white/60">
                          Jogando...
                        </span>
                      )}
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* ABA 2: PÓDIO NO TELÃO (PARA PROJETAR NA REUNIÃO)                    */}
      {/* =================================================================== */}
      {activeTab === 'PODIUM' && (
        <div className="bg-zinc-900/90 backdrop-blur-xl border border-white/15 rounded-3xl p-6 sm:p-10 shadow-2xl text-center">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 text-xs font-extrabold uppercase tracking-widest mb-3">
            <Sparkles className="w-4 h-4" />
            Pódio Oficial • Sala {roomCode}
          </div>
          <h2
            className="text-2xl sm:text-4xl font-extrabold text-white mb-8"
            style={{ fontFamily: config.theme.headingFont || config.theme.fontFamily }}
          >
            {config.edition}
          </h2>

          {players.length === 0 ? (
            <p className="text-sm text-white/60 py-10">
              Aguardando participantes na sala para montar o pódio...
            </p>
          ) : (
            <div className="grid grid-cols-3 gap-3 sm:gap-6 items-end pt-4 pb-2 max-w-2xl mx-auto">
              {/* 2º Lugar */}
              {second ? (
                <motion.div
                  initial={{ opacity: 0, y: 40 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.25 }}
                  className="flex flex-col items-center text-center"
                >
                  <AvatarPreview config={second.avatar} size={74} />
                  <span className="mt-2 font-extrabold text-sm text-white truncate max-w-full">
                    {second.name}
                  </span>
                  <span className="text-xs font-bold text-zinc-300 mb-2">
                    {second.score.toLocaleString('pt-BR')} pts
                  </span>
                  <div className="w-full h-32 sm:h-40 rounded-t-2xl bg-gradient-to-t from-zinc-800 to-zinc-500/60 border-t-4 border-zinc-300 flex flex-col items-center justify-start pt-3 shadow-lg">
                    <span className="text-3xl font-black text-white">2º</span>
                    <span className="text-xs text-white/80">
                      {second.correctCount}/{totalQuestions} acertos
                    </span>
                  </div>
                </motion.div>
              ) : (
                <div />
              )}

              {/* 1º Lugar */}
              {first ? (
                <motion.div
                  initial={{ opacity: 0, y: 50, scale: 0.9 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ delay: 0.45, type: 'spring' }}
                  className="flex flex-col items-center text-center"
                >
                  <Crown className="w-10 h-10 text-amber-400 mb-1 animate-bounce" />
                  <AvatarPreview
                    config={first.avatar}
                    size={96}
                    className="ring-4 ring-amber-400"
                  />
                  <span className="mt-2.5 font-extrabold text-base text-amber-300 truncate max-w-full">
                    {first.name}
                  </span>
                  <span className="text-sm font-black text-white mb-2">
                    {first.score.toLocaleString('pt-BR')} pts
                  </span>
                  <div className="w-full h-40 sm:h-52 rounded-t-2xl bg-gradient-to-t from-amber-900/80 via-amber-600/80 to-amber-400 border-t-4 border-yellow-200 flex flex-col items-center justify-start pt-4 shadow-2xl">
                    <span className="text-4xl font-black text-zinc-950">1º</span>
                    <span className="text-xs font-extrabold text-zinc-950 mt-1">
                      {first.correctCount}/{totalQuestions} acertos
                    </span>
                  </div>
                </motion.div>
              ) : (
                <div />
              )}

              {/* 3º Lugar */}
              {third ? (
                <motion.div
                  initial={{ opacity: 0, y: 40 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.1 }}
                  className="flex flex-col items-center text-center"
                >
                  <AvatarPreview config={third.avatar} size={68} />
                  <span className="mt-2 font-extrabold text-sm text-white truncate max-w-full">
                    {third.name}
                  </span>
                  <span className="text-xs font-bold text-amber-600 mb-2">
                    {third.score.toLocaleString('pt-BR')} pts
                  </span>
                  <div className="w-full h-24 sm:h-32 rounded-t-2xl bg-gradient-to-t from-amber-950 to-amber-800/70 border-t-4 border-amber-600 flex flex-col items-center justify-start pt-2.5 shadow-lg">
                    <span className="text-2xl font-black text-white">3º</span>
                    <span className="text-xs text-white/80">
                      {third.correctCount}/{totalQuestions} acertos
                    </span>
                  </div>
                </motion.div>
              ) : (
                <div />
              )}
            </div>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* ABA 3: PERGUNTAS & GABARITO (SOMENTE APRESENTADOR)                  */}
      {/* =================================================================== */}
      {activeTab === 'QUESTIONS' && (
        <div className="bg-zinc-900/90 backdrop-blur-xl border border-white/15 rounded-3xl p-5 sm:p-7 shadow-2xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-extrabold text-white">
                Roteiro de Perguntas & Gabarito Oficial
              </h3>
              <p className="text-xs text-white/60">
                O gabarito começa oculto para evitar spoilers caso você esteja projetando esta tela.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                setShowAnswers(!showAnswers);
              }}
              className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 border transition-all ${
                showAnswers
                  ? 'bg-emerald-600 border-emerald-400 text-white'
                  : 'bg-white/10 border-white/15 text-white hover:bg-white/15'
              }`}
            >
              {showAnswers ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              <span>{showAnswers ? 'Ocultar Gabarito' : 'Mostrar Gabarito'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {config.questions.slice(0, totalQuestions).map((q, idx) => (
              <div
                key={q.id}
                className="bg-black/40 border border-white/10 rounded-2xl p-4 space-y-3"
              >
                <div className="flex items-start gap-2.5">
                  <span
                    className="w-7 h-7 rounded-lg flex items-center justify-center font-black text-xs text-zinc-950 shrink-0 mt-0.5"
                    style={{ backgroundColor: config.theme.primaryColor }}
                  >
                    {idx + 1}
                  </span>
                  <h4 className="font-bold text-sm text-white leading-snug">
                    {q.question}
                  </h4>
                </div>
                <div className="space-y-1.5">
                  {q.options.map((opt, oIdx) => {
                    const isCorrect = oIdx === q.correctIndex;
                    return (
                      <div
                        key={oIdx}
                        className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between border ${
                          showAnswers && isCorrect
                            ? 'bg-emerald-600/25 border-emerald-400 text-emerald-200'
                            : 'bg-white/5 border-white/5 text-white/75'
                        }`}
                      >
                        <span>
                          <strong className="mr-1.5">{OPTION_LABELS[oIdx]}.</strong>
                          {opt}
                        </span>
                        {showAnswers && isCorrect && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* ABA 4: GERENCIAR SALA & SUPABASE                                    */}
      {/* =================================================================== */}
      {activeTab === 'SETTINGS' && (
        <div className="bg-zinc-900/90 backdrop-blur-xl border border-white/15 rounded-3xl p-5 sm:p-7 shadow-2xl space-y-6">
          <div>
            <h3 className="text-lg font-extrabold text-white mb-3">Ações da Sala</h3>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleResetRoom}
                className="px-4 py-2.5 rounded-xl bg-rose-600/20 hover:bg-rose-600/30 border border-rose-500/40 text-rose-300 text-xs font-bold flex items-center gap-2"
              >
                <Trash2 className="w-4 h-4" />
                Zerar Placar da Sala ({roomCode})
              </button>

              <button
                type="button"
                onClick={handleDownloadJsonTemplate}
                className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs font-bold flex items-center gap-2"
              >
                <Download className="w-4 h-4" />
                Baixar quiz-config.json Atual
              </button>
            </div>
          </div>

          <form
            onSubmit={handleSaveSupabase}
            className="bg-black/40 border border-white/10 rounded-2xl p-4 space-y-3"
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400">
                <Database className="w-4 h-4" />
                Status da Sincronização (Supabase Realtime)
              </div>
              <span
                className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                  quizStore.isSupabaseConnected()
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'bg-zinc-800 text-white/60 border border-white/10'
                }`}
              >
                {quizStore.isSupabaseConnected()
                  ? '● Conectado na Nuvem'
                  : '○ Apenas Local'}
              </span>
            </div>
            <p className="text-xs text-white/65 leading-relaxed">
              {quizStore.isEnvConfigured()
                ? 'Conectado automaticamente via variáveis da Vercel! Todos os celulares na mesma sala sincronizam o placar em tempo real.'
                : 'Opcional: cole abaixo a URL e Chave Pública do Supabase caso deseje testar manualmente neste dispositivo.'}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={supaUrl}
                onChange={(e) => setSupaUrl(e.target.value)}
                placeholder="https://xyz.supabase.co"
                className="px-3 py-2 rounded-xl bg-zinc-900 border border-white/15 text-xs text-white"
              />
              <input
                type="password"
                value={supaKey}
                onChange={(e) => setSupaKey(e.target.value)}
                placeholder="Supabase Publishable / Anon Key"
                className="px-3 py-2 rounded-xl bg-zinc-900 border border-white/15 text-xs text-white"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-amber-500 text-zinc-950 font-bold text-xs flex items-center gap-1.5"
            >
              {savedSupa ? (
                <>
                  <Check className="w-4 h-4" /> Salvo! Recarregando...
                </>
              ) : (
                'Salvar Credenciais Locais'
              )}
            </button>
          </form>
        </div>
      )}
    </motion.div>
  );
};
