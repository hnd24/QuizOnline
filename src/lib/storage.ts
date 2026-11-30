import { createStore, del, entries, get, set } from 'idb-keyval'
import type { Attempt, StoredQuiz } from '../types'

/** Everything is stored locally in the browser (IndexedDB) — no server needed. */
const quizStore = createStore('quiz-online', 'quizzes')
const attemptStore = createStore('quiz-online-attempts', 'attempts')

export async function listQuizzes(): Promise<StoredQuiz[]> {
  const all = await entries<string, StoredQuiz>(quizStore)
  return all.map(([, v]) => v).sort((a, b) => b.importedAt - a.importedAt)
}
export const getQuiz = (id: string) => get<StoredQuiz>(id, quizStore)
export const saveQuiz = (q: StoredQuiz) => set(q.id, q, quizStore)
export const deleteQuiz = (id: string) => del(id, quizStore)

export async function listAttempts(): Promise<Attempt[]> {
  const all = await entries<string, Attempt>(attemptStore)
  return all.map(([, v]) => v).sort((a, b) => b.startedAt - a.startedAt)
}
export const getAttempt = (id: string) => get<Attempt>(id, attemptStore)
export const saveAttempt = (a: Attempt) => set(a.id, a, attemptStore)
export const deleteAttempt = (id: string) => del(id, attemptStore)

export async function clearAttempts(): Promise<void> {
  const all = await entries<string, Attempt>(attemptStore)
  await Promise.all(all.map(([k]) => del(k, attemptStore)))
}

/** Small synchronous preferences live in localStorage. */
export const prefs = {
  get(key: string): string | null {
    try {
      return localStorage.getItem(`qo.${key}`)
    } catch {
      return null
    }
  },
  set(key: string, value: string) {
    try {
      localStorage.setItem(`qo.${key}`, value)
    } catch {
      /* ignore (private mode) */
    }
  },
}
