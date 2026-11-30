export type Difficulty = 'easy' | 'medium' | 'hard'
export const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard']

export type QuestionType = 'single' | 'multiple' | 'true_false'

export interface Option {
  id: string
  text: string
}

/** Normalized question (after parsing the user's JSON). */
export interface Question {
  id: string
  type: QuestionType
  difficulty: Difficulty
  question: string
  image?: string
  options: Option[]
  /** ids of the correct options (always ≥ 1; exactly 1 for single / true_false) */
  answer: string[]
  explanation?: string
  tags?: string[]
}

export interface Quiz {
  title: string
  description?: string
  subject?: string
  language?: string
  /** default time limit for exam mode */
  timeLimitMinutes?: number
  questions: Question[]
}

export interface StoredQuiz {
  id: string
  importedAt: number
  quiz: Quiz
}

export type Mode = 'exam' | 'practice'

export type SelectionMode = 'random' | 'perLevel'

export interface SessionConfig {
  mode: Mode
  /** seconds; null = untimed (practice only) */
  timeLimitSec: number | null
  /** practice: reveal answer + explanation right after each question */
  instantFeedback: boolean
  selectionMode: SelectionMode
  /** random mode: which levels are in the pool */
  difficulties: Difficulty[]
  /** random mode: how many questions to draw from the pool */
  count: number
  /** perLevel mode: how many questions per level */
  perLevel: Record<Difficulty, number>
  shuffleQuestions: boolean
  shuffleOptions: boolean
}

export type AttemptStatus = 'in_progress' | 'finished'

export interface Attempt {
  id: string
  quizId: string
  quizTitle: string
  config: SessionConfig
  /** snapshot of the selected questions (options in display order) */
  questions: Question[]
  /** questionId -> selected option ids */
  answers: Record<string, string[]>
  /** practice + instantFeedback: questions whose answer has been revealed */
  revealed: Record<string, boolean>
  flagged: Record<string, boolean>
  currentIndex: number
  /** false until the 3-2-1 countdown finishes (undefined on older attempts = started) */
  started?: boolean
  startedAt: number
  /** epoch ms when the timer runs out; null if untimed */
  deadline: number | null
  finishedAt?: number
  status: AttemptStatus
  /** set when finished */
  result?: AttemptResult
}

export interface AttemptResult {
  correct: number
  wrong: number
  unanswered: number
  total: number
  /** 0..100 */
  percent: number
  durationSec: number
  timedOut: boolean
  byDifficulty: Record<Difficulty, { correct: number; total: number }>
}
