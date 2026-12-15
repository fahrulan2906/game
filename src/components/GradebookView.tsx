import React, { useEffect, useMemo, useState } from 'react';
import { Download, RefreshCw, Eye, X, CheckCircle2, XCircle } from 'lucide-react';
import type { AssignmentWithStats, Submission } from '../types';

interface GradebookViewProps {
  assignments: AssignmentWithStats[];
  initialSelectedCode?: string;
  onRefreshAssignments: () => Promise<void>;
}

const LETTERS = ['A', 'B', 'C', 'D'] as const;

export const GradebookView: React.FC<GradebookViewProps> = ({
  assignments,
  initialSelectedCode,
  onRefreshAssignments,
}) => {
  const [selectedCode, setSelectedCode] = useState<string>(
    initialSelectedCode && assignments.some((a) => a.code === initialSelectedCode)
      ? initialSelectedCode
      : assignments[0]?.code ?? ''
  );
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(false);
  const [inspectedSubmission, setInspectedSubmission] = useState<Submission | null>(null);

  useEffect(() => {
    if (initialSelectedCode && assignments.some((a) => a.code === initialSelectedCode)) {
      setSelectedCode(initialSelectedCode);
    } else if (!selectedCode && assignments.length > 0) {
      setSelectedCode(assignments[0].code);
    }
  }, [initialSelectedCode, assignments, selectedCode]);

  const activeAssignment = useMemo(
    () => assignments.find((a) => a.code === selectedCode) ?? null,
    [assignments, selectedCode]
  );

  const loadSubmissions = async (code: string) => {
    if (!code) {
      setSubmissions([]);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/assignments/${encodeURIComponent(code)}/submissions`);
      if (res.ok) {
        const data = (await res.json()) as { submissions?: Submission[] };
        setSubmissions(Array.isArray(data.submissions) ? data.submissions : []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSubmissions(selectedCode);
  }, [selectedCode]);

  const stats = useMemo(() => {
    if (submissions.length === 0) {
      return { count: 0, avg: 0, highest: 0, passedCount: 0 };
    }
    const scores = submissions.map((s) => s.score);
    const avg = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
    const highest = Math.max(...scores);
    const passedCount = scores.filter((s) => s >= 75).length;
    return { count: submissions.length, avg, highest, passedCount };
  }, [submissions]);

  const handleExportCsv = () => {
    if (!activeAssignment || submissions.length === 0) return;
    const header = [
      'No Absen',
      'Nama Siswa',
      'Kelas',
      'Nilai',
      'Benar',
      'Total Soal',
      'Durasi (Detik)',
      'Waktu Kumpul',
    ];
    const rows = submissions.map((s) => [
      `"${s.studentNumber.replace(/"/g, '""')}"`,
      `"${s.studentName.replace(/"/g, '""')}"`,
      `"${s.className.replace(/"/g, '""')}"`,
      s.score,
      s.correctCount,
      s.totalQuestions,
      s.durationSeconds,
      `"${new Date(s.submittedAt).toLocaleString('id-ID')}"`,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rekap-nilai-${activeAssignment.code}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const formatDuration = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}m ${s}d`;
  };

  return (
    <div className="space-y-6">
      {/* Selector & Actions */}
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <label className="mb-1.5 block text-xs font-medium text-slate-500">
            Pilih Latihan Terkirim
          </label>
          {assignments.length === 0 ? (
            <p className="text-sm font-medium text-slate-700">
              Belum ada latihan yang dikirim ke siswa.
            </p>
          ) : (
            <select
              value={selectedCode}
              onChange={(e) => setSelectedCode(e.target.value)}
              className="w-full max-w-xl rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              {assignments.map((a) => (
                <option key={a.code} value={a.code}>
                  [{a.code}] {a.title} — {a.className} ({a.submissionCount} Mengumpulkan)
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={async () => {
              await onRefreshAssignments();
              await loadSubmissions(selectedCode);
            }}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <RefreshCw className="h-4 w-4" />
            Muat Ulang
          </button>
          <button
            type="button"
            disabled={submissions.length === 0}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            Unduh CSV
          </button>
        </div>
      </div>

      {/* KPI Summary Row */}
      {activeAssignment && (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <span className="text-xs text-slate-500">Siswa Mengumpulkan</span>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900">
              {stats.count}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <span className="text-xs text-slate-500">Rata-rata Nilai</span>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-blue-600">
              {stats.avg}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <span className="text-xs text-slate-500">Nilai Tertinggi</span>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-600">
              {stats.highest}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <span className="text-xs text-slate-500">Tuntas (Nilai ≥ 75)</span>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900">
              {stats.passedCount}/{stats.count}
            </p>
          </div>
        </div>
      )}

      {/* Submissions Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-6 py-4">
          <h3 className="font-display text-base font-bold text-slate-900">
            Daftar Nilai Siswa
          </h3>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Memuat daftar nilai...</div>
        ) : submissions.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Belum ada siswa yang mengumpulkan latihan ini. Bagikan kode{' '}
            <strong className="font-mono text-slate-800">{selectedCode || '-'}</strong> kepada
            siswa.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="px-6 py-3">No. Absen</th>
                  <th className="px-6 py-3">Nama Siswa</th>
                  <th className="px-6 py-3">Kelas</th>
                  <th className="px-6 py-3 text-right">Skor</th>
                  <th className="px-6 py-3 text-right">Benar</th>
                  <th className="px-6 py-3 text-right">Durasi</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3 text-right">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {submissions.map((sub) => {
                  const passed = sub.score >= 75;
                  return (
                    <tr key={sub.id} className="hover:bg-slate-50/80">
                      <td className="px-6 py-3.5 font-mono text-xs tabular-nums text-slate-600">
                        {sub.studentNumber}
                      </td>
                      <td className="px-6 py-3.5 font-medium text-slate-900">{sub.studentName}</td>
                      <td className="px-6 py-3.5 text-slate-600">{sub.className}</td>
                      <td className="px-6 py-3.5 text-right font-mono text-base font-bold tabular-nums text-slate-900">
                        {sub.score}
                      </td>
                      <td className="px-6 py-3.5 text-right font-mono text-xs tabular-nums text-slate-600">
                        {sub.correctCount}/{sub.totalQuestions}
                      </td>
                      <td className="px-6 py-3.5 text-right font-mono text-xs tabular-nums text-slate-600">
                        {formatDuration(sub.durationSeconds)}
                      </td>
                      <td className="px-6 py-3.5 text-xs font-semibold">
                        <span className={passed ? 'text-emerald-700' : 'text-amber-700'}>
                          {passed ? 'Tuntas' : 'Perlu Bimbingan'}
                        </span>
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => setInspectedSubmission(sub)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Periksa
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Inspect Student Answers Modal */}
      {inspectedSubmission && activeAssignment && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900">
                  Hasil Jawaban: {inspectedSubmission.studentName}
                </h3>
                <p className="text-xs text-slate-500">
                  Absen {inspectedSubmission.studentNumber} · {inspectedSubmission.className} ·
                  Skor {inspectedSubmission.score}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectedSubmission(null)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                aria-label="Tutup"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-6">
              {activeAssignment.questions.map((q, idx) => {
                const ans = inspectedSubmission.answers.find((a) => a.questionId === q.id);
                const picked = ans?.selectedIndex ?? -1;
                const correct = ans?.isCorrect ?? false;

                return (
                  <div key={q.id} className="rounded-lg border border-slate-200 p-4">
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="font-mono text-xs font-semibold text-slate-500">
                        Soal {idx + 1}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-semibold ${
                          correct ? 'text-emerald-700' : 'text-red-600'
                        }`}
                      >
                        {correct ? (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5" /> Benar
                          </>
                        ) : (
                          <>
                            <XCircle className="h-3.5 w-3.5" /> Salah
                          </>
                        )}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-slate-900">{q.prompt}</p>
                    <p className="mt-1.5 text-xs text-slate-600">
                      Pilihan siswa:{' '}
                      <strong className="text-slate-900">
                        {picked >= 0 ? `${LETTERS[picked]}. ${q.options[picked]}` : 'Kosong'}
                      </strong>{' '}
                      · Kunci:{' '}
                      <strong className="text-emerald-700">
                        {LETTERS[q.correctIndex]}. {q.options[q.correctIndex]}
                      </strong>
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
