import clsx from 'clsx'
import { Clock, History as HistoryIcon, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Badge, Button, Card, ConfirmDialog } from '../components/ui'
import { PageLoader } from '../components/Loader'
import { useI18n } from '../i18n'
import { formatDuration, isAnswered } from '../lib/session'
import { clearAttempts, deleteAttempt, listAttempts } from '../lib/storage'
import type { Attempt } from '../types'

export default function History() {
  const { t, lang } = useI18n()
  const navigate = useNavigate()
  const [items, setItems] = useState<Attempt[] | null>(null)
  const [confirmClear, setConfirmClear] = useState(false)
  const [toDelete, setToDelete] = useState<Attempt | null>(null)

  const reload = useCallback(() => listAttempts().then(setItems), [])
  useEffect(() => {
    reload()
  }, [reload])

  const fmt = (ms: number) =>
    new Date(ms).toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US', { dateStyle: 'medium', timeStyle: 'short' })

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <HistoryIcon className="text-primary" />
          {t('history.title')}
        </h1>
        {items && items.length > 0 && (
          <Button size="sm" variant="danger" onClick={() => setConfirmClear(true)}>
            <Trash2 size={16} />
            {t('history.clear')}
          </Button>
        )}
      </div>

      {items === null ? (
        <PageLoader label={t('common.loading')} />
      ) : items.length === 0 ? (
        <Card className="p-8 text-center text-muted">{t('history.empty')}</Card>
      ) : (
        <ul className="space-y-3">
          {items.map((a) => {
            const r = a.result
            const pct = r?.percent ?? 0
            const answered = a.questions.filter((q) => isAnswered(a, q)).length
            return (
              <li key={a.id}>
                <Card className="flex items-center gap-3 p-3 sm:gap-4 sm:p-4">
                  <div
                    className={clsx(
                      'flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl text-sm font-bold tabular-nums sm:h-16 sm:w-16',
                      !r
                        ? 'bg-primary-soft text-primary-soft-fg'
                        : pct >= 70
                          ? 'bg-success-soft text-success'
                          : pct >= 50
                            ? 'bg-warning-soft text-warning'
                            : 'bg-danger-soft text-danger',
                    )}
                  >
                    {r ? (
                      <>
                        <span className="text-base sm:text-lg">{Math.round(pct)}%</span>
                        <span className="text-[0.7rem] font-medium opacity-80">
                          {r.correct}/{r.total}
                        </span>
                      </>
                    ) : (
                      <span className="text-xs">
                        {answered}/{a.questions.length}
                      </span>
                    )}
                  </div>
                  <button
                    className="min-w-0 flex-1 text-left"
                    onClick={() => navigate(r ? `/attempt/${a.id}/result` : `/attempt/${a.id}`)}
                  >
                    <p className="truncate font-semibold hover:text-primary">{a.quizTitle}</p>
                    <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted sm:text-sm">
                      <Badge>{t(`mode.${a.config.mode}`)}</Badge>
                      {!r && <Badge className="bg-primary-soft text-primary-soft-fg">{t('history.inProgress')}</Badge>}
                      <span>{fmt(a.startedAt)}</span>
                      {r && (
                        <span className="inline-flex items-center gap-1">
                          <Clock size={13} />
                          {formatDuration(r.durationSec)}
                        </span>
                      )}
                    </p>
                  </button>
                  <div className="flex shrink-0 items-center gap-1">
                    <div className="hidden sm:block">
                      <Button
                        size="sm"
                        variant="soft"
                        onClick={() => navigate(r ? `/attempt/${a.id}/result` : `/attempt/${a.id}`)}
                      >
                        {r ? t('history.view') : t('history.continue')}
                      </Button>
                    </div>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={t('common.delete')}
                      onClick={() => setToDelete(a)}
                      className="hover:text-danger"
                    >
                      <Trash2 size={18} />
                    </Button>
                  </div>
                </Card>
              </li>
            )
          })}
        </ul>
      )}

      <ConfirmDialog
        open={confirmClear}
        title={t('history.clear')}
        message={t('history.clearConfirm')}
        confirmLabel={t('common.delete')}
        danger
        onCancel={() => setConfirmClear(false)}
        onConfirm={async () => {
          await clearAttempts()
          setConfirmClear(false)
          reload()
        }}
      />
      <ConfirmDialog
        open={!!toDelete}
        title={t('common.delete')}
        message={t('history.deleteOne')}
        confirmLabel={t('common.delete')}
        danger
        onCancel={() => setToDelete(null)}
        onConfirm={async () => {
          if (toDelete) await deleteAttempt(toDelete.id)
          setToDelete(null)
          reload()
        }}
      />
    </div>
  )
}
