import type { Difficulty, Option, Question, QuestionType, Quiz } from '../types'

/**
 * Parses quiz JSON produced by an AI. It is intentionally lenient: common
 * variations (aliases, options as plain strings, code fences around the JSON,
 * missing difficulty…) are normalized and reported as warnings; only problems
 * that make a question unusable are errors.
 */

export interface ParseIssue {
  /** i18n key under `parse.` */
  code: string
  /** 1-based question number, if the issue is about a question */
  q?: number
  params?: Record<string, string | number>
}

export interface ParseResult {
  quiz?: Quiz
  errors: ParseIssue[]
  warnings: ParseIssue[]
}

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (v: unknown): string | undefined =>
  typeof v === 'string' ? v.trim() || undefined : typeof v === 'number' ? String(v) : undefined
const pick = (o: Obj, ...keys: string[]): unknown => {
  for (const k of keys) if (o[k] !== undefined && o[k] !== null) return o[k]
  return undefined
}

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'

const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[\s_-]+/g, ' ')
    .trim()

const DIFFICULTY_ALIASES: Record<string, Difficulty> = {
  easy: 'easy', basic: 'easy', beginner: 'easy', 'co ban': 'easy', de: 'easy', '1': 'easy',
  medium: 'medium', normal: 'medium', intermediate: 'medium', moderate: 'medium', 'trung binh': 'medium', '2': 'medium',
  hard: 'hard', difficult: 'hard', advanced: 'hard', kho: 'hard', '3': 'hard',
}

const TYPE_ALIASES: Record<string, QuestionType> = {
  single: 'single', 'single choice': 'single', 'one choice': 'single', radio: 'single', mcq: 'single',
  multiple: 'multiple', 'multiple choice': 'multiple', multi: 'multiple', 'multi select': 'multiple', checkbox: 'multiple', 'multiple answer': 'multiple', 'multiple answers': 'multiple',
  'true false': 'true_false', truefalse: 'true_false', tf: 'true_false', boolean: 'true_false', 'dung sai': 'true_false',
}

const TRUE_WORDS = new Set(['true', 'dung', 't', 'yes', 'right', 'correct'])
const FALSE_WORDS = new Set(['false', 'sai', 'f', 'no', 'wrong', 'incorrect'])

function toBool(v: unknown): boolean | undefined {
  if (typeof v === 'boolean') return v
  const s = str(v)
  if (!s) return undefined
  const f = fold(s)
  if (TRUE_WORDS.has(f)) return true
  if (FALSE_WORDS.has(f)) return false
  return undefined
}

