import clsx from 'clsx'
import { CheckCircle2, CircleDashed, Clock, Home, RotateCcw, Target, XCircle } from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Explanation, QuestionCard, useAnswerLabel } from '../components/QuestionCard'
import { Badge, Button, Card, SectionTitle } from '../components/ui'
import { PageLoader } from '../components/Loader'
import { useI18n } from '../i18n'
import { createAttempt, formatDuration, questionStatus, selectQuestions, shuffle, type QuestionStatus } from '../lib/session'
import { getAttempt, getQuiz, saveAttempt } from '../lib/storage'
import { DIFFICULTIES, type Attempt, type Difficulty } from '../types'
import type { TKey } from '../i18n'

type Filter = 'all' | QuestionStatus | 'flagged'

const FILTER_LABEL: Record<Filter, TKey> = {
  all: 'result.filterAll',
  correct: 'result.filterCorrect',
  wrong: 'result.filterWrong',
  unanswered: 'result.filterUnanswered',
  flagged: 'result.filterFlagged',
}
const BAR: Record<Difficulty, string> = { easy: 'bg-easy', medium: 'bg-medium', hard: 'bg-hard' }

export default function Result() {
  const { attemptId = '' } = useParams()
  const navigate = useNavigate()
  const { t, lang } = useI18n()
  const label = useAnswerLabel()
  const [attempt, setAttempt] = useState<Attempt | null | undefined>(undefined)
  const [filter, setFilter] = useState<Filter>('all')

  useEffect(() => {
    getAttempt(attemptId).then((a) => {
      if (a && a.status !== 'finished') navigate(`/attempt/${a.id}`, { replace: true })
      else setAttempt(a ?? null)
    })
  }, [attemptId, navigate])

  const statuses = useMemo(
    () => (attempt ? attempt.questions.map((q) => questionStatus(q, attempt.answers[q.id])) : []),
    [attempt],
  )

  if (attempt === undefined) return <PageLoader label={t('common.loading')} />
  if (attempt === null || !attempt.result)
    return (
      <Card className="p-8 text-center">
        <p className="text-muted">{t('common.notFound')}</p>
        <Button className="mt-4" onClick={() => navigate('/')}>
          {t('common.goHome')}
        </Button>
      </Card>
    )

  const r = attempt.result
  const verdict = r.percent >= 90 ? 'excellent' : r.percent >= 70 ? 'good' : r.percent >= 50 ? 'fair' : 'poor'
  const tone = r.percent >= 70 ? 'success' : r.percent >= 50 ? 'warning' : 'danger'
  const mistakes = attempt.questions.filter((_, i) => statuses[i] !== 'correct')
  const score10 = Math.round((r.correct / Math.max(1, r.total)) * 100) / 10

  const counts: Record<Filter, number> = {
    all: attempt.questions.length,
    correct: r.correct,
    wrong: r.wrong,
    unanswered: r.unanswered,
    flagged: attempt.questions.filter((q) => attempt.flagged[q.id]).length,
  }
  const visible = attempt.questions
    .map((q, i) => ({ q, i, s: statuses[i] }))
    .filter(({ q, s }) => filter === 'all' || (filter === 'flagged' ? attempt.flagged[q.id] : s === filter))

  async function retry(onlyMistakes: boolean) {
    if (!attempt) return
    const stored = await getQuiz(attempt.quizId)
    const quiz = stored?.quiz ?? { title: attempt.quizTitle, questions: attempt.questions }
    let questions = onlyMistakes ? mistakes : stored ? selectQuestions(quiz, attempt.config) : attempt.questions
    if (onlyMistakes && attempt.config.shuffleQuestions) questions = shuffle(questions)
    const cfg = onlyMistakes && attempt.config.timeLimitSec
      ? { ...attempt.config, timeLimitSec: Math.max(60, Math.round((attempt.config.timeLimitSec * questions.length) / attempt.questions.length)) }
      : attempt.config
    const next = createAttempt(attempt.quizId, quiz, cfg, questions)
    await saveAttempt(next)
    navigate(`/attempt/${next.id}`)
  }

  const ringColor = tone === 'success' ? 'var(--success)' : tone === 'warning' ? 'var(--warning)' : 'var(--danger)'
  const date = new Date(attempt.finishedAt ?? attempt.startedAt).toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US')

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Score hero */}
      <Card className="animate-fade-in overflow-hidden">
        <div className="flex flex-col items-center gap-6 p-5 sm:flex-row sm:p-7">
          <div className="relative h-36 w-36 shrink-0">
            <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
              <circle cx="60" cy="60" r="52" fill="none" stroke="var(--surface-3)" strokeWidth="12" />
              <circle
                cx="60"
                cy="60"
                r="52"
                fill="none"
                stroke={ringColor}
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={`${(r.percent / 100) * 326.7} 326.7`}
                className="transition-[stroke-dasharray] duration-700"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-3xl font-bold tabular-nums">{r.percent}%</span>
              <span className="text-sm text-muted">{t('result.scoreOutOf10', { s: score10 })}</span>
            </div>
          </div>
          <div className="min-w-0 flex-1 text-center sm:text-left">
            <p className="text-sm font-semibold tracking-wide text-primary uppercase">{t('result.title')}</p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight">{t(`result.${verdict}`)}</h1>
            <p className="mt-1 text-muted">{attempt.quizTitle}</p>
            <div className="mt-2 flex flex-wrap justify-center gap-1.5 sm:justify-start">
              <Badge>{t(`mode.${attempt.config.mode}`)}</Badge>
              <Badge>{date}</Badge>
              {r.timedOut && <Badge className="bg-warning-soft text-warning">{t('result.timedOut')}</Badge>}
            </div>
            <div className="mt-4 flex flex-wrap justify-center gap-2 sm:justify-start">
              <Button variant="primary" onClick={() => retry(false)}>
                <RotateCcw size={18} />
                {t('result.retry')}
              </Button>
              {mistakes.length > 0 && (
                <Button variant="soft" onClick={() => retry(true)}>
                  <Target size={18} />
                  {t('result.retryWrong', { n: mistakes.length })}
                </Button>
              )}
              <Button variant="ghost" onClick={() => navigate('/')}>
                <Home size={18} />
                {t('common.goHome')}
              </Button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 border-t border-border sm:grid-cols-4">
          <Stat icon={<CheckCircle2 size={18} />} label={t('result.correct')} value={r.correct} className="text-success" />
          <Stat icon={<XCircle size={18} />} label={t('result.wrong')} value={r.wrong} className="text-danger" />
          <Stat icon={<CircleDashed size={18} />} label={t('result.unanswered')} value={r.unanswered} className="text-muted" />
          <Stat icon={<Clock size={18} />} label={t('result.duration')} value={formatDuration(r.durationSec)} className="text-primary" />
        </div>
      </Card>

      {/* By difficulty */}
      <Card className="p-5">
        <SectionTitle>{t('result.byDifficulty')}</SectionTitle>
        <div className="space-y-3">
          {DIFFICULTIES.filter((d) => r.byDifficulty[d].total > 0).map((d) => {
            const b = r.byDifficulty[d]
            const pct = Math.round((b.correct / b.total) * 100)
            return (
              <div key={d} className="grid grid-cols-[6.5rem_1fr_auto] items-center gap-3 text-sm">
                <span className="font-medium">{t(`difficulty.${d}`)}</span>
                <div className="h-2.5 overflow-hidden rounded-full bg-surface-3">
                  <div className={clsx('h-full rounded-full', BAR[d])} style={{ width: `${pct}%` }} />
                </div>
                <span className="w-20 text-right tabular-nums text-muted">
                  {b.correct}/{b.total} · {pct}%
                </span>
              </div>
            )
          })}
        </div>
      </Card>

      {/* Review */}
      <section>
        <SectionTitle>{t('result.review')}</SectionTitle>

        {/* Mini map */}
        <Card className="mb-4 p-4">
          <div className="grid grid-cols-[repeat(auto-fill,minmax(2.4rem,1fr))] gap-1.5">
            {attempt.questions.map((q, i) => (
              <a
                key={q.id}
                href={`#rq-${i + 1}`}
                onClick={(e) => {
                  e.preventDefault()
                  setFilter('all')
                  requestAnimationFrame(() =>
                    document.getElementById(`rq-${i + 1}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
                  )
                }}
                aria-label={`${t('take.question', { n: i + 1 })}: ${t(`result.${statuses[i]}`)}`}
                className={clsx(
                  'flex h-9 items-center justify-center rounded-lg border text-sm font-semibold tabular-nums',
                  statuses[i] === 'correct' && 'border-success-border bg-success-soft text-success',
                  statuses[i] === 'wrong' && 'border-danger-border bg-danger-soft text-danger',
                  statuses[i] === 'unanswered' && 'border-border border-dashed bg-surface text-muted',
                )}
              >
                {i + 1}
              </a>
            ))}
          </div>
        </Card>

        {/* Filters */}
        <div className="-mx-4 mb-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <div role="tablist" className="flex w-max gap-1.5">
            {(['all', 'correct', 'wrong', 'unanswered', 'flagged'] as Filter[]).map((f) => (
              <button
                key={f}
                role="tab"
                aria-selected={filter === f}
                onClick={() => setFilter(f)}
                className={clsx(
                  'inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium whitespace-nowrap transition-colors',
                  filter === f ? 'border-primary bg-primary text-primary-fg' : 'border-border bg-surface text-muted hover:text-fg',
                )}
              >
                {t(FILTER_LABEL[f])}
                <span className={clsx('rounded-full px-1.5 text-xs', filter === f ? 'bg-primary-fg/20' : 'bg-surface-2')}>{counts[f]}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          {visible.length === 0 && <Card className="p-6 text-center text-muted">{t('result.noItems')}</Card>}
          {visible.map(({ q, i, s }) => (
            <div key={q.id} id={`rq-${i + 1}`} className="scroll-mt-20">
              <QuestionCard
                question={q}
                number={i + 1}
                selected={attempt.answers[q.id]}
                revealed
                flagged={attempt.flagged[q.id]}
                compact
                footer={
                  <>
                    <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm">
                      <span>
                        <span className="text-muted">{t('result.yourAnswer')}: </span>
                        <span
                          className={clsx(
                            'font-semibold',
                            s === 'correct' ? 'text-success' : s === 'wrong' ? 'text-danger' : 'text-muted',
                          )}
                        >
                          {label(q, attempt.answers[q.id])}
                        </span>
                      </span>
                      <span>
                        <span className="text-muted">{t('result.correctAnswer')}: </span>
                        <span className="font-semibold text-success">{label(q, q.answer)}</span>
                      </span>
                    </div>
                    <Explanation q={q} showVerdict={false} />
                  </>
                }
              />
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}

function Stat({ icon, label, value, className }: { icon: ReactNode; label: string; value: ReactNode; className?: string }) {
  return (
    <div className="flex flex-col items-center gap-1 border-border p-4 not-last:border-r max-sm:nth-2:border-r-0 max-sm:nth-[-n+2]:border-b">
      <span className={clsx('flex items-center gap-1.5 text-sm font-medium', className)}>
        {icon}
        {label}
      </span>
      <span className="text-2xl font-bold tabular-nums">{value}</span>
    </div>
  )
}
