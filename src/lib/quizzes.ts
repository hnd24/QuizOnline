import type { Quiz, StoredQuiz } from '../types'
import { parseQuiz } from './parseQuiz'
import { uid } from './session'
import { listQuizzes, prefs, saveQuiz } from './storage'
import demoVi from '../samples/demo-vi.json'
import demoEn from '../samples/demo-en.json'
import template from '../samples/quiz-template.json'

export const TEMPLATE_JSON = JSON.stringify(template, null, 2)

const SAMPLES: { id: string; data: unknown }[] = [
  { id: 'sample-vi', data: demoVi },
  { id: 'sample-en', data: demoEn },
]

export async function addSamples(): Promise<void> {
  for (const s of SAMPLES) {
    const r = parseQuiz(s.data)
    if (r.quiz) await saveQuiz({ id: s.id, importedAt: Date.now(), sample: true, quiz: r.quiz })
  }
}

/** Seeds the sample quizzes once, on the very first visit. */
export async function ensureSeeded(): Promise<void> {
  if (prefs.get('seeded')) return
  prefs.set('seeded', '1')
  if ((await listQuizzes()).length === 0) await addSamples()
}

export async function addQuiz(quiz: Quiz): Promise<StoredQuiz> {
  const stored: StoredQuiz = { id: uid(), importedAt: Date.now(), quiz }
  await saveQuiz(stored)
  return stored
}

/** Converts a normalized quiz back to the documented JSON format. */
export function quizToJson(quiz: Quiz): string {
  const out = {
    title: quiz.title,
    description: quiz.description,
    subject: quiz.subject,
    language: quiz.language,
    timeLimitMinutes: quiz.timeLimitMinutes,
    questions: quiz.questions.map((q) => ({
      id: q.id,
      type: q.type,
      difficulty: q.difficulty,
      question: q.question,
      image: q.image,
      options: q.type === 'true_false' ? undefined : q.options,
      answer: q.type === 'true_false' ? q.answer[0] === 'true' : q.type === 'single' ? q.answer[0] : q.answer,
      explanation: q.explanation,
      tags: q.tags,
    })),
  }
  return JSON.stringify(out, null, 2)
}

export function downloadText(filename: string, text: string, mime = 'application/json') {
  const blob = new Blob([text], { type: `${mime};charset=utf-8` })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function slugify(s: string): string {
  return (
    s
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/đ/gi, 'd')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 60) || 'quiz'
  )
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    ta.remove()
    return ok
  }
}
