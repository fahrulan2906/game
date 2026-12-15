import React, { useState } from 'react';
import { X, Plus, Trash2, CheckCircle2 } from 'lucide-react';
import type { Question, QuizPack, SubjectName } from '../types';

interface QuizBuilderModalProps {
  initialQuiz?: QuizPack | null;
  onClose: () => void;
  onSave: (quiz: QuizPack) => Promise<void>;
}

const SUBJECTS: SubjectName[] = [
  'Matematika',
  'IPAS',
  'Bahasa Indonesia',
  'Pendidikan Pancasila',
  'Bahasa Inggris',
];

function createEmptyQuestion(index: number): Question {
  return {
    id: `q-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 5)}`,
    prompt: '',
    options: ['', '', '', ''],
    correctIndex: 0,
    explanation: '',
    points: 100,
  };
}

export const QuizBuilderModal: React.FC<QuizBuilderModalProps> = ({
  initialQuiz,
  onClose,
  onSave,
}) => {
  const [title, setTitle] = useState(initialQuiz ? initialQuiz.title : '');
  const [subject, setSubject] = useState<SubjectName>(initialQuiz ? initialQuiz.subject : 'Matematika');
  const [topic, setTopic] = useState(initialQuiz ? initialQuiz.topic : '');
  const [estimatedMinutes, setEstimatedMinutes] = useState(
    initialQuiz ? initialQuiz.estimatedMinutes : 10
  );
  const [questions, setQuestions] = useState<Question[]>(
    initialQuiz && initialQuiz.questions.length > 0
      ? initialQuiz.questions.map((q) => ({ ...q, options: [...q.options] as [string, string, string, string] }))
      : [createEmptyQuestion(1), createEmptyQuestion(2)]
  );
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const updateQuestion = (qIndex: number, updater: (prev: Question) => Question) => {
    setQuestions((prev) => prev.map((item, idx) => (idx === qIndex ? updater(item) : item)));
  };

  const handleAddQuestion = () => {
    setQuestions((prev) => [...prev, createEmptyQuestion(prev.length + 1)]);
  };

  const handleRemoveQuestion = (qIndex: number) => {
    if (questions.length <= 1) return;
    setQuestions((prev) => prev.filter((_, idx) => idx !== qIndex));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!title.trim()) {
      setErrorMsg('Judul kuis wajib diisi.');
      return;
    }

    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      if (!q.prompt.trim()) {
        setErrorMsg(`Pertanyaan nomor ${i + 1} belum diisi.`);
        return;
      }
      if (q.options.some((opt) => !opt.trim())) {
        setErrorMsg(`Semua pilihan jawaban (A, B, C, D) pada soal nomor ${i + 1} wajib diisi.`);
        return;
      }
    }

    setSaving(true);
    try {
      const payload: QuizPack = {
        id:
          initialQuiz && !initialQuiz.isBuiltIn
            ? initialQuiz.id
            : `quiz-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: title.trim(),
        subject,
        topic: topic.trim() || `Materi ${subject} Kelas 5`,
        grade: 'Kelas 5 SD',
        estimatedMinutes: Math.max(3, Math.min(60, Number(estimatedMinutes) || 10)),
        isBuiltIn: false,
        createdAt:
          initialQuiz && !initialQuiz.isBuiltIn
            ? initialQuiz.createdAt
            : new Date().toISOString(),
        questions,
      };
      await onSave(payload);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan kuis.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quiz-builder-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 id="quiz-builder-title" className="text-lg font-bold text-slate-900">
              {initialQuiz && !initialQuiz.isBuiltIn ? 'Edit Paket Kuis' : 'Buat Kuis Baru Kelas 5'}
            </h2>
            <p className="text-sm text-slate-500">
              Susun soal pilihan ganda untuk dimainkan di papan IFP atau dikirim sebagai latihan.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
            aria-label="Tutup"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-6 overflow-y-auto p-6">
            {errorMsg && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
                {errorMsg}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Judul Kuis
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: Ulangan Harian Pecahan Kelas 5B"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Mata Pelajaran
                </label>
                <select
                  value={subject}
                  onChange={(e) => setSubject(e.target.value as SubjectName)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                >
                  {SUBJECTS.map((subj) => (
                    <option key={subj} value={subj}>
                      {subj}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    Topik Materi
                  </label>
                  <input
                    type="text"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    placeholder="Contoh: Pecahan"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    Durasi (Menit)
                  </label>
                  <input
                    type="number"
                    min={3}
                    max={60}
                    value={estimatedMinutes}
                    onChange={(e) => setEstimatedMinutes(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 font-mono text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>
              </div>
            </div>

            <div className="border-t border-slate-200 pt-5">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900">
                  Daftar Pertanyaan ({questions.length} Soal)
                </h3>
                <button
                  type="button"
                  onClick={handleAddQuestion}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  <Plus className="h-4 w-4" />
                  Tambah Soal
                </button>
              </div>

              <div className="space-y-6">
                {questions.map((q, qIndex) => (
                  <div
                    key={q.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-5"
                  >
                    <div className="mb-3 flex items-center justify-between">
                      <span className="font-display text-sm font-bold text-slate-800">
                        Soal {qIndex + 1}
                      </span>
                      <div className="flex items-center gap-3">
                        <label className="flex items-center gap-2 text-xs text-slate-600">
                          <span>Poin IFP:</span>
                          <select
                            value={q.points ?? 100}
                            onChange={(e) =>
                              updateQuestion(qIndex, (prev) => ({
                                ...prev,
                                points: Number(e.target.value),
                              }))
                            }
                            className="rounded border border-slate-300 bg-white px-2 py-1 font-mono text-xs tabular-nums text-slate-800"
                          >
                            <option value={100}>100</option>
                            <option value={200}>200</option>
                            <option value={300}>300</option>
                          </select>
                        </label>
                        {questions.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveQuestion(qIndex)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:text-red-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Hapus
                          </button>
                        )}
                      </div>
                    </div>

                    <textarea
                      rows={2}
                      value={q.prompt}
                      onChange={(e) =>
                        updateQuestion(qIndex, (prev) => ({ ...prev, prompt: e.target.value }))
                      }
                      placeholder="Tulis pertanyaan di sini..."
                      className="mb-3 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                    />

                    <div className="mb-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {(['A', 'B', 'C', 'D'] as const).map((letter, optIdx) => {
                        const isCorrect = q.correctIndex === optIdx;
                        return (
                          <div
                            key={letter}
                            className={`flex items-center gap-2 rounded-lg border px-3 py-2 transition-colors ${
                              isCorrect
                                ? 'border-emerald-500 bg-emerald-50/70'
                                : 'border-slate-200 bg-white'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() =>
                                updateQuestion(qIndex, (prev) => ({
                                  ...prev,
                                  correctIndex: optIdx,
                                }))
                              }
                              title={`Tandai pilihan ${letter} sebagai kunci jawaban`}
                              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md font-mono text-xs font-semibold transition-colors ${
                                isCorrect
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                              }`}
                            >
                              {letter}
                            </button>
                            <input
                              type="text"
                              value={q.options[optIdx]}
                              onChange={(e) =>
                                updateQuestion(qIndex, (prev) => {
                                  const nextOpts = [...prev.options] as [
                                    string,
                                    string,
                                    string,
                                    string,
                                  ];
                                  nextOpts[optIdx] = e.target.value;
                                  return { ...prev, options: nextOpts };
                                })
                              }
                              placeholder={`Pilihan ${letter}`}
                              className="w-full bg-transparent text-sm text-slate-900 focus:outline-none"
                            />
                            {isCorrect && (
                              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                            )}
                          </div>
                        );
                      })}
                    </div>

                    <input
                      type="text"
                      value={q.explanation}
                      onChange={(e) =>
                        updateQuestion(qIndex, (prev) => ({ ...prev, explanation: e.target.value }))
                      }
                      placeholder="Pembahasan singkat (ditampilkan ke siswa setelah selesai)"
                      className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-700 focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-6 py-4">
            <span className="text-xs text-slate-500">
              Klik huruf A, B, C, atau D untuk memilih kunci jawaban benar.
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                {saving ? 'Menyimpan...' : 'Simpan Kuis'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
