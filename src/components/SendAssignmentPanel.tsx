import React, { useEffect, useMemo, useState } from 'react';
import {
  Send,
  Copy,
  Check,
  MonitorPlay,
  ExternalLink,
  MessageSquareText,
  Lock,
  Unlock,
  BarChart3,
  Trash2,
  X,
} from 'lucide-react';
import type { Assignment, AssignmentWithStats, QuizPack } from '../types';

interface SendAssignmentPanelProps {
  quizzes: QuizPack[];
  initialQuizId?: string;
  assignments: AssignmentWithStats[];
  onAssignmentCreated: (assignment: Assignment) => void;
  onToggleOpen: (code: string, isOpen: boolean) => Promise<void>;
  onDeleteAssignment: (code: string) => Promise<void>;
  onOpenStudentMode: (code: string) => void;
  onOpenGradebook: (code: string) => void;
}

export const SendAssignmentPanel: React.FC<SendAssignmentPanelProps> = ({
  quizzes,
  initialQuizId,
  assignments,
  onAssignmentCreated,
  onToggleOpen,
  onDeleteAssignment,
  onOpenStudentMode,
  onOpenGradebook,
}) => {
  const [selectedQuizId, setSelectedQuizId] = useState<string>(
    initialQuizId && quizzes.some((q) => q.id === initialQuizId)
      ? initialQuizId
      : quizzes[0]?.id ?? ''
  );
  const selectedQuiz = useMemo(
    () => quizzes.find((q) => q.id === selectedQuizId) ?? quizzes[0],
    [quizzes, selectedQuizId]
  );

  const [title, setTitle] = useState<string>(
    selectedQuiz ? `Latihan ${selectedQuiz.title}` : 'Latihan Kelas 5'
  );
  const [teacherName, setTeacherName] = useState('Wali Kelas 5');
  const [className, setClassName] = useState('Kelas 5A');
  const [durationMinutes, setDurationMinutes] = useState<number>(
    selectedQuiz?.estimatedMinutes ?? 15
  );
  const [shuffleQuestions, setShuffleQuestions] = useState(false);
  const [showExplanationAfter, setShowExplanationAfter] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [createdAssignment, setCreatedAssignment] = useState<Assignment | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showBigCodeModal, setShowBigCodeModal] = useState<Assignment | null>(null);

  useEffect(() => {
    if (initialQuizId && quizzes.some((q) => q.id === initialQuizId)) {
      setSelectedQuizId(initialQuizId);
    }
  }, [initialQuizId, quizzes]);

  useEffect(() => {
    if (selectedQuiz) {
      setTitle(`Latihan ${selectedQuiz.title}`);
      setDurationMinutes(selectedQuiz.estimatedMinutes);
    }
  }, [selectedQuiz]);

  const buildShareUrl = (code: string) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    return `${origin}/?kode=${encodeURIComponent(code)}`;
  };

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleCreateAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedQuiz) return;
    setErrorMsg('');
    setSubmitting(true);

    try {
      const response = await fetch('/api/assignments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim() || selectedQuiz.title,
          teacherName: teacherName.trim() || 'Guru Kelas 5',
          className: className.trim() || 'Kelas 5',
          subject: selectedQuiz.subject,
          quizId: selectedQuiz.id,
          durationMinutes: Math.max(3, Math.min(90, Number(durationMinutes) || 15)),
          shuffleQuestions,
          showExplanationAfter,
          questions: selectedQuiz.questions,
        }),
      });

      const data = (await response.json()) as { assignment?: Assignment; error?: string };
      if (!response.ok || !data.assignment) {
        throw new Error(data.error ?? 'Gagal membuat latihan.');
      }
      setCreatedAssignment(data.assignment);
      onAssignmentCreated(data.assignment);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Terjadi kesalahan saat mengirim latihan.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Form Kirim Latihan */}
        <form
          onSubmit={handleCreateAssignment}
          className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7"
        >
          <div className="mb-5">
            <h2 className="font-display text-xl font-bold text-slate-900">
              Kirim Latihan ke Siswa Kelas 5
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Bagikan kode atau tautan latihan agar siswa dapat mengerjakan secara mandiri dari
              rumah atau perangkat di kelas, lalu pantau nilainya otomatis.
            </p>
          </div>

          {errorMsg && (
            <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
              {errorMsg}
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                Pilih Paket Kuis
              </label>
              <select
                value={selectedQuizId}
                onChange={(e) => setSelectedQuizId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              >
                {quizzes.map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.subject} — {q.title} ({q.questions.length} Soal)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                Judul Tugas Latihan
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Latihan Persiapan Sumatif Bab 3"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Nama Guru
                </label>
                <input
                  type="text"
                  value={teacherName}
                  onChange={(e) => setTeacherName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Kelas Tujuan
                </label>
                <input
                  type="text"
                  value={className}
                  onChange={(e) => setClassName(e.target.value)}
                  placeholder="Kelas 5A"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Batas Waktu (Menit)
                </label>
                <input
                  type="number"
                  min={3}
                  max={90}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 font-mono text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between">
              <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={shuffleQuestions}
                  onChange={(e) => setShuffleQuestions(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                />
                Acak urutan soal untuk tiap siswa
              </label>

              <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={showExplanationAfter}
                  onChange={(e) => setShowExplanationAfter(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                />
                Tampilkan pembahasan setelah selesai
              </label>
            </div>
          </div>

          <div className="mt-6 flex items-center justify-end">
            <button
              type="submit"
              disabled={submitting || !selectedQuiz}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              {submitting ? 'Membuat Kode Latihan...' : 'Buat & Kirim Latihan'}
            </button>
          </div>
        </form>

        {/* Share Output Card */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
          {createdAssignment ? (
            <div className="flex h-full flex-col justify-between">
              <div>
                <p className="text-xs font-semibold text-emerald-700">
                  Latihan Siap Dibagikan
                </p>
                <h3 className="mt-1 font-display text-lg font-bold text-slate-900">
                  {createdAssignment.title}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {createdAssignment.className} · {createdAssignment.questions.length} Soal ·{' '}
                  {createdAssignment.durationMinutes} Menit
                </p>

                <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-5 text-center">
                  <span className="text-xs font-medium text-slate-500">
                    Kode Masuk Latihan Siswa
                  </span>
                  <p className="mt-1 font-mono text-4xl font-bold tracking-wider tabular-nums text-slate-900">
                    {createdAssignment.code}
                  </p>
                  <button
                    type="button"
                    onClick={() => copyText('code', createdAssignment.code)}
                    className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700"
                  >
                    {copiedKey === 'code' ? (
                      <>
                        <Check className="h-3.5 w-3.5" /> Kode Disalin
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" /> Salin Kode
                      </>
                    )}
                  </button>
                </div>

                <div className="mt-4">
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Tautan Langsung Siswa
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={buildShareUrl(createdAssignment.code)}
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-700"
                    />
                    <button
                      type="button"
                      onClick={() => copyText('url', buildShareUrl(createdAssignment.code))}
                      className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      {copiedKey === 'url' ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      {copiedKey === 'url' ? 'Tersalin' : 'Salin'}
                    </button>
                  </div>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() =>
                    copyText(
                      'wa',
                      `Halo anak-anak ${createdAssignment.className}! Silakan kerjakan latihan "${createdAssignment.title}" dari ${createdAssignment.teacherName}.\n\nBuka tautan: ${buildShareUrl(
                        createdAssignment.code
                      )}\nAtau masukkan Kode: ${createdAssignment.code}\nDurasi: ${
                        createdAssignment.durationMinutes
                      } menit. Semangat belajar!`
                    )
                  }
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                >
                  {copiedKey === 'wa' ? (
                    <Check className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <MessageSquareText className="h-4 w-4 text-emerald-600" />
                  )}
                  {copiedKey === 'wa' ? 'Pesan WhatsApp Disalin' : 'Salin Pesan WhatsApp'}
                </button>

                <button
                  type="button"
                  onClick={() => setShowBigCodeModal(createdAssignment)}
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                >
                  <MonitorPlay className="h-4 w-4 text-blue-600" />
                  Tampilkan Kode di IFP
                </button>

                <button
                  type="button"
                  onClick={() => onOpenStudentMode(createdAssignment.code)}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 sm:col-span-2"
                >
                  <ExternalLink className="h-4 w-4" />
                  Buka Halaman Siswa Sekarang
                </button>
              </div>
            </div>
          ) : (
            <div className="flex h-full flex-col items-center justify-center py-8 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
                <Send className="h-5 w-5" />
              </div>
              <h3 className="font-display text-base font-bold text-slate-900">
                Kode &amp; Tautan Latihan Muncul di Sini
              </h3>
              <p className="mt-1 max-w-xs text-sm text-slate-500">
                Pilih paket soal di sebelah kiri lalu tekan tombol Buat &amp; Kirim Latihan untuk
                mendapatkan kode unik bagi siswa.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Daftar Latihan Terkirim */}
      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-6 py-4">
          <h3 className="font-display text-lg font-bold text-slate-900">
            Riwayat Latihan Terkirim ({assignments.length})
          </h3>
          <p className="text-xs text-slate-500">
            Kelola status buka/tutup latihan, salin ulang tautan, atau lihat rekap nilai siswa.
          </p>
        </div>

        {assignments.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Belum ada latihan yang dikirim. Buat latihan pertama Anda di formulir atas.
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {assignments.map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-4 px-6 py-4 sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono font-semibold text-slate-900">{item.code}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.subject}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.className}</span>
                    <span aria-hidden="true">·</span>
                    <span className={item.isOpen ? 'font-medium text-emerald-700' : 'text-slate-500'}>
                      {item.isOpen ? 'Dibuka untuk Siswa' : 'Ditutup'}
                    </span>
                  </div>
                  <p className="mt-1 truncate font-display text-base font-bold text-slate-900">
                    {item.title}
                  </p>
                  <p className="mt-0.5 font-mono text-xs tabular-nums text-slate-500">
                    {item.submissionCount} siswa mengumpulkan · Rata-rata skor:{' '}
                    {item.averageScore}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => copyText(`list-${item.code}`, buildShareUrl(item.code))}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    {copiedKey === `list-${item.code}` ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    Salin Link
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowBigCodeModal(item)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <MonitorPlay className="h-3.5 w-3.5" />
                    Kode IFP
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleOpen(item.code, !item.isOpen)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    {item.isOpen ? (
                      <>
                        <Lock className="h-3.5 w-3.5" /> Tutup
                      </>
                    ) : (
                      <>
                        <Unlock className="h-3.5 w-3.5" /> Buka
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenGradebook(item.code)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    <BarChart3 className="h-3.5 w-3.5" />
                    Lihat Nilai
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteAssignment(item.code)}
                    title="Hapus latihan ini"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Big Code IFP Projection Modal */}
      {showBigCodeModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 p-6"
          role="dialog"
          aria-modal="true"
        >
          <div className="relative w-full max-w-3xl rounded-2xl border border-slate-700 bg-slate-900 p-8 text-center text-white sm:p-12">
            <button
              type="button"
              onClick={() => setShowBigCodeModal(null)}
              className="absolute top-5 right-5 flex h-11 w-11 items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white"
              aria-label="Tutup tampilan kode"
            >
              <X className="h-5 w-5" />
            </button>

            <p className="text-sm font-medium text-blue-300">
              {showBigCodeModal.subject} · {showBigCodeModal.className}
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">
              {showBigCodeModal.title}
            </h2>

            <div className="my-8 rounded-2xl border border-slate-700 bg-slate-950 px-6 py-10">
              <span className="text-sm text-slate-400">Masukkan Kode Latihan Ini:</span>
              <p className="mt-3 font-mono text-6xl font-bold tracking-widest tabular-nums text-amber-400 sm:text-7xl">
                {showBigCodeModal.code}
              </p>
            </div>

            <p className="text-sm text-slate-300">
              Buka aplikasi KelasLima di perangkatmu, lalu klik tombol{' '}
              <strong className="text-white">Masuk Kode Latihan</strong> dan ketik kode di atas.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
