import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Gamepad2,
  Send,
  Pencil,
  Trash2,
  CopyPlus,
  BookOpen,
  Menu,
  X,
} from 'lucide-react';
import { BUILTIN_GRADE5_QUIZZES } from './data/grade5Quizzes';
import type { AssignmentWithStats, QuizPack, SubjectName } from './types';
import { QuizBuilderModal } from './components/QuizBuilderModal';
import { IFPGameArena } from './components/IFPGameArena';
import { SendAssignmentPanel } from './components/SendAssignmentPanel';
import { StudentExerciseView } from './components/StudentExerciseView';
import { GradebookView } from './components/GradebookView';

type ActiveTab = 'quizzes' | 'ifp' | 'send' | 'gradebook' | 'student';

const SUBJECT_FILTERS: ('Semua' | SubjectName)[] = [
  'Semua',
  'Matematika',
  'IPAS',
  'Bahasa Indonesia',
  'Pendidikan Pancasila',
  'Bahasa Inggris',
];

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('quizzes');
  const [subjectFilter, setSubjectFilter] = useState<'Semua' | SubjectName>('Semua');
  const [customQuizzes, setCustomQuizzes] = useState<QuizPack[]>([]);
  const [assignments, setAssignments] = useState<AssignmentWithStats[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  const [builderOpen, setBuilderOpen] = useState(false);
  const [editingQuiz, setEditingQuiz] = useState<QuizPack | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [ifpQuizId, setIfpQuizId] = useState<string | undefined>(undefined);
  const [sendQuizId, setSendQuizId] = useState<string | undefined>(undefined);
  const [gradebookCode, setGradebookCode] = useState<string | undefined>(undefined);
  const [studentInitialCode, setStudentInitialCode] = useState<string | undefined>(undefined);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const loadServerData = useCallback(async () => {
    try {
      const [quizRes, asgRes] = await Promise.all([
        fetch('/api/quizzes'),
        fetch('/api/assignments'),
      ]);
      if (quizRes.ok) {
        const qData = (await quizRes.json()) as { quizzes?: QuizPack[] };
        setCustomQuizzes(Array.isArray(qData.quizzes) ? qData.quizzes : []);
      }
      if (asgRes.ok) {
        const aData = (await asgRes.json()) as { assignments?: AssignmentWithStats[] };
        setAssignments(Array.isArray(aData.assignments) ? aData.assignments : []);
      }
    } catch {
      // Fall back gracefully to built-in quizzes
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    loadServerData();
  }, [loadServerData]);

  // Check URL query parameter ?kode=... for direct student exercise links
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const codeParam = params.get('kode');
    if (codeParam && codeParam.trim()) {
      setStudentInitialCode(codeParam.trim().toUpperCase());
      setActiveTab('student');
    }
  }, []);

  const allQuizzes = useMemo(
    () => [...customQuizzes, ...BUILTIN_GRADE5_QUIZZES],
    [customQuizzes]
  );

  const filteredQuizzes = useMemo(() => {
    if (subjectFilter === 'Semua') return allQuizzes;
    return allQuizzes.filter((q) => q.subject === subjectFilter);
  }, [allQuizzes, subjectFilter]);

  const handleSaveQuiz = async (quiz: QuizPack) => {
    const res = await fetch('/api/quizzes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(quiz),
    });
    const data = (await res.json()) as { quiz?: QuizPack; error?: string };
    if (!res.ok || !data.quiz) {
      throw new Error(data.error ?? 'Gagal menyimpan kuis.');
    }
    await loadServerData();
  };

  const handleDeleteQuiz = async (quizId: string) => {
    await fetch(`/api/quizzes/${encodeURIComponent(quizId)}`, { method: 'DELETE' });
    await loadServerData();
  };

  const handleToggleAssignmentOpen = async (code: string, isOpen: boolean) => {
    await fetch(`/api/assignments/${encodeURIComponent(code)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isOpen }),
    });
    await loadServerData();
  };

  const handleDeleteAssignment = async (code: string) => {
    await fetch(`/api/assignments/${encodeURIComponent(code)}`, { method: 'DELETE' });
    await loadServerData();
  };

  const navigateTab = (tab: ActiveTab) => {
    setActiveTab(tab);
    setMobileNavOpen(false);
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      {/* Three-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => navigateTab('quizzes')}
            className="font-display text-xl font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            KelasLima
          </button>

          {/* Zone 2: 4 Clean Single-Line Nav Links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => navigateTab('quizzes')}
              className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'quizzes'
                  ? 'border-blue-600 font-semibold text-slate-900'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              Bank Kuis
            </button>
            <button
              type="button"
              onClick={() => navigateTab('ifp')}
              className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'ifp'
                  ? 'border-blue-600 font-semibold text-slate-900'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              Game IFP
            </button>
            <button
              type="button"
              onClick={() => navigateTab('send')}
              className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'send'
                  ? 'border-blue-600 font-semibold text-slate-900'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              Kirim Latihan
            </button>
            <button
              type="button"
              onClick={() => navigateTab('gradebook')}
              className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'gradebook'
                  ? 'border-blue-600 font-semibold text-slate-900'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              Rekap Nilai
            </button>
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                setStudentInitialCode(undefined);
                navigateTab('student');
              }}
              className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0 sm:text-sm"
            >
              Masuk Kode Latihan
            </button>

            <button
              type="button"
              onClick={() => setMobileNavOpen((v) => !v)}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 md:hidden"
              aria-label="Menu navigasi"
            >
              {mobileNavOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileNavOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-3 md:hidden">
            <div className="flex flex-col gap-1">
              {(
                [
                  ['quizzes', 'Bank Kuis'],
                  ['ifp', 'Game IFP'],
                  ['send', 'Kirim Latihan'],
                  ['gradebook', 'Rekap Nilai'],
                ] as const
              ).map(([tabKey, label]) => (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => navigateTab(tabKey)}
                  className={`rounded-lg px-3 py-2.5 text-left text-sm font-medium ${
                    activeTab === tabKey
                      ? 'bg-blue-50 font-semibold text-blue-700'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
        {/* TAB 1: BANK KUIS */}
        {activeTab === 'quizzes' && (
          <div className="space-y-8">
            {/* Hero 2-Column Split */}
            <section className="grid grid-cols-1 items-stretch gap-6 overflow-hidden rounded-2xl border border-slate-200 bg-white lg:grid-cols-12">
              <div className="flex flex-col justify-center p-6 sm:p-10 lg:col-span-7">
                <p className="text-xs font-semibold text-blue-600">
                  SD Kelas 5 · Kurikulum Merdeka
                </p>
                <h1 className="mt-2 max-w-2xl font-display text-3xl leading-tight font-extrabold tracking-tight text-slate-900 sm:text-4xl [text-wrap:balance]">
                  Kuis Interaktif, Game Papan IFP, dan Kirim Latihan dalam Satu Tempat
                </h1>
                <p className="mt-3 max-w-xl text-base leading-relaxed text-slate-600">
                  Gunakan langsung bank soal Kelas 5 atau buat soal sendiri. Mainkan secara
                  beregu di layar sentuh IFP kelas, atau kirimkan kode latihan untuk dikerjakan
                  siswa secara mandiri.
                </p>

                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setIfpQuizId(allQuizzes[0]?.id);
                      navigateTab('ifp');
                    }}
                    className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap"
                  >
                    <Gamepad2 className="h-4 w-4" />
                    Buka Game IFP
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingQuiz(null);
                      setBuilderOpen(true);
                    }}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap"
                  >
                    <Plus className="h-4 w-4" />
                    Buat Kuis Baru
                  </button>
                </div>

                <div className="mt-7 flex flex-wrap items-center gap-6 border-t border-slate-200 pt-5 text-sm text-slate-600">
                  <div>
                    <span className="font-mono text-lg font-bold tabular-nums text-slate-900">
                      {allQuizzes.length}
                    </span>{' '}
                    Paket Soal
                  </div>
                  <div>
                    <span className="font-mono text-lg font-bold tabular-nums text-slate-900">
                      3
                    </span>{' '}
                    Mode Game IFP
                  </div>
                  <div>
                    <span className="font-mono text-lg font-bold tabular-nums text-slate-900">
                      {assignments.length}
                    </span>{' '}
                    Latihan Terkirim
                  </div>
                </div>
              </div>

              <div className="relative min-h-[240px] bg-slate-100 lg:col-span-5">
                {heroImgFailed ? (
                  <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 p-8 text-center">
                    <BookOpen className="mb-3 h-10 w-10 text-blue-600" />
                    <p className="font-display text-base font-bold text-slate-800">
                      Pembelajaran Interaktif Kelas 5
                    </p>
                  </div>
                ) : (
                  <img
                    src="/src/assets/images/hero_classroom_ifp_1797311293628.jpg"
                    alt="Suasana belajar siswa SD menggunakan papan tulis interaktif IFP di kelas"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="h-full w-full object-cover"
                  />
                )}
              </div>
            </section>

            {/* Filter & Bank Kuis Header */}
            <section className="space-y-5">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <h2 className="font-display text-xl font-bold text-slate-900">
                    Bank Soal SD Kelas 5
                  </h2>
                  <p className="text-sm text-slate-500">
                    Pilih paket soal untuk langsung dimainkan di IFP atau dikirim sebagai latihan.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-white p-1">
                  {SUBJECT_FILTERS.map((subj) => (
                    <button
                      key={subj}
                      type="button"
                      onClick={() => setSubjectFilter(subj)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        subjectFilter === subj
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {subj}
                    </button>
                  ))}
                </div>
              </div>

              {loadingData && allQuizzes.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
                  Memuat bank soal...
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                  {filteredQuizzes.map((quiz) => (
                    <article
                      key={quiz.id}
                      className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 transition-colors hover:border-slate-300"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                          <div className="flex items-center gap-2 truncate">
                            <span className="font-semibold text-blue-700">{quiz.subject}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {quiz.questions.length} Soal
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {quiz.estimatedMinutes} Menit
                            </span>
                          </div>
                          {!quiz.isBuiltIn && (
                            <span className="text-xs font-medium text-emerald-700 shrink-0">
                              Kuis Saya
                            </span>
                          )}
                        </div>

                        <h3 className="mt-2.5 font-display text-lg leading-snug font-bold text-slate-900">
                          {quiz.title}
                        </h3>
                        <p className="mt-1.5 text-sm text-slate-600">{quiz.topic}</p>
                      </div>

                      <div className="mt-6 space-y-2.5 border-t border-slate-100 pt-4">
                        <div className="grid grid-cols-2 gap-2.5">
                          <button
                            type="button"
                            onClick={() => {
                              setIfpQuizId(quiz.id);
                              navigateTab('ifp');
                            }}
                            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap"
                          >
                            <Gamepad2 className="h-3.5 w-3.5" />
                            Main di IFP
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSendQuizId(quiz.id);
                              navigateTab('send');
                            }}
                            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/70 px-3 py-2.5 text-xs font-semibold text-blue-700 transition-colors hover:bg-blue-100/80 whitespace-nowrap"
                          >
                            <Send className="h-3.5 w-3.5" />
                            Kirim Latihan
                          </button>
                        </div>

                        <div className="flex items-center justify-between pt-1 text-xs">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingQuiz(quiz);
                              setBuilderOpen(true);
                            }}
                            className="inline-flex items-center gap-1 font-medium text-slate-500 hover:text-slate-900"
                          >
                            {quiz.isBuiltIn ? (
                              <>
                                <CopyPlus className="h-3.5 w-3.5" /> Duplikat &amp; Edit
                              </>
                            ) : (
                              <>
                                <Pencil className="h-3.5 w-3.5" /> Edit Soal
                              </>
                            )}
                          </button>

                          {!quiz.isBuiltIn && (
                            <button
                              type="button"
                              onClick={() => handleDeleteQuiz(quiz.id)}
                              className="inline-flex items-center gap-1 font-medium text-red-600 hover:text-red-700"
                            >
                              <Trash2 className="h-3.5 w-3.5" /> Hapus
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* TAB 2: ARENA GAME IFP */}
        {activeTab === 'ifp' && (
          <IFPGameArena
            quizzes={allQuizzes}
            initialQuizId={ifpQuizId}
            onExit={() => navigateTab('quizzes')}
          />
        )}

        {/* TAB 3: KIRIM LATIHAN */}
        {activeTab === 'send' && (
          <SendAssignmentPanel
            quizzes={allQuizzes}
            initialQuizId={sendQuizId}
            assignments={assignments}
            onAssignmentCreated={() => {
              loadServerData();
            }}
            onToggleOpen={handleToggleAssignmentOpen}
            onDeleteAssignment={handleDeleteAssignment}
            onOpenStudentMode={(code) => {
              setStudentInitialCode(code);
              navigateTab('student');
            }}
            onOpenGradebook={(code) => {
              setGradebookCode(code);
              navigateTab('gradebook');
            }}
          />
        )}

        {/* TAB 4: REKAP NILAI */}
        {activeTab === 'gradebook' && (
          <GradebookView
            assignments={assignments}
            initialSelectedCode={gradebookCode}
            onRefreshAssignments={loadServerData}
          />
        )}

        {/* TAB 5: MODE SISWA */}
        {activeTab === 'student' && (
          <StudentExerciseView
            initialCode={studentInitialCode}
            onExit={() => navigateTab('quizzes')}
            onSubmitted={() => {
              loadServerData();
            }}
          />
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-4 text-xs text-slate-500 sm:flex-row sm:px-6">
          <span>KelasLima — Media Pembelajaran &amp; Kuis Interaktif SD Kelas 5</span>
          <span>Siap digunakan di Papan Tulis Interaktif (IFP) maupun perangkat siswa</span>
        </div>
      </footer>

      {/* Modal Pembuat / Editor Kuis */}
      {builderOpen && (
        <QuizBuilderModal
          initialQuiz={editingQuiz}
          onClose={() => {
            setBuilderOpen(false);
            setEditingQuiz(null);
          }}
          onSave={handleSaveQuiz}
        />
      )}
    </div>
  );
}
