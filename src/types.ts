export type SubjectName =
  | 'Matematika'
  | 'IPAS'
  | 'Bahasa Indonesia'
  | 'Pendidikan Pancasila'
  | 'Bahasa Inggris';

export type IFPGameMode = 'duel' | 'jeopardy' | 'tugofwar';

export interface Question {
  id: string;
  prompt: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
  points?: number;
}

export interface QuizPack {
  id: string;
  title: string;
  subject: SubjectName;
  topic: string;
  grade: string;
  estimatedMinutes: number;
  isBuiltIn: boolean;
  createdAt: string;
  questions: Question[];
}

export interface Assignment {
  id: string;
  code: string;
  title: string;
  teacherName: string;
  className: string;
  subject: SubjectName;
  quizId: string;
  durationMinutes: number;
  shuffleQuestions: boolean;
  showExplanationAfter: boolean;
  isOpen: boolean;
  createdAt: string;
  questions: Question[];
}

export interface AssignmentWithStats extends Assignment {
  submissionCount: number;
  averageScore: number;
}

export interface StudentAnswerRecord {
  questionId: string;
  selectedIndex: number;
  isCorrect: boolean;
}

export interface Submission {
  id: string;
  assignmentCode: string;
  studentName: string;
  studentNumber: string;
  className: string;
  score: number;
  correctCount: number;
  totalQuestions: number;
  durationSeconds: number;
  submittedAt: string;
  answers: StudentAnswerRecord[];
}
