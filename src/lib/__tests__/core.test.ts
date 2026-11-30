import { describe, expect, it } from 'vitest'
import { parseQuiz, parseQuizText } from '../parseQuiz'
import { computeResult, createAttempt, defaultConfig, isCorrect, plannedCount, selectQuestions } from '../session'
import template from '../../samples/quiz-template.json'
import demoVi from '../../samples/demo-vi.json'
import demoEn from '../../samples/demo-en.json'
import type { SessionConfig } from '../../types'

describe('parseQuiz', () => {
  it('accepts the template and bundled samples without errors or warnings', () => {
    for (const d of [template, demoVi, demoEn]) {
      const r = parseQuiz(d)
      expect(r.errors).toEqual([])
      expect(r.warnings).toEqual([])
      expect(r.quiz!.questions.length).toBeGreaterThan(0)
    }
  })

  it('normalizes the 3 question types', () => {
    const q = parseQuiz(template).quiz!.questions
    expect(q[0]).toMatchObject({ type: 'single', answer: ['B'] })
    expect(q[1]).toMatchObject({ type: 'multiple', answer: ['A', 'C'] })
    expect(q[2]).toMatchObject({ type: 'true_false', answer: ['true'] })
    expect(q[2].options.map((o) => o.id)).toEqual(['true', 'false'])
  })

  it('strips code fences and surrounding prose', () => {
    const text = 'Here you go:\n```json\n{"title":"T","questions":[{"question":"x","options":["a","b"],"answer":"B","difficulty":"easy"}]}\n```\nEnjoy!'
    const r = parseQuizText(text)
    expect(r.errors).toEqual([])
    expect(r.quiz!.questions[0].options).toEqual([
      { id: 'A', text: 'a' },
      { id: 'B', text: 'b' },
    ])
  })

  it('is lenient with aliases and reports warnings', () => {
    const r = parseQuiz({
      name: 'Alias quiz',
      questions: [
        { text: 'q', level: 'Cơ bản', choices: { A: 'x', B: 'y' }, correct: ['A', 'B'], type: 'single' },
        { question: 'tf', answer: 'Sai' },
        { question: 'no diff', options: ['1', '2'], answer: '2' },
      ],
    })
    expect(r.errors).toEqual([])
    const [a, b, c] = r.quiz!.questions
    expect(a).toMatchObject({ difficulty: 'easy', type: 'multiple', answer: ['A', 'B'] })
    expect(b).toMatchObject({ type: 'true_false', answer: ['false'] })
    expect(c).toMatchObject({ difficulty: 'medium', answer: ['B'] }) // matched by option text
    expect(r.warnings.map((w) => w.code)).toEqual(['qSingleToMultiple', 'qMissingDifficulty', 'qMissingDifficulty'])
  })

  it('reports unusable questions as errors', () => {
    const r = parseQuiz({ title: 't', questions: [{ question: 'q', options: ['a', 'b'], answer: 'Z', difficulty: 'easy' }, { options: [] }] })
    expect(r.quiz).toBeUndefined()
    expect(r.errors.map((e) => e.code)).toEqual(['qUnknownAnswer', 'qMissingText'])
    expect(parseQuizText('{oops').errors[0].code).toBe('invalidJson')
    expect(parseQuiz({ title: 'x', questions: [] }).errors[0].code).toBe('noQuestions')
  })

  it('renames duplicate ids', () => {
    const r = parseQuiz({ title: 't', questions: [1, 2].map(() => ({ id: 'q', question: 'q', answer: true, difficulty: 'hard' })) })
    expect(r.quiz!.questions.map((q) => q.id)).toEqual(['q', 'q_2'])
  })
})

describe('session', () => {
  const quiz = parseQuiz(demoVi).quiz!
  const base = defaultConfig(quiz)

  it('selects N random questions from chosen levels', () => {
    const cfg: SessionConfig = { ...base, difficulties: ['hard'], count: 3 }
    const qs = selectQuestions(quiz, cfg)
    expect(qs).toHaveLength(3)
    expect(qs.every((q) => q.difficulty === 'hard')).toBe(true)
    expect(new Set(qs.map((q) => q.id)).size).toBe(3)
    expect(plannedCount(quiz, { ...cfg, count: 99 })).toBe(4)
  })

  it('selects per level and keeps order when not shuffling', () => {
    const cfg: SessionConfig = { ...base, selectionMode: 'perLevel', perLevel: { easy: 2, medium: 0, hard: 1 }, shuffleQuestions: false }
    const qs = selectQuestions(quiz, cfg)
    expect(qs.map((q) => q.difficulty)).toEqual(['easy', 'easy', 'hard'])
  })

  it('keeps original order for "all questions, no shuffle"', () => {
    const qs = selectQuestions(quiz, { ...base, shuffleQuestions: false })
    expect(qs.map((q) => q.id)).toEqual(quiz.questions.map((q) => q.id))
  })

  it('shuffles options but never true/false', () => {
    const qs = selectQuestions(quiz, { ...base, shuffleOptions: true })
    for (const q of qs) if (q.type === 'true_false') expect(q.options.map((o) => o.id)).toEqual(['true', 'false'])
  })

  it('scores multiple-answer questions all-or-nothing', () => {
    const q = quiz.questions.find((x) => x.type === 'multiple')!
    expect(isCorrect(q, q.answer)).toBe(true)
    expect(isCorrect(q, [...q.answer].reverse())).toBe(true)
    expect(isCorrect(q, q.answer.slice(0, 1))).toBe(false)
    expect(isCorrect(q, [...q.answer, 'X'])).toBe(false)
  })

  it('computes results', () => {
    const a = createAttempt('id', quiz, { ...base, shuffleQuestions: false, timeLimitSec: 60 })
    const [q1, q2] = a.questions
    a.answers[q1.id] = q1.answer
    a.answers[q2.id] = ['zzz']
    const r = computeResult(a, a.startedAt + 120_000, true)
    expect(r).toMatchObject({ correct: 1, wrong: 1, unanswered: quiz.questions.length - 2, durationSec: 60, timedOut: true })
    expect(r.byDifficulty.easy.correct).toBe(1)
  })
})
