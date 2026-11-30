import clsx from 'clsx'
import { Flag } from 'lucide-react'
import { useI18n } from '../i18n'
import { isAnswered, isCorrect } from '../lib/session'
import type { Attempt } from '../types'

export default function Navigator({
  attempt,
  current,
  onJump,
  showResults,
}: {
  attempt: Attempt
  current: number
  onJump: (i: number) => void
  /** color revealed questions green/red (practice with instant feedback) */
  showResults: boolean
}) {
  const { t } = useI18n()
  return (
    <div>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(2.6rem,1fr))] gap-2">
        {attempt.questions.map((q, i) => {
          const answered = isAnswered(attempt, q)
          const revealed = showResults && attempt.revealed[q.id]
          const ok = revealed && isCorrect(q, attempt.answers[q.id])
          const flagged = attempt.flagged[q.id]
          return (
            <button
              key={q.id}
              type="button"
              onClick={() => onJump(i)}
              aria-current={i === current ? 'step' : undefined}
              aria-label={`${t('take.question', { n: i + 1 })}${answered ? ` · ${t('take.legendAnswered')}` : ''}${flagged ? ` · ${t('take.legendFlagged')}` : ''}`}
              className={clsx(
                'relative flex h-10 items-center justify-center rounded-lg border text-sm font-semibold tabular-nums transition-colors',
                revealed
                  ? ok
                    ? 'border-success-border bg-success-soft text-success'
                    : 'border-danger-border bg-danger-soft text-danger'
                  : answered
                    ? 'border-primary bg-primary text-primary-fg'
                    : 'border-border bg-surface text-muted hover:border-border-strong hover:text-fg',
                i === current && 'ring-2 ring-ring ring-offset-2 ring-offset-surface',
              )}
            >
              {i + 1}
              {flagged && (
                <span className="absolute -top-1.5 -right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-warning text-surface">
                  <Flag size={9} fill="currentColor" strokeWidth={3} />
                </span>
              )}
            </button>
          )
        })}
      </div>
      <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted">
        <Legend className="border-primary bg-primary" label={t('take.legendAnswered')} />
        <Legend className="border-border bg-surface ring-2 ring-ring ring-offset-1 ring-offset-surface" label={t('take.legendCurrent')} />
        <li className="flex items-center gap-1.5">
          <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-warning text-surface">
            <Flag size={8} fill="currentColor" />
          </span>
          {t('take.legendFlagged')}
        </li>
        {showResults && (
          <>
            <Legend className="border-success-border bg-success-soft" label={t('take.legendCorrect')} />
            <Legend className="border-danger-border bg-danger-soft" label={t('take.legendWrong')} />
          </>
        )}
      </ul>
    </div>
  )
}

function Legend({ className, label }: { className: string; label: string }) {
  return (
    <li className="flex items-center gap-1.5">
      <span className={clsx('h-3.5 w-3.5 rounded border', className)} />
      {label}
    </li>
  )
}