/** Parses JSON, tolerating a BOM, a markdown code fence or prose around it. */
export function extractJson(text: string): unknown {
  const s = text.replace(/^\uFEFF/, '').trim()
  // 1) the text itself is valid JSON (it may legitimately contain ``` inside strings)
  try {
    return JSON.parse(s)
  } catch (e) {
    const candidates: string[] = []
    // 2) a ```json … ``` block — take the outermost fence pair
    const open = s.search(/```[a-zA-Z]*\s*[[{]/)
    const close = s.lastIndexOf('```')
    if (open >= 0 && close > open) candidates.push(s.slice(s.indexOf('\n', open) + 1 || open + 3, close))
    // 3) the outermost {...} or [...] block
    const first = s.search(/[[{]/)
    const last = Math.max(s.lastIndexOf('}'), s.lastIndexOf(']'))
    if (first >= 0 && last > first) candidates.push(s.slice(first, last + 1))
    for (const c of candidates) {
      try {
        return JSON.parse(c.trim())
      } catch {
        /* try next */
      }
    }
    throw e
  }
}

export function parseQuizText(text: string): ParseResult {
  let data: unknown
  try {
    data = extractJson(text)
  } catch (e) {
    return { errors: [{ code: 'invalidJson', params: { message: (e as Error).message } }], warnings: [] }
  }
  return parseQuiz(data)
}

export function parseQuiz(data: unknown): ParseResult {
  const errors: ParseIssue[] = []
  const warnings: ParseIssue[] = []

  let root: Obj
  if (Array.isArray(data)) {
    root = { questions: data }
  } else if (isObj(data)) {
    root = data
  } else {
    return { errors: [{ code: 'notObject' }], warnings }
  }

  let title = str(pick(root, 'title', 'name', 'quizTitle'))
  if (!title) {
    warnings.push({ code: 'missingTitle' })
    title = 'Untitled quiz'
  }

  const rawQuestions = pick(root, 'questions', 'items', 'quiz')
  if (!Array.isArray(rawQuestions) || rawQuestions.length === 0) {
    return { errors: [{ code: 'noQuestions' }], warnings }
  }

  let timeLimitMinutes: number | undefined
  const rawTime = pick(root, 'timeLimitMinutes', 'timeLimit', 'durationMinutes', 'duration')
  if (rawTime !== undefined) {
    const n = Number(rawTime)
    if (Number.isFinite(n) && n > 0) timeLimitMinutes = Math.round(n)
    else warnings.push({ code: 'badTimeLimit' })
  }

  const questions: Question[] = []
  const usedIds = new Set<string>()

  rawQuestions.forEach((raw, i) => {
    const q = i + 1
    if (!isObj(raw)) {
      errors.push({ code: 'qNotObject', q })
      return
    }
    const parsed = parseQuestion(raw, q, errors, warnings)
    if (!parsed) return
    let id = parsed.id || `q${q}`
    if (usedIds.has(id)) {
      let n = 2
      while (usedIds.has(`${id}_${n}`)) n++
      warnings.push({ code: 'duplicateId', q, params: { id } })
      id = `${id}_${n}`
    }
    usedIds.add(id)
    questions.push({ ...parsed, id })
  })

  if (errors.length) return { errors, warnings }

  return {
    quiz: {
      title,
      description: str(pick(root, 'description', 'desc')),
      subject: str(pick(root, 'subject', 'topic', 'category')),
      language: str(pick(root, 'language', 'lang')),
      timeLimitMinutes,
      questions,
    },
    errors,
    warnings,
  }
}

function parseQuestion(raw: Obj, q: number, errors: ParseIssue[], warnings: ParseIssue[]): Question | undefined {
  const text = str(pick(raw, 'question', 'text', 'prompt', 'content', 'title'))
  if (!text) {
    errors.push({ code: 'qMissingText', q })
    return undefined
  }

  // difficulty
  let difficulty: Difficulty = 'medium'
  const rawDiff = str(pick(raw, 'difficulty', 'level'))
  if (!rawDiff) warnings.push({ code: 'qMissingDifficulty', q })
  else {
    const d = DIFFICULTY_ALIASES[fold(rawDiff)]
    if (d) difficulty = d
    else warnings.push({ code: 'qBadDifficulty', q, params: { value: rawDiff } })
  }

  const rawAnswer = pick(raw, 'answer', 'answers', 'correct', 'correctAnswer', 'correctAnswers')
  const rawType = str(pick(raw, 'type', 'questionType', 'kind'))
  let type: QuestionType | undefined
  if (rawType) {
    type = TYPE_ALIASES[fold(rawType)]
    if (!type) warnings.push({ code: 'qBadType', q, params: { value: rawType } })
  }
  const rawOptions = pick(raw, 'options', 'choices', 'answersList')

  if (!type) {
    if (typeof rawAnswer === 'boolean' || (!rawOptions && toBool(rawAnswer) !== undefined)) type = 'true_false'
    else if (Array.isArray(rawAnswer) && rawAnswer.length > 1) type = 'multiple'
    else type = 'single'
  }

  const base = {
    id: str(raw.id) ?? '',
    difficulty,
    question: text,
    image: str(pick(raw, 'image', 'imageUrl', 'img')),
    explanation: str(pick(raw, 'explanation', 'explain', 'rationale', 'solution')),
    tags: Array.isArray(raw.tags) ? raw.tags.map(str).filter((t): t is string => !!t) : undefined,
  }

  if (type === 'true_false') {
    const v = toBool(Array.isArray(rawAnswer) ? rawAnswer[0] : rawAnswer)
    if (v === undefined) {
      errors.push({ code: 'qTfAnswer', q })
      return undefined
    }
    return {
      ...base,
      type,
      options: [
        { id: 'true', text: '' },
        { id: 'false', text: '' },
      ],
      answer: [v ? 'true' : 'false'],
    }
  }

  // options
  const options: Option[] = []
  if (Array.isArray(rawOptions)) {
    rawOptions.forEach((o, idx) => {
      if (isObj(o)) {
        const t = str(pick(o, 'text', 'label', 'content', 'value'))
        options.push({ id: str(o.id) ?? str(o.key) ?? LETTERS[idx] ?? String(idx + 1), text: t ?? '' })
      } else {
        options.push({ id: LETTERS[idx] ?? String(idx + 1), text: str(o) ?? '' })
      }
    })
  } else if (isObj(rawOptions)) {
    for (const [k, v] of Object.entries(rawOptions)) options.push({ id: k, text: str(v) ?? '' })
  }

  if (options.length < 2) {
    errors.push({ code: 'qFewOptions', q })
    return undefined
  }
  if (options.some((o) => !o.text)) warnings.push({ code: 'qEmptyOption', q })
  const ids = new Set(options.map((o) => o.id))
  if (ids.size !== options.length) {
    errors.push({ code: 'qDuplicateOptionIds', q })
    return undefined
  }

  // answer -> option ids
  const answerList = Array.isArray(rawAnswer) ? rawAnswer : rawAnswer === undefined ? [] : [rawAnswer]
  if (answerList.length === 0) {
    errors.push({ code: 'qNoAnswer', q })
    return undefined
  }
  const answer: string[] = []
  for (const a of answerList) {
    const s = str(a)
    const match =
      (s && options.find((o) => o.id === s)) ||
      (s && options.find((o) => o.id.toLowerCase() === s.toLowerCase())) ||
      (s && options.find((o) => o.text === s))
    if (!match) {
      errors.push({ code: 'qUnknownAnswer', q, params: { value: String(a) } })
      return undefined
    }
    if (!answer.includes(match.id)) answer.push(match.id)
  }

  if (type === 'single' && answer.length > 1) {
    warnings.push({ code: 'qSingleToMultiple', q })
    type = 'multiple'
  }

  return { ...base, type, options, answer }
}
