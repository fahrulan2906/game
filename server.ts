import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type { Assignment, QuizPack, Submission } from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, 'data');
const DB_FILE = path.resolve(DATA_DIR, 'kelaslima-store.json');

interface StoreData {
  customQuizzes: QuizPack[];
  assignments: Assignment[];
  submissions: Submission[];
}

function ensureStoreFile(): StoreData {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    const initial: StoreData = {
      customQuizzes: [],
      assignments: [],
      submissions: [],
    };
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), 'utf-8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<StoreData>;
    return {
      customQuizzes: Array.isArray(parsed.customQuizzes) ? parsed.customQuizzes : [],
      assignments: Array.isArray(parsed.assignments) ? parsed.assignments : [],
      submissions: Array.isArray(parsed.submissions) ? parsed.submissions : [],
    };
  } catch {
    return { customQuizzes: [], assignments: [], submissions: [] };
  }
}

let store: StoreData = ensureStoreFile();

function saveStore() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(DB_FILE, JSON.stringify(store, null, 2), 'utf-8');
}

function generateAssignmentCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  const candidate = `K5-${suffix}`;
  if (store.assignments.some((a) => a.code === candidate)) {
    return generateAssignmentCode();
  }
  return candidate;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Custom Quizzes
  app.get('/api/quizzes', (_req, res) => {
    res.json({ quizzes: store.customQuizzes });
  });

  app.post('/api/quizzes', (req, res) => {
    const body = req.body as Partial<QuizPack>;
    if (
      !body ||
      typeof body.title !== 'string' ||
      !body.title.trim() ||
      !Array.isArray(body.questions) ||
      body.questions.length === 0
    ) {
      res.status(400).json({ error: 'Judul kuis dan minimal 1 soal wajib diisi.' });
      return;
    }

    const now = new Date().toISOString();
    const quizId =
      typeof body.id === 'string' && body.id.trim()
        ? body.id.trim()
        : `quiz-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    const sanitizedQuiz: QuizPack = {
      id: quizId,
      title: body.title.trim().slice(0, 120),
      subject: body.subject ?? 'Matematika',
      topic: (body.topic ?? 'Latihan Kelas 5').trim().slice(0, 100),
      grade: 'Kelas 5 SD',
      estimatedMinutes: Number(body.estimatedMinutes) > 0 ? Number(body.estimatedMinutes) : 10,
      isBuiltIn: false,
      createdAt: body.createdAt ?? now,
      questions: body.questions.slice(0, 50).map((q, idx) => ({
        id: typeof q.id === 'string' && q.id ? q.id : `q-${Date.now()}-${idx}`,
        prompt: String(q.prompt ?? '').trim().slice(0, 400),
        options: [
          String(q.options?.[0] ?? '').trim().slice(0, 160),
          String(q.options?.[1] ?? '').trim().slice(0, 160),
          String(q.options?.[2] ?? '').trim().slice(0, 160),
          String(q.options?.[3] ?? '').trim().slice(0, 160),
        ],
        correctIndex: Math.min(3, Math.max(0, Number(q.correctIndex) || 0)),
        explanation: String(q.explanation ?? '').trim().slice(0, 400),
        points: Number(q.points) > 0 ? Number(q.points) : 100,
      })),
    };

    const existingIndex = store.customQuizzes.findIndex((q) => q.id === quizId);
    if (existingIndex >= 0) {
      store.customQuizzes[existingIndex] = sanitizedQuiz;
    } else {
      store.customQuizzes.unshift(sanitizedQuiz);
    }
    saveStore();
    res.json({ quiz: sanitizedQuiz });
  });

  app.delete('/api/quizzes/:id', (req, res) => {
    const id = req.params.id;
    store.customQuizzes = store.customQuizzes.filter((q) => q.id !== id);
    saveStore();
    res.json({ ok: true });
  });

  // Assignments (Kirim Latihan)
  app.get('/api/assignments', (_req, res) => {
    const withStats = store.assignments.map((assignment) => {
      const subs = store.submissions.filter((s) => s.assignmentCode === assignment.code);
      const averageScore =
        subs.length > 0
          ? Math.round(subs.reduce((acc, item) => acc + item.score, 0) / subs.length)
          : 0;
      return {
        ...assignment,
        submissionCount: subs.length,
        averageScore,
      };
    });
    res.json({ assignments: withStats });
  });

  app.post('/api/assignments', (req, res) => {
    const body = req.body as Partial<Assignment>;
    if (
      !body ||
      typeof body.title !== 'string' ||
      !body.title.trim() ||
      !Array.isArray(body.questions) ||
      body.questions.length === 0
    ) {
      res.status(400).json({ error: 'Judul latihan dan daftar soal wajib diisi.' });
      return;
    }

    const code = generateAssignmentCode();
    const assignment: Assignment = {
      id: `asg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      code,
      title: body.title.trim().slice(0, 120),
      teacherName: String(body.teacherName ?? 'Guru Kelas 5').trim().slice(0, 80),
      className: String(body.className ?? 'Kelas 5A').trim().slice(0, 40),
      subject: body.subject ?? 'Matematika',
      quizId: String(body.quizId ?? 'custom'),
      durationMinutes: Number(body.durationMinutes) > 0 ? Number(body.durationMinutes) : 15,
      shuffleQuestions: Boolean(body.shuffleQuestions),
      showExplanationAfter: body.showExplanationAfter !== false,
      isOpen: true,
      createdAt: new Date().toISOString(),
      questions: body.questions.slice(0, 50),
    };

    store.assignments.unshift(assignment);
    saveStore();
    res.status(201).json({ assignment });
  });

  app.get('/api/assignments/:code', (req, res) => {
    const code = req.params.code.trim().toUpperCase();
    const assignment = store.assignments.find((a) => a.code === code);
    if (!assignment) {
      res.status(404).json({ error: 'Kode latihan tidak ditemukan. Periksa kembali kode dari gurumu.' });
      return;
    }
    res.json({ assignment });
  });

  app.patch('/api/assignments/:code', (req, res) => {
    const code = req.params.code.trim().toUpperCase();
    const idx = store.assignments.findIndex((a) => a.code === code);
    if (idx < 0) {
      res.status(404).json({ error: 'Latihan tidak ditemukan.' });
      return;
    }
    const body = req.body as { isOpen?: boolean };
    if (typeof body.isOpen === 'boolean') {
      store.assignments[idx].isOpen = body.isOpen;
    }
    saveStore();
    res.json({ assignment: store.assignments[idx] });
  });

  app.delete('/api/assignments/:code', (req, res) => {
    const code = req.params.code.trim().toUpperCase();
    store.assignments = store.assignments.filter((a) => a.code !== code);
    store.submissions = store.submissions.filter((s) => s.assignmentCode !== code);
    saveStore();
    res.json({ ok: true });
  });

  // Submissions (Hasil Siswa)
  app.get('/api/assignments/:code/submissions', (req, res) => {
    const code = req.params.code.trim().toUpperCase();
    const submissions = store.submissions
      .filter((s) => s.assignmentCode === code)
      .sort((a, b) => b.score - a.score || a.durationSeconds - b.durationSeconds);
    res.json({ submissions });
  });

  app.post('/api/submissions', (req, res) => {
    const body = req.body as {
      assignmentCode?: string;
      studentName?: string;
      studentNumber?: string;
      className?: string;
      durationSeconds?: number;
      answers?: { questionId: string; selectedIndex: number }[];
    };

    const code = String(body.assignmentCode ?? '').trim().toUpperCase();
    const assignment = store.assignments.find((a) => a.code === code);
    if (!assignment) {
      res.status(404).json({ error: 'Kode latihan tidak ditemukan.' });
      return;
    }
    if (!assignment.isOpen) {
      res.status(403).json({ error: 'Latihan ini sudah ditutup oleh guru.' });
      return;
    }
    if (!body.studentName || !String(body.studentName).trim()) {
      res.status(400).json({ error: 'Nama lengkap siswa wajib diisi.' });
      return;
    }

    const submittedMap = new Map<string, number>();
    if (Array.isArray(body.answers)) {
      for (const ans of body.answers) {
        if (ans && typeof ans.questionId === 'string') {
          submittedMap.set(ans.questionId, Number(ans.selectedIndex));
        }
      }
    }

    let correctCount = 0;
    const gradedAnswers = assignment.questions.map((q) => {
      const selectedIndex = submittedMap.has(q.id) ? (submittedMap.get(q.id) ?? -1) : -1;
      const isCorrect = selectedIndex === q.correctIndex;
      if (isCorrect) correctCount += 1;
      return {
        questionId: q.id,
        selectedIndex,
        isCorrect,
      };
    });

    const totalQuestions = assignment.questions.length;
    const score = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;

    const submission: Submission = {
      id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      assignmentCode: code,
      studentName: String(body.studentName).trim().slice(0, 80),
      studentNumber: String(body.studentNumber ?? '-').trim().slice(0, 20),
      className: String(body.className ?? assignment.className).trim().slice(0, 40),
      score,
      correctCount,
      totalQuestions,
      durationSeconds: Math.max(1, Math.round(Number(body.durationSeconds) || 1)),
      submittedAt: new Date().toISOString(),
      answers: gradedAnswers,
    };

    store.submissions.unshift(submission);
    saveStore();
    res.status(201).json({ submission });
  });

  // Vite middleware in dev, static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`KelasLima server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
