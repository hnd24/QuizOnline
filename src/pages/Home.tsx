import { ArrowRight, BookOpenText, Bot, Clock, Download, FileJson, Play, PlayCircle, Sparkles, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import ImportPanel from '../components/ImportPanel'
import { Badge, Button, Card, ConfirmDialog, DifficultyBadge, SectionTitle } from '../components/ui'
import { useI18n } from '../i18n'
import { addSamples, downloadText, ensureSeeded, quizToJson, slugify } from '../lib/quizzes'
import { countByDifficulty, isAnswered } from '../lib/session'
import { deleteAttempt, deleteQuiz, listAttempts, listQuizzes } from '../lib/storage'
import { DIFFICULTIES, type Attempt, type StoredQuiz } from '../types'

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
    ensureSeeded().then(reload)
  }, [reload])

  const inProgress = attempts.filter((a) => a.status === 'in_progress')

  const statsFor = (quizId: string) => {
    const done = attempts.filter((a) => a.quizId === quizId && a.result)
    const best = done.reduce((m, a) => Math.max(m, a.result!.percent), 0)
    return { count: done.length, best }
  }

  return (
    <div className="space-y-8">
      {/* Hero */}
      <section className="animate-fade-in">
        <h1 className="text-2xl font-bold tracking-tight text-balance sm:text-3xl">{t('home.title')}</h1>
        <p className="mt-2 max-w-2xl text-muted text-pretty">{t('home.subtitle')}</p>
        <ol className="mt-5 grid gap-3 sm:grid-cols-3">
          {[
            { icon: FileJson, title: t('home.step1'), desc: t('home.step1Desc') },
            { icon: Bot, title: t('home.step2'), desc: t('home.step2Desc') },
            { icon: Play, title: t('home.step3'), desc: t('home.step3Desc') },
          ].map((s, i) => (
            <li key={i} className="flex items-start gap-3 rounded-2xl border border-border bg-surface p-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
                <s.icon size={20} />
              </span>
              <span className="min-w-0">
                <span className="block font-semibold">
                  <span className="text-primary">{i + 1}.</span> {s.title}
                </span>
                <span className="block text-sm text-muted">{s.desc}</span>
              </span>
            </li>
          ))}
        </ol>
        <Link
          to="/guide"
          className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
        >
          <BookOpenText size={16} />
          {t('home.openGuide')}
          <ArrowRight size={16} />
        </Link>
      </section>

      {/* Unfinished attempts */}
      {inProgress.length > 0 && (
        <section>
          <SectionTitle icon={<PlayCircle size={20} />}>{t('home.resumeTitle')}</SectionTitle>
          <div className="grid gap-3 md:grid-cols-2">
            {inProgress.map((a) => {
              const answered = a.questions.filter((q) => isAnswered(a, q)).length
              return (
                <Card key={a.id} className="flex flex-col gap-3 border-primary/40 p-4 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{a.quizTitle}</p>
                    <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted">
                      <Badge>{t(`mode.${a.config.mode}`)}</Badge>
                      {t('home.answeredOf', { a: answered, n: a.questions.length })}
                    </p>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-3">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${(answered / Math.max(1, a.questions.length)) * 100}%` }}
                      />
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="ghost" onClick={() => setToDiscard(a)}>
                      {t('home.discard')}
                    </Button>
                    <Button size="sm" variant="primary" onClick={() => navigate(`/attempt/${a.id}`)}>
                      {t('home.resume')}
                    </Button>
                  </div>
                </Card>
              )
            })}
          </div>
        </section>
      )}

      {/* Import */}
      <section>
        <SectionTitle icon={<FileJson size={20} />}>{t('import.title')}</SectionTitle>
        <ImportPanel onImported={reload} />
      </section>

      {/* Library */}
      <section>
        <div className="mb-3 flex items-center justify-between gap-2">
          <SectionTitle icon={<BookOpenText size={20} />}>
            {t('home.library')}
            {quizzes && quizzes.length > 0 && (
              <span className="text-sm font-normal text-subtle">· {t('home.libraryCount', { n: quizzes.length })}</span>
            )}
          </SectionTitle>
          {quizzes && !quizzes.some((q) => q.sample) && (
            <Button size="sm" variant="ghost" onClick={() => addSamples().then(reload)} className="-mt-3">
              <Sparkles size={16} />
              {t('home.loadSamples')}
            </Button>
          )}
        </div>

        {quizzes === null ? (
          <p className="text-muted">{t('common.loading')}</p>
        ) : quizzes.length === 0 ? (
          <Card className="p-8 text-center text-muted">{t('home.empty')}</Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {quizzes.map((s) => {
              const counts = countByDifficulty(s.quiz.questions)
              const st = statsFor(s.id)
              return (
                <Card key={s.id} className="animate-fade-in flex flex-col p-5 transition-shadow hover:shadow-lg">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="line-clamp-2 text-lg leading-snug font-semibold">{s.quiz.title}</h3>
                    {s.sample && <Badge className="bg-primary-soft text-primary-soft-fg">{t('home.sample')}</Badge>}
                  </div>
                  {s.quiz.subject && <p className="mt-0.5 text-sm text-subtle">{s.quiz.subject}</p>}
                  {s.quiz.description && <p className="mt-2 line-clamp-2 text-sm text-muted">{s.quiz.description}</p>}

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {DIFFICULTIES.filter((d) => counts[d] > 0).map((d) => (
                      <DifficultyBadge key={d} level={d} count={counts[d]} />
                    ))}
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
                    <span className="font-medium text-fg">{t('common.questions', { n: s.quiz.questions.length })}</span>
                    {s.quiz.timeLimitMinutes && (
                      <span className="inline-flex items-center gap-1">
                        <Clock size={14} />
                        {t('common.minutes', { n: s.quiz.timeLimitMinutes })}
                      </span>
                    )}
                    {st.count > 0 && (
                      <span>
                        {t('home.attempts', { n: st.count })} · {t('home.best', { p: st.best })}
                      </span>
                    )}
                  </div>

                  <div className="mt-auto flex items-center gap-2 pt-4">
                    <Button variant="primary" className="flex-1" onClick={() => navigate(`/quiz/${s.id}`)}>
                      <Play size={18} />
                      {t('home.start')}
                    </Button>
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
                  </div>
                </Card>
              )
            })}
          </div>
        )}
      </section>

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
