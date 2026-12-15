import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  KeyRound,
  Send,
  XCircle,
} from 'lucide-react';
import type { Assignment, Question, Submission } from '../types';

interface StudentExerciseViewProps {
  initialCode?: string;
  onExit: () => void;
  onSubmitted?: (submission: Submission) => void;
}

type StudentStage = 'ENTER_CODE' | 'IDENTITY' | 'QUIZ' | 'RESULT';

const LETTERS = ['A', 'B', 'C', 'D'] as const;

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export const StudentExerciseView: React.FC<StudentExerciseViewProps> = ({
  initialCode,
  onExit,
  onSubmitted,
}) => {
  const [stage, setStage] = useState<StudentStage>('ENTER_CODE');
  const [codeInput, setCodeInput] = useState(initialCode ?? '');
  const [loadingCode, setLoadingCode] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [assignment, setAssignment] = useState<Assignment | null>(null);
  const [orderedQuestions, setOrderedQuestions] = useState<Question[]>([]);

  // Student info
  const [studentName, setStudentName] = useState('');
  const [studentNumber, setStudentNumber] = useState('');
  const [className, setClassName] = useState('');

  // Quiz state
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [submissionResult, setSubmissionResult] = useState<Submission | null>(null);

  const fetchAssignmentByCode = async (rawCode: string) => {
    const clean = rawCode.trim().toUpperCase();
    if (!clean) {
      setErrorMsg('Masukkan kode latihan dari guru terlebih dahulu.');
      return;
    }
    setLoadingCode(true);
    setErrorMsg('');
    try {
      const res = await fetch(`/api/assignments/${encodeURIComponent(clean)}`);
      const data = (await res.json()) as { assignment?: Assignment; error?: string };
      if (!res.ok || !data.assignment) {
        throw new Error(data.error ?? 'Kode latihan tidak ditemukan.');
      }
      if (!data.assignment.isOpen) {
        throw new Error('Latihan ini sudah ditutup oleh guru.');
      }
      setAssignment(data.assignment);
      setClassName(data.assignment.className);
      const qList = data.assignment.shuffleQuestions
        ? shuffleArray(data.assignment.questions)
        : data.assignment.questions;
      setOrderedQuestions(qList);
      setStage('IDENTITY');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat latihan.');
      setStage('ENTER_CODE');
    } finally {
      setLoadingCode(false);
    }
  };

  useEffect(() => {
    if (initialCode) {
      setCodeInput(initialCode);
      fetchAssignmentByCode(initialCode);
    }
  }, [initialCode]);

  // Countdown timer when stage === 'QUIZ'
  useEffect(() => {
    if (stage !== 'QUIZ') return;
    const interval = window.setInterval(() => {
      setElapsedSeconds((e) => e + 1);
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [stage]);

  // Auto-submit when timer hits 0
  useEffect(() => {
    if (stage === 'QUIZ' && secondsLeft === 0 && assignment && !submitting) {
      handleSubmitExercise();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secondsLeft, stage]);

  const handleStartQuiz = (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentName.trim()) {
      setErrorMsg('Nama lengkap wajib diisi sebelum mulai mengerjakan.');
      return;
    }
    if (!assignment) return;
    setErrorMsg('');
    setAnswers({});
    setCurrentIdx(0);
    setElapsedSeconds(0);
    setSecondsLeft(assignment.durationMinutes * 60);
    setStage('QUIZ');
  };

  const handleSubmitExercise = async () => {
    if (!assignment || submitting) return;
    setSubmitting(true);
    setErrorMsg('');

    try {
      const answerPayload = assignment.questions.map((q) => ({
        questionId: q.id,
        selectedIndex: answers[q.id] ?? -1,
      }));

      const res = await fetch('/api/submissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assignmentCode: assignment.code,
          studentName: studentName.trim(),
          studentNumber: studentNumber.trim() || '-',
          className: className.trim() || assignment.className,
          durationSeconds: Math.max(1, elapsedSeconds),
          answers: answerPayload,
        }),
      });
      const data = (await res.json()) as { submission?: Submission; error?: string };
      if (!res.ok || !data.submission) {
        throw new Error(data.error ?? 'Gagal mengirim jawaban.');
      }
      setSubmissionResult(data.submission);
      setStage('RESULT');
      onSubmitted?.(data.submission);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengirim jawaban.');
    } finally {
      setSubmitting(false);
    }
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const answeredCount = useMemo(
    () => orderedQuestions.filter((q) => answers[q.id] !== undefined).length,
    [orderedQuestions, answers]
  );

  const currentQ = orderedQuestions[currentIdx];

  return (
    <div className="mx-auto max-w-3xl py-4">
      {/* ENTER CODE */}
      {stage === 'ENTER_CODE' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-8">
          <div className="mb-6 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <KeyRound className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-xl font-bold text-slate-900">
                  Masuk Latihan Siswa Kelas 5
                </h2>
                <p className="text-sm text-slate-500">
                  Ketik kode latihan yang diberikan oleh Bapak/Ibu Guru.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onExit}
              className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              Kembali
            </button>
          </div>

          {errorMsg && (
            <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
              {errorMsg}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              fetchAssignmentByCode(codeInput);
            }}
            className="space-y-4"
          >
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                Kode Latihan
              </label>
              <input
                type="text"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                placeholder="Contoh: K5-A8B2"
                className="w-full rounded-xl border border-slate-300 px-4 py-3.5 text-center font-mono text-2xl font-bold tracking-widest text-slate-900 uppercase focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>
            <button
              type="submit"
              disabled={loadingCode}
              className="w-full rounded-xl bg-blue-600 px-6 py-3.5 text-base font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
            >
              {loadingCode ? 'Memeriksa Kode...' : 'Lanjutkan ke Latihan'}
            </button>
          </form>
        </div>
      )}

      {/* STUDENT IDENTITY */}
      {stage === 'IDENTITY' && assignment && (
        <div className="rounded-2xl border border-slate-200 bg-white p-8">
          <div className="mb-6 border-b border-slate-200 pb-5">
            <p className="text-xs font-medium text-slate-500">
              {assignment.subject} · {assignment.teacherName} · Kode {assignment.code}
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold text-slate-900">
              {assignment.title}
            </h2>
            <p className="mt-2 font-mono text-xs tabular-nums text-slate-600">
              {assignment.questions.length} Soal Pilihan Ganda · Waktu{' '}
              {assignment.durationMinutes} Menit
            </p>
          </div>

          {errorMsg && (
            <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleStartQuiz} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                Nama Lengkap Siswa
              </label>
              <input
                type="text"
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder="Contoh: Nadia Putri Pratama"
                className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Nomor Absen
                </label>
                <input
                  type="text"
                  value={studentNumber}
                  onChange={(e) => setStudentNumber(e.target.value)}
                  placeholder="Contoh: 14"
                  className="w-full rounded-lg border border-slate-300 px-4 py-3 font-mono text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Kelas
                </label>
                <input
                  type="text"
                  value={className}
                  onChange={(e) => setClassName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-4">
              <button
                type="button"
                onClick={() => setStage('ENTER_CODE')}
                className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Ganti Kode
              </button>
              <button
                type="submit"
                className="rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-700"
              >
                Mulai Mengerjakan
              </button>
            </div>
          </form>
        </div>
      )}

      {/* QUIZ TAKING */}
      {stage === 'QUIZ' && assignment && currentQ && (
        <div className="space-y-5">
          {/* Header status */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-5 py-3.5">
            <div>
              <p className="font-display text-sm font-bold text-slate-900">
                {assignment.title}
              </p>
              <p className="text-xs text-slate-500">
                {studentName} · {className}
              </p>
            </div>
            <div className="flex items-center gap-4">
              <span className="font-mono text-xs tabular-nums text-slate-600">
                Terjawab {answeredCount}/{orderedQuestions.length}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 font-mono text-sm font-bold tabular-nums ${
                  secondsLeft < 60 ? 'text-red-600' : 'text-slate-900'
                }`}
              >
                <Clock className="h-4 w-4" />
                {formatTimer(secondsLeft)}
              </span>
            </div>
          </div>

          {/* Question Navigator */}
          <div className="flex flex-wrap gap-2">
            {orderedQuestions.map((q, idx) => {
              const isCurrent = idx === currentIdx;
              const isAnswered = answers[q.id] !== undefined;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setCurrentIdx(idx)}
                  className={`flex h-9 w-9 items-center justify-center rounded-lg font-mono text-xs font-semibold tabular-nums transition-colors ${
                    isCurrent
                      ? 'bg-blue-600 text-white'
                      : isAnswered
                      ? 'border border-emerald-300 bg-emerald-50 text-emerald-800'
                      : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          {/* Active Question Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
            <p className="font-mono text-xs font-medium text-slate-500">
              Pertanyaan {currentIdx + 1} dari {orderedQuestions.length}
            </p>
            <h3 className="mt-2 font-display text-xl leading-snug font-bold text-slate-900">
              {currentQ.prompt}
            </h3>

            <div className="mt-6 space-y-3">
              {currentQ.options.map((opt, optIdx) => {
                const selected = answers[currentQ.id] === optIdx;
                return (
                  <button
                    key={optIdx}
                    type="button"
                    onClick={() =>
                      setAnswers((prev) => ({
                        ...prev,
                        [currentQ.id]: optIdx,
                      }))
                    }
                    className={`flex min-h-[56px] w-full items-center gap-4 rounded-xl border px-4 py-3 text-left transition-colors ${
                      selected
                        ? 'border-blue-600 bg-blue-50/70 text-slate-900'
                        : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-mono text-sm font-bold ${
                        selected
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {LETTERS[optIdx]}
                    </span>
                    <span className="text-base font-medium">{opt}</span>
                  </button>
                );
              })}
            </div>

            {errorMsg && (
              <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
                {errorMsg}
              </div>
            )}

            <div className="mt-8 flex items-center justify-between border-t border-slate-200 pt-5">
              <button
                type="button"
                disabled={currentIdx === 0}
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                <ArrowLeft className="h-4 w-4" />
                Sebelumnya
              </button>

              {currentIdx + 1 < orderedQuestions.length ? (
                <button
                  type="button"
                  onClick={() =>
                    setCurrentIdx((i) => Math.min(orderedQuestions.length - 1, i + 1))
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
                >
                  Selanjutnya
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleSubmitExercise}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                  {submitting ? 'Mengirim...' : 'Kumpulkan Latihan'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* RESULT & EXPLANATION */}
      {stage === 'RESULT' && submissionResult && assignment && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
            <p className="text-sm font-semibold text-emerald-700">
              Latihan Berhasil Dikumpulkan
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold text-slate-900">
              Hebat, {submissionResult.studentName}!
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {assignment.title} · {submissionResult.className}
            </p>

            <div className="mx-auto mt-6 grid max-w-md grid-cols-3 gap-4 border-y border-slate-200 py-5">
              <div>
                <span className="text-xs text-slate-500">Nilai Akhir</span>
                <p className="mt-1 font-mono text-3xl font-bold tabular-nums text-blue-600">
                  {submissionResult.score}
                </p>
              </div>
              <div>
                <span className="text-xs text-slate-500">Benar</span>
                <p className="mt-1 font-mono text-3xl font-bold tabular-nums text-emerald-600">
                  {submissionResult.correctCount}/{submissionResult.totalQuestions}
                </p>
              </div>
              <div>
                <span className="text-xs text-slate-500">Durasi</span>
                <p className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-800 pt-1.5">
                  {formatTimer(submissionResult.durationSeconds)}
                </p>
              </div>
            </div>

            <div className="mt-6 flex justify-center gap-3">
              <button
                type="button"
                onClick={onExit}
                className="rounded-xl bg-slate-900 px-6 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
              >
                Selesai
              </button>
            </div>
          </div>

          {assignment.showExplanationAfter && (
            <div className="space-y-4">
              <h3 className="font-display text-lg font-bold text-slate-900">
                Pembahasan Jawaban
              </h3>
              {assignment.questions.map((q, idx) => {
                const record = submissionResult.answers.find((a) => a.questionId === q.id);
                const selectedIdx = record?.selectedIndex ?? -1;
                const isCorrect = record?.isCorrect ?? false;

                return (
                  <div
                    key={q.id}
                    className="rounded-xl border border-slate-200 bg-white p-5"
                  >
                    <div className="mb-2 flex items-center justify-between">
                      <span className="font-mono text-xs font-semibold text-slate-500">
                        Soal {idx + 1}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-semibold ${
                          isCorrect ? 'text-emerald-700' : 'text-red-600'
                        }`}
                      >
                        {isCorrect ? (
                          <>
                            <CheckCircle2 className="h-4 w-4" /> Benar
                          </>
                        ) : (
                          <>
                            <XCircle className="h-4 w-4" /> Salah
                          </>
                        )}
                      </span>
                    </div>
                    <p className="font-medium text-slate-900">{q.prompt}</p>
                    <p className="mt-2 text-sm text-slate-600">
                      Jawabanmu:{' '}
                      <strong className="text-slate-900">
                        {selectedIdx >= 0
                          ? `${LETTERS[selectedIdx]}. ${q.options[selectedIdx]}`
                          : 'Tidak dijawab'}
                      </strong>{' '}
                      · Kunci:{' '}
                      <strong className="text-emerald-700">
                        {LETTERS[q.correctIndex]}. {q.options[q.correctIndex]}
                      </strong>
                    </p>
                    {q.explanation && (
                      <p className="mt-2 rounded-lg bg-slate-50 px-3.5 py-2.5 text-xs leading-relaxed text-slate-600">
                        {q.explanation}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
