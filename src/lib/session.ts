import { DIFFICULTIES } from '../types'
import type { Attempt, AttemptResult, Difficulty, Question, Quiz, SessionConfig } from '../types'

export function uid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10)
}

export function shuffle<T>(arr: readonly T[], rand: () => number = Math.random): T[] {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export function countByDifficulty(questions: Question[]): Record<Difficulty, number> {
  const c: Record<Difficulty, number> = { easy: 0, medium: 0, hard: 0 }
  for (const q of questions) c[q.difficulty]++
  return c
}

export function defaultConfig(quiz: Quiz): SessionConfig {
  const counts = countByDifficulty(quiz.questions)
  return {
    mode: 'practice',
    // practice is untimed by default; the Setup page uses quiz.timeLimitMinutes for exams
    timeLimitSec: null,
    instantFeedback: true,
    selectionMode: 'random',
    difficulties: DIFFICULTIES.filter((d) => counts[d] > 0),
    count: quiz.questions.length,
    perLevel: counts,
    shuffleQuestions: true,
    shuffleOptions: false,
  }
}

/** Number of questions the config will produce for this quiz. */
export function plannedCount(quiz: Quiz, cfg: SessionConfig): number {
  const counts = countByDifficulty(quiz.questions)
  if (cfg.selectionMode === 'perLevel') {
    return DIFFICULTIES.reduce((s, d) => s + Math.min(Math.max(0, cfg.perLevel[d] || 0), counts[d]), 0)
  }
  const pool = cfg.difficulties.reduce((s, d) => s + counts[d], 0)
  return Math.min(Math.max(0, cfg.count || 0), pool)
}

const ORDER: Record<Difficulty, number> = { easy: 0, medium: 1, hard: 2 }

export function selectQuestions(quiz: Quiz, cfg: SessionConfig, rand: () => number = Math.random): Question[] {
  let picked: Question[]
  if (cfg.selectionMode === 'perLevel') {
    picked = DIFFICULTIES.flatMap((d) => {
      const pool = quiz.questions.filter((q) => q.difficulty === d)
      const n = Math.min(Math.max(0, cfg.perLevel[d] || 0), pool.length)
      return shuffle(pool, rand).slice(0, n)
    })
  } else {
    const pool = quiz.questions.filter((q) => cfg.difficulties.includes(q.difficulty))
    const n = Math.min(Math.max(0, cfg.count || 0), pool.length)
    // When drawing a subset, always sample randomly; keep original order if not shuffling.
    const sample = n < pool.length ? shuffle(pool, rand).slice(0, n) : pool
    picked = cfg.shuffleQuestions ? sample : quiz.questions.filter((q) => sample.includes(q))
  }

  if (cfg.shuffleQuestions) picked = shuffle(picked, rand)
  else if (cfg.selectionMode === 'perLevel') picked.sort((a, b) => ORDER[a.difficulty] - ORDER[b.difficulty])

  return picked.map((q) =>
    cfg.shuffleOptions && q.type !== 'true_false' ? { ...q, options: shuffle(q.options, rand) } : q,
  )
}

export function createAttempt(quizId: string, quiz: Quiz, cfg: SessionConfig, questions?: Question[]): Attempt {
  const now = Date.now()
  return {
    id: uid(),
    quizId,
    quizTitle: quiz.title,
    config: cfg,
    questions: questions ?? selectQuestions(quiz, cfg),
    answers: {},
    revealed: {},
    flagged: {},
    currentIndex: 0,
    started: false,
    startedAt: now,
    deadline: cfg.timeLimitSec ? now + cfg.timeLimitSec * 1000 : null,
    status: 'in_progress',
  }
}

export function isAnswered(a: Attempt, q: Question): boolean {
  return (a.answers[q.id]?.length ?? 0) > 0
}

export function isCorrect(q: Question, selected: string[] | undefined): boolean {
  if (!selected || selected.length !== q.answer.length) return false
  return q.answer.every((id) => selected.includes(id))
}

export type QuestionStatus = 'correct' | 'wrong' | 'unanswered'

export function questionStatus(q: Question, selected: string[] | undefined): QuestionStatus {
  if (!selected || selected.length === 0) return 'unanswered'
  return isCorrect(q, selected) ? 'correct' : 'wrong'
}

export function computeResult(a: Attempt, finishedAt: number, timedOut: boolean): AttemptResult {
  const byDifficulty: AttemptResult['byDifficulty'] = {
    easy: { correct: 0, total: 0 },
    medium: { correct: 0, total: 0 },
    hard: { correct: 0, total: 0 },
  }
  let correct = 0
  let wrong = 0
  let unanswered = 0
  for (const q of a.questions) {
    const s = questionStatus(q, a.answers[q.id])
    byDifficulty[q.difficulty].total++
    if (s === 'correct') {
      correct++
      byDifficulty[q.difficulty].correct++
    } else if (s === 'wrong') wrong++
    else unanswered++
  }
  const total = a.questions.length
  const end = a.deadline ? Math.min(finishedAt, a.deadline) : finishedAt
  return {
    correct,
    wrong,
    unanswered,
    total,
    percent: total ? Math.round((correct / total) * 1000) / 10 : 0,
    durationSec: Math.max(0, Math.round((end - a.startedAt) / 1000)),
    timedOut,
    byDifficulty,
  }
}

export function finishAttempt(a: Attempt, timedOut = false): Attempt {
  const finishedAt = Date.now()
  return { ...a, status: 'finished', finishedAt, result: computeResult(a, finishedAt, timedOut) }
}

export function formatDuration(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`
}
