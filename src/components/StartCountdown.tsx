import clsx from 'clsx'
import { CheckCircle2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useI18n, type TKey } from '../i18n'
import { Loader } from './Loader'

const RING_R = 88
const RING_LEN = 2 * Math.PI * RING_R
const ORBIT = [
  { l: 'A', c: 'bg-primary text-primary-fg', angle: -135 },
  { l: 'B', c: 'bg-easy text-surface', angle: -45 },
  { l: 'C', c: 'bg-medium text-surface', angle: 45 },
  { l: 'D', c: 'bg-hard text-surface', angle: 135 },
]
const CONFETTI_COLORS = ['bg-primary', 'bg-easy', 'bg-medium', 'bg-hard', 'bg-warning']
const CONFETTI = Array.from({ length: 18 }, (_, i) => {
  const a = (i / 18) * Math.PI * 2 + (i % 2 ? 0.2 : 0)
  const d = 110 + (i % 3) * 28
  return {
    dx: `${Math.round(Math.cos(a) * d)}px`,
    dy: `${Math.round(Math.sin(a) * d)}px`,
    rot: `${(i % 2 ? 1 : -1) * (180 + i * 25)}deg`,
    color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
    round: i % 3 === 0,
  }
})
const TIPS: TKey[] = ['countdown.tip1', 'countdown.tip2', 'countdown.tip3', 'countdown.tip4']

/**
 * Full-screen gate shown before an attempt:
 * - new attempt: 3 · 2 · 1 · Go! while content preloads; the timer starts on `onDone`
 * - resumed attempt: just a loader until content is ready
 * If loading takes longer than the countdown, it waits on "Go!" (preload has its own timeout).
 */
