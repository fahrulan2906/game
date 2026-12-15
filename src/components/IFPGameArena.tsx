import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Maximize2,
  Minimize2,
  Volume2,
  VolumeX,
  RotateCcw,
  ArrowLeft,
  CheckCircle2,
  XCircle,
  Trophy,
  Users,
  Sparkles,
  Play,
} from 'lucide-react';
import type { IFPGameMode, Question, QuizPack } from '../types';
import { sfx } from '../utils/sound';

interface IFPGameArenaProps {
  quizzes: QuizPack[];
  initialQuizId?: string;
  onExit?: () => void;
}

type ArenaStage = 'SETUP' | 'PLAYING' | 'SUMMARY';

interface TeamScore {
  id: string;
  name: string;
  score: number;
  correct: number;
  color: 'blue' | 'red' | 'emerald' | 'amber';
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

export const IFPGameArena: React.FC<IFPGameArenaProps> = ({
  quizzes,
  initialQuizId,
  onExit,
}) => {
  const [selectedQuizId, setSelectedQuizId] = useState<string>(
    initialQuizId && quizzes.some((q) => q.id === initialQuizId)
      ? initialQuizId
      : quizzes[0]?.id ?? ''
  );
  const [mode, setMode] = useState<IFPGameMode>('duel');
  const [stage, setStage] = useState<ArenaStage>('SETUP');
  const [muted, setMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Team setup
  const [teamAName, setTeamAName] = useState('Tim Garuda');
  const [teamBName, setTeamBName] = useState('Tim Nusantara');
  const [jeopardyTeamCount, setJeopardyTeamCount] = useState<number>(3);
  const [jeopardyNames, setJeopardyNames] = useState<string[]>([
    'Kelompok 1',
    'Kelompok 2',
    'Kelompok 3',
    'Kelompok 4',
  ]);

  // Active gameplay state
  const [currentIndex, setCurrentIndex] = useState(0);
  const [teams, setTeams] = useState<TeamScore[]>([]);
  const [lockedSide, setLockedSide] = useState<{ left: boolean; right: boolean }>({
    left: false,
    right: false,
  });
  const [roundFeedback, setRoundFeedback] = useState<{
    winnerSide?: 'left' | 'right' | 'none';
    winnerName?: string;
    correctIndex: number;
    explanation: string;
  } | null>(null);

  // Tug-of-war position (-5 to +5; negative = left wins, positive = right wins)
  const [ropeOffset, setRopeOffset] = useState(0);

  // Jeopardy / Papan Cerdas Cermat state
  const [usedQuestionIds, setUsedQuestionIds] = useState<string[]>([]);
  const [activeBoardQuestion, setActiveBoardQuestion] = useState<Question | null>(null);
  const [selectedAnsweringTeamId, setSelectedAnsweringTeamId] = useState<string>('');
  const [boardSelectedOption, setBoardSelectedOption] = useState<number | null>(null);

  const arenaRef = useRef<HTMLDivElement | null>(null);
  const lockTimersRef = useRef<number[]>([]);

  const selectedQuiz = useMemo(
    () => quizzes.find((q) => q.id === selectedQuizId) ?? quizzes[0],
    [quizzes, selectedQuizId]
  );

  useEffect(() => {
    if (initialQuizId && quizzes.some((q) => q.id === initialQuizId)) {
      setSelectedQuizId(initialQuizId);
    }
  }, [initialQuizId, quizzes]);

  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      lockTimersRef.current.forEach((t) => window.clearTimeout(t));
    };
  }, []);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    sfx.muted = next;
  };

  const toggleFullscreen = async () => {
    if (!arenaRef.current) return;
    try {
      if (!document.fullscreenElement) {
        await arenaRef.current.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen denial in restricted iframes
    }
  };

  const startGame = () => {
    if (!selectedQuiz || selectedQuiz.questions.length === 0) return;
    sfx.tap();
    lockTimersRef.current.forEach((t) => window.clearTimeout(t));
    lockTimersRef.current = [];

    if (mode === 'jeopardy') {
      const palette: ('blue' | 'red' | 'emerald' | 'amber')[] = [
        'blue',
        'red',
        'emerald',
        'amber',
      ];
      const nextTeams: TeamScore[] = Array.from({ length: jeopardyTeamCount }, (_, i) => ({
        id: `team-${i}`,
        name: jeopardyNames[i]?.trim() || `Kelompok ${i + 1}`,
        score: 0,
        correct: 0,
        color: palette[i],
      }));
      setTeams(nextTeams);
      setUsedQuestionIds([]);
      setActiveBoardQuestion(null);
      setSelectedAnsweringTeamId(nextTeams[0].id);
      setBoardSelectedOption(null);
    } else {
      setTeams([
        {
          id: 'left',
          name: teamAName.trim() || 'Tim Kiri',
          score: 0,
          correct: 0,
          color: 'blue',
        },
        {
          id: 'right',
          name: teamBName.trim() || 'Tim Kanan',
          score: 0,
          correct: 0,
          color: 'red',
        },
      ]);
      setCurrentIndex(0);
      setRopeOffset(0);
      setLockedSide({ left: false, right: false });
      setRoundFeedback(null);
    }
    setStage('PLAYING');
  };

  const questions = selectedQuiz?.questions ?? [];
  const currentQuestion = questions[currentIndex];

  const handleSplitTap = (side: 'left' | 'right', optionIndex: number) => {
    if (!currentQuestion || roundFeedback) return;
    if (lockedSide[side]) return;

    const isCorrect = optionIndex === currentQuestion.correctIndex;
    if (isCorrect) {
      sfx.correct();
      const pts = currentQuestion.points ?? 100;
      const winningTeamName = side === 'left' ? teams[0]?.name : teams[1]?.name;

      setTeams((prev) =>
        prev.map((t) =>
          t.id === side ? { ...t, score: t.score + pts, correct: t.correct + 1 } : t
        )
      );

      let nextOffset = ropeOffset;
      if (mode === 'tugofwar') {
        nextOffset = side === 'left' ? ropeOffset - 1 : ropeOffset + 1;
        setRopeOffset(nextOffset);
      }

      setRoundFeedback({
        winnerSide: side,
        winnerName: winningTeamName,
        correctIndex: currentQuestion.correctIndex,
        explanation: currentQuestion.explanation,
      });

      if (mode === 'tugofwar' && Math.abs(nextOffset) >= 4) {
        const t = window.setTimeout(() => {
          sfx.victory();
          setStage('SUMMARY');
        }, 2100);
        lockTimersRef.current.push(t);
      }
    } else {
      sfx.wrong();
      setLockedSide((prev) => ({ ...prev, [side]: true }));
      const timerId = window.setTimeout(() => {
        setLockedSide((prev) => ({ ...prev, [side]: false }));
      }, 1600);
      lockTimersRef.current.push(timerId);
    }
  };

  const handleAdvanceRound = () => {
    sfx.tap();
    if (currentIndex + 1 >= questions.length) {
      sfx.victory();
      setStage('SUMMARY');
      return;
    }
    setCurrentIndex((prev) => prev + 1);
    setLockedSide({ left: false, right: false });
    setRoundFeedback(null);
  };

  const handleSkipRound = () => {
    if (!currentQuestion) return;
    sfx.tap();
    setRoundFeedback({
      winnerSide: 'none',
      winnerName: 'Tidak ada yang menjawab benar',
      correctIndex: currentQuestion.correctIndex,
      explanation: currentQuestion.explanation,
    });
  };

  const handleOpenBoardTile = (q: Question) => {
    if (usedQuestionIds.includes(q.id)) return;
    sfx.tap();
    setActiveBoardQuestion(q);
    setBoardSelectedOption(null);
  };

  const handleBoardAnswer = (optIndex: number) => {
    if (!activeBoardQuestion || boardSelectedOption !== null) return;
    setBoardSelectedOption(optIndex);

    const isCorrect = optIndex === activeBoardQuestion.correctIndex;
    const pts = activeBoardQuestion.points ?? 100;
    if (isCorrect) {
      sfx.correct();
      setTeams((prev) =>
        prev.map((t) =>
          t.id === selectedAnsweringTeamId
            ? { ...t, score: t.score + pts, correct: t.correct + 1 }
            : t
        )
      );
    } else {
      sfx.wrong();
    }
  };

  const handleCloseBoardTile = () => {
    if (!activeBoardQuestion) return;
    sfx.tap();
    const nextUsed = [...usedQuestionIds, activeBoardQuestion.id];
    setUsedQuestionIds(nextUsed);
    setActiveBoardQuestion(null);
    setBoardSelectedOption(null);

    if (nextUsed.length >= questions.length) {
      sfx.victory();
      setStage('SUMMARY');
    }
  };

  const sortedWinners = useMemo(() => {
    return [...teams].sort((a, b) => b.score - a.score);
  }, [teams]);

  return (
    <div
      ref={arenaRef}
      className={`flex flex-col ${
        stage === 'PLAYING'
          ? 'min-h-[calc(100vh-5rem)] rounded-2xl bg-slate-900 text-white p-4 sm:p-6'
          : 'space-y-6'
      }`}
    >
      {/* Top Bar inside IFP Arena during PLAYING */}
      {stage === 'PLAYING' && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setStage('SETUP')}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-sm font-medium text-slate-200 transition-colors hover:bg-slate-700 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-4 w-4" />
              Keluar Game
            </button>
            <div className="min-w-0">
              <h2 className="truncate font-display text-lg font-bold text-white">
                {selectedQuiz?.title}
              </h2>
              <p className="text-xs text-slate-400">
                {mode === 'duel'
                  ? 'Mode Duel Papan Sentuh'
                  : mode === 'tugofwar'
                  ? 'Mode Tarik Tambang Pintar'
                  : 'Mode Papan Cerdas Cermat'}{' '}
                · {selectedQuiz?.subject}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={toggleMute}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-3.5 text-sm font-medium text-slate-200 transition-colors hover:bg-slate-700 whitespace-nowrap"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              {muted ? 'Suara Mati' : 'Suara Aktif'}
            </button>
            <button
              type="button"
              onClick={toggleFullscreen}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-blue-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-blue-500 whitespace-nowrap"
            >
              {isFullscreen ? (
                <Minimize2 className="h-4 w-4" />
              ) : (
                <Maximize2 className="h-4 w-4" />
              )}
              {isFullscreen ? 'Keluar Layar Penuh' : 'Layar Penuh IFP'}
            </button>
          </div>
        </div>
      )}

      {/* SETUP VIEW */}
      {stage === 'SETUP' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-8">
            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-xl font-bold text-slate-900">
                    Arena Game Papan Tulis IFP
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Dirancang khusus dengan tombol sentuh besar dan kontras tinggi agar mudah
                    dimainkan siswa Kelas 5 langsung di papan IFP depan kelas.
                  </p>
                </div>
                {onExit && (
                  <button
                    type="button"
                    onClick={onExit}
                    className="rounded-lg border border-slate-200 px-3.5 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
                  >
                    Kembali
                  </button>
                )}
              </div>

              {/* 1. Pilih Mode Game IFP */}
              <div className="mb-6">
                <label className="mb-3 block text-sm font-semibold text-slate-800">
                  1. Pilih Jenis Permainan IFP
                </label>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <button
                    type="button"
                    onClick={() => setMode('duel')}
                    className={`flex flex-col items-start rounded-xl border p-4 text-left transition-colors ${
                      mode === 'duel'
                        ? 'border-blue-600 bg-blue-50/70'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <span className="font-display text-base font-bold text-slate-900">
                      Duel Papan Sentuh
                    </span>
                    <span className="mt-1 text-xs leading-relaxed text-slate-600">
                      Layar terbelah kiri-kanan. 2 siswa maju ke depan IFP dan adu cepat menyentuh
                      jawaban benar.
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMode('tugofwar')}
                    className={`flex flex-col items-start rounded-xl border p-4 text-left transition-colors ${
                      mode === 'tugofwar'
                        ? 'border-blue-600 bg-blue-50/70'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <span className="font-display text-base font-bold text-slate-900">
                      Tarik Tambang Pintar
                    </span>
                    <span className="mt-1 text-xs leading-relaxed text-slate-600">
                      Setiap jawaban benar menarik tambang ke sisi timnya. Tim pertama yang menarik
                      bendera menang.
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMode('jeopardy')}
                    className={`flex flex-col items-start rounded-xl border p-4 text-left transition-colors ${
                      mode === 'jeopardy'
                        ? 'border-blue-600 bg-blue-50/70'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <span className="font-display text-base font-bold text-slate-900">
                      Papan Cerdas Cermat
                    </span>
                    <span className="mt-1 text-xs leading-relaxed text-slate-600">
                      Format kuis kelompok 2–4 tim. Siswa memilih kotak poin di papan lalu menjawab
                      bersama.
                    </span>
                  </button>
                </div>
              </div>

              {/* 2. Pilih Paket Soal */}
              <div className="mb-6">
                <label className="mb-2 block text-sm font-semibold text-slate-800">
                  2. Pilih Paket Kuis Kelas 5
                </label>
                <select
                  value={selectedQuizId}
                  onChange={(e) => setSelectedQuizId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm font-medium text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                >
                  {quizzes.map((q) => (
                    <option key={q.id} value={q.id}>
                      {q.subject} — {q.title} ({q.questions.length} Soal)
                    </option>
                  ))}
                </select>
              </div>

              {/* 3. Pengaturan Tim */}
              <div>
                <label className="mb-3 block text-sm font-semibold text-slate-800">
                  3. Pengaturan Nama Tim / Kelompok
                </label>
                {mode === 'jeopardy' ? (
                  <div className="space-y-4">
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-slate-600">Jumlah Kelompok:</span>
                      {[2, 3, 4].map((count) => (
                        <button
                          key={count}
                          type="button"
                          onClick={() => setJeopardyTeamCount(count)}
                          className={`rounded-lg px-3.5 py-1.5 font-mono text-sm font-semibold tabular-nums transition-colors ${
                            jeopardyTeamCount === count
                              ? 'bg-slate-900 text-white'
                              : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {count} Tim
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {Array.from({ length: jeopardyTeamCount }, (_, idx) => (
                        <input
                          key={idx}
                          type="text"
                          value={jeopardyNames[idx] ?? ''}
                          onChange={(e) => {
                            const next = [...jeopardyNames];
                            next[idx] = e.target.value;
                            setJeopardyNames(next);
                          }}
                          placeholder={`Nama Kelompok ${idx + 1}`}
                          className="rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                        />
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <span className="mb-1 block text-xs font-medium text-blue-700">
                        Nama Tim Sisi Kiri (Biru)
                      </span>
                      <input
                        type="text"
                        value={teamAName}
                        onChange={(e) => setTeamAName(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <span className="mb-1 block text-xs font-medium text-red-700">
                        Nama Tim Sisi Kanan (Merah)
                      </span>
                      <input
                        type="text"
                        value={teamBName}
                        onChange={(e) => setTeamBName(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right Panel: Launch Summary */}
          <div className="lg:col-span-4">
            <div className="flex h-full flex-col justify-between rounded-xl border border-slate-200 bg-white p-6">
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900">
                  Ringkasan Sesi Kelas
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  {selectedQuiz?.title}
                </p>

                <dl className="mt-5 space-y-3 border-t border-slate-200 pt-4 text-sm">
                  <div className="flex items-center justify-between">
                    <dt className="text-slate-500">Mata Pelajaran</dt>
                    <dd className="font-medium text-slate-900">{selectedQuiz?.subject}</dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-slate-500">Jumlah Soal</dt>
                    <dd className="font-mono font-semibold tabular-nums text-slate-900">
                      {selectedQuiz?.questions.length ?? 0} Soal
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-slate-500">Mode Papan IFP</dt>
                    <dd className="font-medium text-slate-900">
                      {mode === 'duel'
                        ? 'Duel Papan Sentuh'
                        : mode === 'tugofwar'
                        ? 'Tarik Tambang Pintar'
                        : 'Papan Cerdas Cermat'}
                    </dd>
                  </div>
                </dl>

                <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-600">
                  Tips IFP: Aktifkan tombol <strong className="text-slate-800">Layar Penuh IFP</strong>{' '}
                  setelah game dimulai agar area sentuh siswa di papan tulis lebih luas dan bebas
                  gangguan menu peramban.
                </div>
              </div>

              <button
                type="button"
                onClick={startGame}
                className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-4 text-base font-bold text-white transition-colors hover:bg-blue-700"
              >
                <Play className="h-5 w-5" />
                Mulai Game di IFP
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PLAYING: DUEL & TUG-OF-WAR */}
      {stage === 'PLAYING' && (mode === 'duel' || mode === 'tugofwar') && currentQuestion && (
        <div className="flex flex-1 flex-col gap-5">
          {/* Score & Tug of War Strip */}
          <div className="grid grid-cols-1 items-center gap-4 rounded-xl border border-slate-800 bg-slate-800/70 p-4 md:grid-cols-12">
            <div className="flex items-center justify-between md:col-span-4">
              <div>
                <span className="text-xs font-medium text-blue-300">Tim Kiri</span>
                <p className="font-display text-lg font-bold text-white">{teams[0]?.name}</p>
              </div>
              <span className="font-mono text-3xl font-bold tabular-nums text-blue-400">
                {teams[0]?.score ?? 0}
              </span>
            </div>

            <div className="flex flex-col items-center justify-center md:col-span-4">
              {mode === 'tugofwar' ? (
                <div className="w-full">
                  <div className="mb-1.5 flex items-center justify-between text-xs text-slate-300">
                    <span>Menang Kiri (-4)</span>
                    <span className="font-mono font-semibold tabular-nums">
                      Soal {currentIndex + 1}/{questions.length}
                    </span>
                    <span>Menang Kanan (+4)</span>
                  </div>
                  <div className="relative flex h-9 w-full items-center rounded-full border border-slate-700 bg-slate-900 px-3">
                    <div className="h-1.5 w-full rounded-full bg-gradient-to-r from-blue-500 via-amber-400 to-red-500" />
                    <div
                      className="absolute top-1/2 h-6 w-6 -translate-y-1/2 rounded-full border-2 border-white bg-amber-400 shadow-md transition-transform duration-300"
                      style={{
                        left: `calc(${50 + ropeOffset * 10}% - 12px)`,
                      }}
                      title="Posisi Bendera Tarik Tambang"
                    />
                  </div>
                </div>
              ) : (
                <div className="text-center">
                  <span className="font-mono text-sm font-semibold tabular-nums text-slate-300">
                    Pertanyaan {currentIndex + 1} dari {questions.length}
                  </span>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Nilai Soal: {currentQuestion.points ?? 100} Poin
                  </p>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between md:col-span-4">
              <span className="font-mono text-3xl font-bold tabular-nums text-red-400">
                {teams[1]?.score ?? 0}
              </span>
              <div className="text-right">
                <span className="text-xs font-medium text-red-300">Tim Kanan</span>
                <p className="font-display text-lg font-bold text-white">{teams[1]?.name}</p>
              </div>
            </div>
          </div>

          {/* Question Banner */}
          <div className="rounded-2xl border border-slate-700 bg-slate-800 px-6 py-6 text-center sm:px-10">
            <h3 className="mx-auto max-w-4xl font-display text-2xl leading-snug font-bold text-white sm:text-3xl">
              {currentQuestion.prompt}
            </h3>
          </div>

          {/* Round Feedback Banner OR Split-Screen Touch Pads */}
          {roundFeedback ? (
            <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-slate-700 bg-slate-800/90 p-8 text-center">
              <div className="mb-3 inline-flex items-center gap-2 text-emerald-400">
                <CheckCircle2 className="h-8 w-8" />
                <span className="font-display text-2xl font-bold">
                  {roundFeedback.winnerSide === 'none'
                    ? 'Pembahasan Soal'
                    : `${roundFeedback.winnerName} Menjawab Benar`}
                </span>
              </div>
              <p className="mb-2 text-lg font-semibold text-white">
                Jawaban Benar: {OPTION_LETTERS[roundFeedback.correctIndex]}.{' '}
                {currentQuestion.options[roundFeedback.correctIndex]}
              </p>
              {roundFeedback.explanation && (
                <p className="mx-auto mb-8 max-w-2xl text-base leading-relaxed text-slate-300">
                  {roundFeedback.explanation}
                </p>
              )}
              <button
                type="button"
                onClick={handleAdvanceRound}
                className="min-h-[56px] rounded-xl bg-blue-600 px-8 py-3.5 text-lg font-bold text-white transition-colors hover:bg-blue-500"
              >
                {currentIndex + 1 >= questions.length ? 'Lihat Hasil Akhir' : 'Soal Berikutnya'}
              </button>
            </div>
          ) : (
            <div className="grid flex-1 grid-cols-1 gap-5 md:grid-cols-2">
              {/* Left Side Touch Pad */}
              <div className="flex flex-col rounded-2xl border border-blue-500/40 bg-slate-800/60 p-5">
                <div className="mb-4 flex items-center justify-between">
                  <span className="font-display text-lg font-bold text-blue-300">
                    {teams[0]?.name}
                  </span>
                  <span className="text-xs font-medium text-slate-300">
                    {lockedSide.left ? 'Terkunci Sebentar (Salah)' : 'Siap Sentuh Jawaban'}
                  </span>
                </div>
                <div className="grid flex-1 grid-cols-1 gap-3">
                  {currentQuestion.options.map((opt, optIdx) => (
                    <button
                      key={optIdx}
                      type="button"
                      disabled={lockedSide.left}
                      onClick={() => handleSplitTap('left', optIdx)}
                      className={`flex min-h-[68px] items-center gap-4 rounded-xl border px-5 py-3 text-left transition-transform active:scale-[0.98] ${
                        lockedSide.left
                          ? 'cursor-not-allowed border-slate-700 bg-slate-900/60 text-slate-500'
                          : 'border-blue-500/50 bg-blue-950/60 text-white hover:bg-blue-900/70'
                      }`}
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-600 font-mono text-lg font-bold text-white">
                        {OPTION_LETTERS[optIdx]}
                      </span>
                      <span className="text-lg font-semibold leading-snug">{opt}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Right Side Touch Pad */}
              <div className="flex flex-col rounded-2xl border border-red-500/40 bg-slate-800/60 p-5">
                <div className="mb-4 flex items-center justify-between">
                  <span className="font-display text-lg font-bold text-red-300">
                    {teams[1]?.name}
                  </span>
                  <span className="text-xs font-medium text-slate-300">
                    {lockedSide.right ? 'Terkunci Sebentar (Salah)' : 'Siap Sentuh Jawaban'}
                  </span>
                </div>
                <div className="grid flex-1 grid-cols-1 gap-3">
                  {currentQuestion.options.map((opt, optIdx) => (
                    <button
                      key={optIdx}
                      type="button"
                      disabled={lockedSide.right}
                      onClick={() => handleSplitTap('right', optIdx)}
                      className={`flex min-h-[68px] items-center gap-4 rounded-xl border px-5 py-3 text-left transition-transform active:scale-[0.98] ${
                        lockedSide.right
                          ? 'cursor-not-allowed border-slate-700 bg-slate-900/60 text-slate-500'
                          : 'border-red-500/50 bg-red-950/60 text-white hover:bg-red-900/70'
                      }`}
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-red-600 font-mono text-lg font-bold text-white">
                        {OPTION_LETTERS[optIdx]}
                      </span>
                      <span className="text-lg font-semibold leading-snug">{opt}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {!roundFeedback && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleSkipRound}
                className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-700"
              >
                Tampilkan Kunci &amp; Pembahasan
              </button>
            </div>
          )}
        </div>
      )}

      {/* PLAYING: PAPAN CERDAS CERMAT (JEOPARDY BOARD) */}
      {stage === 'PLAYING' && mode === 'jeopardy' && (
        <div className="flex flex-1 flex-col gap-5">
          {/* Team Score Cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {teams.map((t) => {
              const isSelected = selectedAnsweringTeamId === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedAnsweringTeamId(t.id)}
                  className={`flex items-center justify-between rounded-xl border p-4 text-left transition-colors ${
                    isSelected
                      ? 'border-blue-400 bg-blue-950/70 ring-2 ring-blue-500/40'
                      : 'border-slate-700 bg-slate-800/80 hover:bg-slate-800'
                  }`}
                >
                  <div className="min-w-0">
                    <span className="text-xs text-slate-400">
                      {isSelected ? 'Giliran Menjawab' : 'Klik untuk pilih'}
                    </span>
                    <p className="truncate font-display text-base font-bold text-white">
                      {t.name}
                    </p>
                  </div>
                  <span className="font-mono text-2xl font-bold tabular-nums text-amber-400">
                    {t.score}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Board Grid or Active Question */}
          {activeBoardQuestion ? (
            <div className="flex flex-1 flex-col justify-between rounded-2xl border border-slate-700 bg-slate-800 p-6 sm:p-8">
              <div>
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <span className="font-mono text-sm font-semibold text-amber-400">
                    Nilai Soal: {activeBoardQuestion.points ?? 100} Poin
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-slate-300">Tim Penjawab:</span>
                    <select
                      value={selectedAnsweringTeamId}
                      onChange={(e) => setSelectedAnsweringTeamId(e.target.value)}
                      className="rounded-lg border border-slate-600 bg-slate-900 px-3 py-1.5 text-sm font-semibold text-white"
                    >
                      {teams.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <h3 className="mb-6 font-display text-2xl leading-snug font-bold text-white sm:text-3xl">
                  {activeBoardQuestion.prompt}
                </h3>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {activeBoardQuestion.options.map((opt, idx) => {
                    const isPicked = boardSelectedOption === idx;
                    const isRight = activeBoardQuestion.correctIndex === idx;
                    const showResult = boardSelectedOption !== null;

                    let cardStyle =
                      'border-slate-600 bg-slate-900/70 text-white hover:bg-slate-700';
                    if (showResult && isRight) {
                      cardStyle = 'border-emerald-500 bg-emerald-950/80 text-emerald-100';
                    } else if (showResult && isPicked && !isRight) {
                      cardStyle = 'border-red-500 bg-red-950/80 text-red-100';
                    }

                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={showResult}
                        onClick={() => handleBoardAnswer(idx)}
                        className={`flex min-h-[72px] items-center gap-4 rounded-xl border px-5 py-4 text-left transition-colors ${cardStyle}`}
                      >
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-800 font-mono text-lg font-bold text-white">
                          {OPTION_LETTERS[idx]}
                        </span>
                        <span className="text-lg font-semibold">{opt}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {boardSelectedOption !== null && (
                <div className="mt-6 flex flex-col items-start justify-between gap-4 border-t border-slate-700 pt-5 sm:flex-row sm:items-center">
                  <div className="flex items-start gap-3">
                    {boardSelectedOption === activeBoardQuestion.correctIndex ? (
                      <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-400" />
                    ) : (
                      <XCircle className="mt-0.5 h-6 w-6 shrink-0 text-red-400" />
                    )}
                    <div>
                      <p className="font-semibold text-white">
                        {boardSelectedOption === activeBoardQuestion.correctIndex
                          ? `Benar! +${activeBoardQuestion.points ?? 100} poin ditambahkan.`
                          : `Belum tepat. Kunci jawaban: ${
                              OPTION_LETTERS[activeBoardQuestion.correctIndex]
                            }`}
                      </p>
                      {activeBoardQuestion.explanation && (
                        <p className="mt-1 text-sm text-slate-300">
                          {activeBoardQuestion.explanation}
                        </p>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleCloseBoardTile}
                    className="min-h-[48px] shrink-0 rounded-xl bg-blue-600 px-6 py-2.5 font-semibold text-white hover:bg-blue-500"
                  >
                    Kembali ke Papan Soal
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="grid flex-1 grid-cols-2 gap-4 sm:grid-cols-4">
              {questions.map((q, idx) => {
                const used = usedQuestionIds.includes(q.id);
                return (
                  <button
                    key={q.id}
                    type="button"
                    disabled={used}
                    onClick={() => handleOpenBoardTile(q)}
                    className={`flex min-h-[112px] flex-col items-center justify-center rounded-2xl border p-4 transition-transform active:scale-[0.98] ${
                      used
                        ? 'cursor-not-allowed border-slate-800 bg-slate-900/50 text-slate-600'
                        : 'border-blue-500/40 bg-slate-800 text-white hover:border-blue-400 hover:bg-slate-700'
                    }`}
                  >
                    <span className="text-xs font-medium text-slate-400">
                      Kotak {idx + 1}
                    </span>
                    <span className="mt-1 font-mono text-3xl font-bold tabular-nums text-amber-400">
                      {used ? 'Selesai' : q.points ?? 100}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SUMMARY / VICTORY SCREEN */}
      {stage === 'SUMMARY' && (
        <div className="mx-auto w-full max-w-3xl rounded-2xl border border-slate-200 bg-white p-8 text-center">
          <div className="mx-auto mb-5 h-36 w-36 overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
            <img
              src="/src/assets/images/ifp_victory_trophy_1797311293007.jpg"
              alt="Piala Juara Game IFP Kelas 5"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>

          <div className="mb-2 inline-flex items-center gap-2 text-amber-600">
            <Trophy className="h-5 w-5" />
            <span className="text-sm font-semibold">Permainan Selesai</span>
          </div>

          <h2 className="font-display text-3xl font-bold text-slate-900">
            Selamat untuk {sortedWinners[0]?.name}!
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {selectedQuiz?.title} · {questions.length} Soal Diselesaikan
          </p>

          <div className="mt-6 space-y-3 text-left">
            {sortedWinners.map((team, rank) => (
              <div
                key={team.id}
                className={`flex items-center justify-between rounded-xl border px-5 py-4 ${
                  rank === 0
                    ? 'border-amber-300 bg-amber-50/70'
                    : 'border-slate-200 bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-4">
                  <span className="font-mono text-lg font-bold tabular-nums text-slate-500">
                    #{rank + 1}
                  </span>
                  <div>
                    <p className="font-display text-base font-bold text-slate-900">
                      {team.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      {team.correct} jawaban benar
                    </p>
                  </div>
                </div>
                <span className="font-mono text-2xl font-bold tabular-nums text-slate-900">
                  {team.score} Poin
                </span>
              </div>
            ))}
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={startGame}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
            >
              <RotateCcw className="h-4 w-4" />
              Main Lagi
            </button>
            <button
              type="button"
              onClick={() => setStage('SETUP')}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <Users className="h-4 w-4" />
              Ganti Mode / Paket Soal
            </button>
            {onExit && (
              <button
                type="button"
                onClick={onExit}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-5 py-3 text-sm font-medium text-slate-600 hover:bg-slate-100 whitespace-nowrap"
              >
                <Sparkles className="h-4 w-4" />
                Kembali ke Beranda
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
