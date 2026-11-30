import clsx from 'clsx'
import { ChevronLeft, ChevronRight, Clock, Grid3x3, Keyboard, Send, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { HeaderControls } from '../components/Layout'
import Navigator from '../components/Navigator'
import { PageLoader } from '../components/Loader'
import { preloadContent } from '../components/Markdown'
import { Explanation, QuestionCard } from '../components/QuestionCard'
import StartCountdown from '../components/StartCountdown'
import { useToast } from '../components/Toast'
import { Badge, Button, Card, Modal } from '../components/ui'
import { useI18n } from '../i18n'
import { finishAttempt, formatDuration, isAnswered, isCorrect } from '../lib/session'
import { getAttempt, saveAttempt } from '../lib/storage'
import type { Attempt } from '../types'

export default function Take() {
  const { attemptId = '' } = useParams()
  const navigate = useNavigate()
  const { t } = useI18n()
  const toast = useToast()
  const [attempt, setAttempt] = useState<Attempt | null | undefined>(undefined)
  const [now, setNow] = useState(() => Date.now())
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [navOpen, setNavOpen] = useState(false)
  const finishing = useRef(false)
  const topRef = useRef<HTMLDivElement>(null)
  /** countdown / loading gate in front of the attempt */
  const [gate, setGate] = useState(true)
  const [preloaded, setPreloaded] = useState(false)
  const [progress, setProgress] = useState({ done: 0, total: 0 })

  useEffect(() => {
    let alive = true
    getAttempt(attemptId).then((a) => {
      if (!alive) return
      if (a?.status === 'finished') return navigate(`/attempt/${a.id}/result`, { replace: true })
      setAttempt(a ?? null)
      if (!a) return
      // preload math/code/fonts/images for every question while the countdown runs
      const texts = a.questions.flatMap((q) => [q.question, q.explanation ?? '', ...q.options.map((o) => o.text)])
      const images = a.questions.flatMap((q) => (q.image ? [q.image] : []))
      preloadContent(texts, images, (done, total) => alive && setProgress({ done, total })).then(
        () => alive && setPreloaded(true),
      )
    })
    return () => {
      alive = false
    }
  }, [attemptId, navigate])

  /** update + persist */
  const commit = useCallback((fn: (a: Attempt) => Attempt) => {
    setAttempt((prev) => {
      if (!prev || prev.status !== 'in_progress') return prev
      const next = fn(prev)
      saveAttempt(next)
      return next
    })
  }, [])

  const finish = useCallback(
    async (timedOut: boolean) => {
      if (finishing.current || !attempt) return
      finishing.current = true
      const done = finishAttempt(attempt, timedOut)
      await saveAttempt(done)
      if (timedOut) toast(t('take.timeUp'), 'warning')
      navigate(`/attempt/${done.id}/result`, { replace: true })
    },
    [attempt, navigate, toast, t],
  )

  // ticking clock
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(id)
  }, [])

  const notStarted = attempt?.started === false
  const remainingMs = attempt?.deadline && !notStarted ? attempt.deadline - now : null
  useEffect(() => {
    if (remainingMs !== null && remainingMs <= 0) finish(true)
  }, [remainingMs, finish])

  /** countdown finished: the clock starts now */
  const begin = useCallback(() => {
    commit((a) => {
      if (a.started !== false) return a
      const startedAt = Date.now()
      return {
        ...a,
        started: true,
        startedAt,
        deadline: a.config.timeLimitSec ? startedAt + a.config.timeLimitSec * 1000 : null,
      }
    })
    setNow(Date.now())
    setGate(false)
  }, [commit])

  const index = attempt?.currentIndex ?? 0
  const q = attempt?.questions[index]
  const instant = !!attempt && attempt.config.mode === 'practice' && attempt.config.instantFeedback
  const revealed = !!(q && instant && attempt?.revealed[q.id])

  const goTo = useCallback(
    (i: number) => {
      commit((a) => ({ ...a, currentIndex: Math.max(0, Math.min(a.questions.length - 1, i)) }))
      setNavOpen(false)
      requestAnimationFrame(() => topRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }))
    },
    [commit],
  )

  const select = useCallback(
    (optionId: string) => {
      commit((a) => {
        const cq = a.questions[a.currentIndex]
        if (!cq || a.revealed[cq.id]) return a
        const cur = a.answers[cq.id] ?? []
        const next =
          cq.type === 'multiple' ? (cur.includes(optionId) ? cur.filter((x) => x !== optionId) : [...cur, optionId]) : [optionId]
        const reveal = a.config.mode === 'practice' && a.config.instantFeedback && cq.type !== 'multiple'
        return {
          ...a,
          answers: { ...a.answers, [cq.id]: next },
          revealed: reveal ? { ...a.revealed, [cq.id]: true } : a.revealed,
        }
      })
    },
    [commit],
  )

  const check = useCallback(() => {
    commit((a) => {
      const cq = a.questions[a.currentIndex]
      if (!cq || !(a.answers[cq.id]?.length > 0)) return a
      return { ...a, revealed: { ...a.revealed, [cq.id]: true } }
    })
  }, [commit])

  const toggleFlag = useCallback(() => {
    commit((a) => {
      const cq = a.questions[a.currentIndex]
      return cq ? { ...a, flagged: { ...a.flagged, [cq.id]: !a.flagged[cq.id] } } : a
    })
  }, [commit])

  // keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!attempt || !q || gate || confirmOpen || navOpen) return
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return
      const k = e.key
      if (k === 'ArrowRight') goTo(index + 1)
      else if (k === 'ArrowLeft') goTo(index - 1)
      else if (k === 'f' || k === 'F') toggleFlag()
      else if (k === 'Enter' && instant && q.type === 'multiple' && !revealed) {
        e.preventDefault()
        check()
      }
      else {
        let i = -1
        if (/^[1-9]$/.test(k)) i = Number(k) - 1
        else if (/^[a-zA-Z]$/.test(k) && k.toLowerCase() !== 'f') i = k.toUpperCase().charCodeAt(0) - 65
        if (i >= 0 && i < q.options.length) {
          e.preventDefault()
          select(q.options[i].id)
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [attempt, q, index, gate, confirmOpen, navOpen, instant, revealed, goTo, toggleFlag, check, select])

  if (attempt === undefined) return <PageLoader label={t('common.loading')} />
  if (attempt === null || !q)
    return (
      <div className="mx-auto max-w-md p-6">
        <Card className="p-8 text-center">
          <p className="text-muted">{t('common.notFound')}</p>
          <Button className="mt-4" onClick={() => navigate('/')}>
            {t('common.goHome')}
          </Button>
        </Card>
      </div>
    )

  const total = attempt.questions.length
  const answeredCount = attempt.questions.filter((x) => isAnswered(attempt, x)).length
  const flaggedCount = attempt.questions.filter((x) => attempt.flagged[x.id]).length
  const isLast = index === total - 1
  const elapsedSec = notStarted ? 0 : (now - attempt.startedAt) / 1000
  const remainingSec = remainingMs !== null ? Math.max(0, remainingMs / 1000) : null
  const lowTime =
    remainingSec !== null && attempt.config.timeLimitSec ? remainingSec <= Math.max(60, attempt.config.timeLimitSec * 0.1) : false
  const submitLabel = attempt.config.mode === 'exam' ? t('take.submit') : t('take.finish')
  const selected = attempt.answers[q.id]

  return (
    <div className="flex min-h-dvh flex-col">
      {gate && (
        <StartCountdown
          title={attempt.quizTitle}
          subtitle={[
            t(`mode.${attempt.config.mode}`),
            t('common.questions', { n: total }),
            attempt.config.timeLimitSec ? t('common.minutes', { n: Math.round(attempt.config.timeLimitSec / 60) }) : t('common.untimed'),
          ].join(' · ')}
          countdown={notStarted}
          ready={preloaded}
          progress={progress}
          onDone={begin}
        />
      )}
      {/* Top bar */}
      <header className="sticky top-0 z-40 border-b border-border bg-bg/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-2 px-3 sm:h-16 sm:px-6">
          <Button variant="ghost" size="icon" onClick={() => navigate('/')} aria-label={t('take.exit')} title={t('take.exit')}>
            <X size={20} />
          </Button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold sm:text-base">{attempt.quizTitle}</p>
            <p className="flex items-center gap-1.5 truncate text-xs text-muted">
              <Badge className="px-2 py-0 text-[0.7rem]">{t(`mode.${attempt.config.mode}`)}</Badge>
              {t('take.answered', { a: answeredCount, n: total })}
            </p>
          </div>
          <div
            role="timer"
            aria-label={remainingSec !== null ? t('take.timeLeft') : t('take.elapsed')}
            className={clsx(
              'flex h-10 items-center gap-1.5 rounded-xl px-3 font-mono text-base font-semibold tabular-nums',
              lowTime ? 'animate-pulse bg-danger-soft text-danger' : 'bg-surface-2 text-fg',
            )}
          >
            <Clock size={16} />
            {formatDuration(remainingSec ?? elapsedSec)}
          </div>
          <div className="hidden sm:block">
            <HeaderControls />
          </div>
          <div className="hidden sm:block">
            <Button variant="primary" size="sm" className="h-10" onClick={() => setConfirmOpen(true)}>
              <Send size={16} />
              {submitLabel}
            </Button>
          </div>
        </div>
        <div className="h-1 bg-surface-3">
          <div className="h-full bg-primary transition-[width] duration-300" style={{ width: `${(answeredCount / total) * 100}%` }} />
        </div>
      </header>

      <div ref={topRef} className="scroll-mt-20" />
      <main className="mx-auto grid w-full max-w-6xl flex-1 gap-6 px-3 pt-4 pb-28 sm:px-6 sm:pt-6 lg:grid-cols-[minmax(0,1fr)_300px] lg:pb-10">
        <div key={q.id} className="animate-fade-in min-w-0">
          <p className="mb-2 text-sm font-medium text-muted">{t('take.of', { i: index + 1, n: total })}</p>
          <QuestionCard
            question={q}
            number={index + 1}
            selected={selected}
            onSelect={select}
            revealed={revealed}
            flagged={attempt.flagged[q.id]}
            onToggleFlag={toggleFlag}
            footer={
              <>
                {instant && q.type === 'multiple' && !revealed && (
                  <div className="mt-4 flex justify-end">
                    <Button variant="soft" disabled={!selected?.length} onClick={check}>
                      {t('take.check')}
                    </Button>
                  </div>
                )}
                {revealed && <Explanation q={q} correct={isCorrect(q, selected)} />}
              </>
            }
          />

          {/* Desktop/tablet nav */}
          <div className="mt-4 hidden items-center justify-between gap-3 sm:flex">
            <Button onClick={() => goTo(index - 1)} disabled={index === 0}>
              <ChevronLeft size={18} />
              {t('take.prev')}
            </Button>
            <Button variant="ghost" className="lg:hidden" onClick={() => setNavOpen(true)}>
              <Grid3x3 size={18} />
              {t('take.navigator')}
            </Button>
            {isLast ? (
              <Button variant="primary" onClick={() => setConfirmOpen(true)}>
                <Send size={16} />
                {submitLabel}
              </Button>
            ) : (
              <Button variant="primary" onClick={() => goTo(index + 1)}>
                {t('take.next')}
                <ChevronRight size={18} />
              </Button>
            )}
          </div>
        </div>

        {/* Sidebar navigator (desktop) */}
        <aside className="hidden lg:block">
          <div className="sticky top-24 space-y-4">
            <Card className="p-4">
              <h2 className="mb-3 font-semibold">{t('take.navigator')}</h2>
              <Navigator attempt={attempt} current={index} onJump={goTo} showResults={instant} />
            </Card>
            <Button variant="primary" className="w-full" onClick={() => setConfirmOpen(true)}>
              <Send size={16} />
              {submitLabel}
            </Button>
            <p className="flex gap-2 text-xs leading-relaxed text-subtle">
              <Keyboard size={16} className="shrink-0" />
              {t('take.shortcuts')}
            </p>
          </div>
        </aside>
      </main>

      {/* Mobile bottom bar */}
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 px-3 pt-2 backdrop-blur-md sm:hidden">
        <div className="flex items-center gap-2">
          <Button size="icon" onClick={() => goTo(index - 1)} disabled={index === 0} aria-label={t('take.prev')} className="h-12 w-12">
            <ChevronLeft size={22} />
          </Button>
          <Button variant="ghost" className="h-12 flex-1" onClick={() => setNavOpen(true)}>
            <Grid3x3 size={18} />
            <span className="tabular-nums">
              {index + 1}/{total}
            </span>
          </Button>
          {isLast ? (
            <Button variant="primary" className="h-12" onClick={() => setConfirmOpen(true)}>
              <Send size={16} />
              {submitLabel}
            </Button>
          ) : (
            <Button variant="primary" size="icon" onClick={() => goTo(index + 1)} aria-label={t('take.next')} className="h-12 w-12">
              <ChevronRight size={22} />
            </Button>
          )}
        </div>
      </nav>

      {/* Navigator sheet (mobile/tablet) */}
      <Modal open={navOpen} onClose={() => setNavOpen(false)} title={t('take.navigator')} sheet>
        <Navigator attempt={attempt} current={index} onJump={goTo} showResults={instant} />
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4 sm:hidden">
          <HeaderControls />
          <Button
            variant="primary"
            onClick={() => {
              setNavOpen(false)
              setConfirmOpen(true)
            }}
          >
            <Send size={16} />
            {submitLabel}
          </Button>
        </div>
      </Modal>

      {/* Submit confirmation */}
      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title={t('take.confirmSubmitTitle')}
        footer={
          <>
            <Button onClick={() => setConfirmOpen(false)}>{t('take.keepWorking')}</Button>
            <Button variant="primary" onClick={() => finish(false)}>
              <Send size={16} />
              {submitLabel}
            </Button>
          </>
        }
      >
        <p>{t('take.confirmSubmit', { a: answeredCount, n: total })}</p>
        {total - answeredCount > 0 && (
          <p className="mt-2 font-medium text-warning">{t('take.confirmUnanswered', { n: total - answeredCount })}</p>
        )}
        {flaggedCount > 0 && <p className="mt-1 font-medium text-warning">{t('take.confirmFlagged', { n: flaggedCount })}</p>}
      </Modal>
    </div>
  )
}