export default function StartCountdown({
  title,
  subtitle,
  countdown,
  ready,
  progress,
  onDone,
}: {
  title: string
  subtitle: string
  countdown: boolean
  ready: boolean
  progress: { done: number; total: number }
  onDone: () => void
}) {
  const { t } = useI18n()
  const [n, setN] = useState(countdown ? 3 : 0)
  const [leaving, setLeaving] = useState(false)
  const doneRef = useRef(onDone)
  doneRef.current = onDone

  // tick 3 -> 2 -> 1 -> 0
  useEffect(() => {
    if (!countdown || n <= 0) return
    const id = setTimeout(() => setN((x) => x - 1), 1000)
    return () => clearTimeout(id)
  }, [n, countdown])

  // at 0 and ready: show "Go!" briefly, then fade out
  useEffect(() => {
    if (n !== 0 || !ready || leaving) return
    const id = setTimeout(() => setLeaving(true), countdown ? 600 : 150)
    return () => clearTimeout(id)
  }, [n, ready, leaving, countdown])

  useEffect(() => {
    if (!leaving) return
    const id = setTimeout(() => doneRef.current(), 330)
    return () => clearTimeout(id)
  }, [leaving])

  const pct = progress.total ? Math.round((progress.done / progress.total) * 100) : ready ? 100 : 15
  const showGo = countdown && n === 0 && ready
  const waiting = n === 0 && !ready

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={countdown ? t('countdown.getReady') : t('countdown.resume')}
      className={clsx(
        'fixed inset-0 z-[70] flex flex-col items-center justify-center overflow-hidden bg-bg px-6 py-8',
        leaving && 'animate-overlay-out',
      )}
    >
      {/* drifting color blobs */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="animate-blob absolute -top-24 -left-20 h-72 w-72 rounded-full bg-primary/25 blur-3xl" />
        <div className="animate-blob absolute top-1/3 -right-24 h-80 w-80 rounded-full bg-easy/20 blur-3xl" style={{ animationDelay: '-5s' }} />
        <div className="animate-blob absolute -bottom-28 left-1/4 h-72 w-72 rounded-full bg-medium/20 blur-3xl" style={{ animationDelay: '-9s' }} />
      </div>

      <p className="relative text-xs font-bold tracking-[0.2em] text-primary uppercase">
        {countdown ? t('countdown.getReady') : t('countdown.resume')}
      </p>
      <h2 className="relative mt-2 line-clamp-2 max-w-md text-center text-lg font-semibold text-balance sm:text-xl">{title}</h2>
      <p className="relative mt-1 text-center text-sm text-muted">{subtitle}</p>

      {/* stage */}
      <div className="relative mt-8 h-56 w-56 shrink-0 sm:mt-10 sm:h-64 sm:w-64">
        {/* orbiting answer bubbles */}
        <div aria-hidden className="animate-orbit absolute inset-0">
          {ORBIT.map((b) => {
            const rad = (b.angle * Math.PI) / 180
            return (
              <span
                key={b.l}
                className="absolute -translate-x-1/2 -translate-y-1/2"
                style={{ left: `${50 + 50 * Math.cos(rad)}%`, top: `${50 + 50 * Math.sin(rad)}%` }}
              >
                <span className="animate-orbit-counter block">
                  <span
                    className={clsx('animate-bob flex h-9 w-9 items-center justify-center rounded-xl text-sm font-bold shadow-md', b.c)}
                    style={{ animationDelay: `${ORBIT.indexOf(b) * -0.6}s` }}
                  >
                    {b.l}
                  </span>
                </span>
              </span>
            )
          })}
        </div>

        {/* ring that drains once per second */}
        <svg viewBox="0 0 200 200" className="absolute inset-5 -rotate-90" aria-hidden>
          <circle cx="100" cy="100" r={RING_R} fill="var(--surface)" stroke="var(--surface-3)" strokeWidth="10" />
          {countdown && n > 0 && (
            <circle
              key={n}
              cx="100"
              cy="100"
              r={RING_R}
              fill="none"
              stroke="var(--primary)"
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={RING_LEN}
              className="animate-ring-drain"
              style={{ ['--ring-len' as string]: `${RING_LEN}` }}
            />
          )}
          {(showGo || (!countdown && ready)) && (
            <circle cx="100" cy="100" r={RING_R} fill="none" stroke="var(--success)" strokeWidth="10" />
          )}
        </svg>

        {/* center content */}
        <div className="absolute inset-0 flex items-center justify-center" aria-live="assertive">
          {countdown && n > 0 && (
            <span key={n} className="animate-count-pop text-7xl font-extrabold text-primary tabular-nums sm:text-8xl">
              {n}
            </span>
          )}
          {showGo && (
            <>
              {CONFETTI.map((c, i) => (
                <span
                  key={i}
                  aria-hidden
                  className={clsx('animate-confetti absolute h-2.5 w-2.5', c.round ? 'rounded-full' : 'rounded-[3px]', c.color)}
                  style={{ ['--dx' as string]: c.dx, ['--dy' as string]: c.dy, ['--rot' as string]: c.rot, animationDelay: `${(i % 4) * 0.03}s` }}
                />
              ))}
              <span className="animate-go text-3xl font-extrabold text-success sm:text-4xl">{t('countdown.go')}</span>
            </>
          )}
          {(waiting || (!countdown && !ready)) && <Loader size="sm" />}
          {!countdown && ready && <CheckCircle2 size={56} className="animate-count-pop text-success" />}
        </div>
      </div>

      {/* loading status */}
      <div className="relative mt-8 w-full max-w-xs sm:mt-10">
        <div className="h-1.5 overflow-hidden rounded-full bg-surface-3">
          <div
            className={clsx('h-full rounded-full transition-[width] duration-300', ready ? 'bg-success' : 'bg-primary')}
            style={{ width: `${ready ? 100 : pct}%` }}
          />
        </div>
        <p className={clsx('mt-2 flex items-center justify-center gap-1.5 text-xs font-medium', ready ? 'text-success' : 'text-muted')}>
          {ready && <CheckCircle2 size={14} />}
          {ready ? t('countdown.ready') : t('countdown.loading')}
        </p>
      </div>

      {countdown && (
        <p key={n} className="animate-fade-in relative mt-4 min-h-10 max-w-xs text-center text-sm text-subtle">
          {t(TIPS[(3 - Math.max(n, 0)) % TIPS.length])}
        </p>
      )}

      {countdown && (
        // always rendered (invisible when unavailable) so the layout never jumps
        <button
          type="button"
          onClick={() => setN(0)}
          disabled={!(n > 0 && ready)}
          aria-hidden={!(n > 0 && ready)}
          className={clsx(
            'relative mt-2 h-10 rounded-xl px-4 text-sm font-medium text-muted hover:bg-surface-2 hover:text-fg',
            !(n > 0 && ready) && 'invisible',
          )}
        >
          {t('countdown.skip')}
        </button>
      )}
    </div>
  )
}
