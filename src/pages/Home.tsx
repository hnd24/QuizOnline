import clsx from 'clsx'
import { ChevronRight, Download, Play, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import ImportPanel from '../components/ImportPanel'
import { Button, ConfirmDialog } from '../components/ui'
import { useI18n } from '../i18n'
import { downloadText, quizToJson, removeLegacySamples, slugify } from '../lib/quizzes'
import { countByDifficulty, isAnswered } from '../lib/session'
import { deleteAttempt, deleteQuiz, listAttempts, listQuizzes } from '../lib/storage'
import { DIFFICULTIES, type Attempt, type Difficulty, type StoredQuiz } from '../types'

const DOT: Record<Difficulty, string> = { easy: 'bg-easy', medium: 'bg-medium', hard: 'bg-hard' }

export default function Home() {
  const { t } = useI18n()
  const navigate = useNavigate()
  const [quizzes, setQuizzes] = useState<StoredQuiz[] | null>(null)
  const [attempts, setAttempts] = useState<Attempt[]>([])
  const [toDelete, setToDelete] = useState<StoredQuiz | null>(null)
  const [toDiscard, setToDiscard] = useState<Attempt | null>(null)

  const reload = useCallback(async () => {
    const [q, a] = await Promise.all([listQuizzes(), listAttempts()])
    setQuizzes(q)
    setAttempts(a)
  }, [])

  useEffect(() => {
    removeLegacySamples().then(reload)
  }, [reload])

  const inProgress = attempts.filter((a) => a.status === 'in_progress')
  const bestOf = (quizId: string) => {
    const done = attempts.filter((a) => a.quizId === quizId && a.result)
    return done.length ? Math.max(...done.map((a) => a.result!.percent)) : null
  }

  return (
    <div className="mx-auto max-w-2xl">
      {/* Hero: one primary action */}
      <section className="pt-2 text-center sm:pt-10">
        <h1 className="text-[1.75rem] leading-tight font-bold tracking-tight text-balance sm:text-4xl">{t('home.title')}</h1>
        <p className="mx-auto mt-3 max-w-md text-muted text-pretty">{t('home.subtitle')}</p>
        <div className="mt-7 sm:mt-9">
          <ImportPanel
            onImported={(added) => {
              // one file uploaded -> go straight to its setup page
              if (added.length === 1) navigate(`/quiz/${added[0].id}`)
              else reload()
            }}
          />
        </div>
      </section>

      {/* Unfinished attempts */}
      {inProgress.length > 0 && (
        <section className="mt-12">
          <h2 className="mb-3 text-sm font-semibold tracking-wide text-muted uppercase">{t('home.resumeTitle')}</h2>
          <ul className="space-y-2">
            {inProgress.map((a) => {
              const answered = a.questions.filter((q) => isAnswered(a, q)).length
              const pct = (answered / Math.max(1, a.questions.length)) * 100
              return (
                <li key={a.id} className="rounded-2xl border border-primary/30 bg-surface p-4">
                  <div className="flex items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{a.quizTitle}</p>
                      <p className="mt-0.5 text-sm text-muted">
                        {t(`mode.${a.config.mode}`)} · {t('home.answeredOf', { a: answered, n: a.questions.length })}
                      </p>
                    </div>
                    <Button size="sm" variant="primary" onClick={() => navigate(`/attempt/${a.id}`)}>
                      {t('home.resume')}
                    </Button>
                  </div>
                  <div className="mt-3 flex items-center gap-3">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-3">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
                    </div>
                    <button
                      type="button"
                      onClick={() => setToDiscard(a)}
                      className="-my-2 -mr-2 h-9 rounded-lg px-2 text-xs font-medium text-subtle hover:bg-danger-soft hover:text-danger"
                    >
                      {t('home.discard')}
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {/* Uploaded quizzes */}
      {quizzes && quizzes.length > 0 && (
        <section className="mt-12">
          <h2 className="mb-3 text-sm font-semibold tracking-wide text-muted uppercase">
            {t('home.myQuizzes')} <span className="font-normal text-subtle normal-case">· {quizzes.length}</span>
          </h2>
          <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
            {quizzes.map((s) => {
              const counts = countByDifficulty(s.quiz.questions)
              const best = bestOf(s.id)
              return (
                <li key={s.id} className="group flex items-center gap-1 pr-2 transition-colors hover:bg-surface-2 sm:gap-2 sm:pr-3">
                  <button
                    type="button"
                    onClick={() => navigate(`/quiz/${s.id}`)}
                    className="flex min-w-0 flex-1 items-center gap-3 py-3.5 pl-4 text-left"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
                      <Play size={18} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{s.quiz.title}</span>
                      <span className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-sm text-muted">
                        <span>{t('common.questions', { n: s.quiz.questions.length })}</span>
                        {s.quiz.timeLimitMinutes && <span>· {t('common.minutes', { n: s.quiz.timeLimitMinutes })}</span>}
                        <span className="inline-flex items-center gap-2" aria-hidden>
                          {DIFFICULTIES.filter((d) => counts[d] > 0).map((d) => (
                            <span key={d} className="inline-flex items-center gap-1 text-xs" title={t(`difficulty.${d}`)}>
                              <span className={clsx('h-2 w-2 rounded-full', DOT[d])} />
                              {counts[d]}
                            </span>
                          ))}
                        </span>
                        {best !== null && <span className="text-xs font-medium text-primary">{t('home.best', { p: best })}</span>}
                      </span>
                    </span>
                    <ChevronRight size={18} className="hidden shrink-0 text-subtle sm:block" />
                  </button>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={t('home.export')}
                    title={t('home.export')}
                    onClick={() => downloadText(`${slugify(s.quiz.title)}.json`, quizToJson(s.quiz))}
                  >
                    <Download size={18} />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={t('home.deleteQuiz')}
                    title={t('home.deleteQuiz')}
                    onClick={() => setToDelete(s)}
                    className="hover:text-danger"
                  >
                    <Trash2 size={18} />
                  </Button>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <ConfirmDialog
        open={!!toDelete}
        title={t('home.deleteQuiz')}
        message={toDelete && t('home.deleteQuizConfirm', { title: toDelete.quiz.title })}
        confirmLabel={t('common.delete')}
        danger
        onCancel={() => setToDelete(null)}
        onConfirm={async () => {
          if (toDelete) await deleteQuiz(toDelete.id)
          setToDelete(null)
          reload()
        }}
      />
      <ConfirmDialog
        open={!!toDiscard}
        title={t('home.discard')}
        message={t('home.discardConfirm')}
        confirmLabel={t('home.discard')}
        danger
        onCancel={() => setToDiscard(null)}
        onConfirm={async () => {
          if (toDiscard) await deleteAttempt(toDiscard.id)
          setToDiscard(null)
          reload()
        }}
      />
    </div>
  )
}
