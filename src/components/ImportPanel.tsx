import clsx from 'clsx'
import { ClipboardPaste, Download, TriangleAlert, Upload, XCircle } from 'lucide-react'
import { useRef, useState } from 'react'
import { useI18n } from '../i18n'
import { parseQuizText, type ParseIssue } from '../lib/parseQuiz'
import { addQuiz, copyText, downloadTemplate } from '../lib/quizzes'
import type { StoredQuiz } from '../types'
import { Button } from './ui'
import { useToast } from './Toast'

interface Report {
  source: string
  errors: ParseIssue[]
  warnings: ParseIssue[]
}

/**
 * The home page's single primary action: drop / pick a quiz JSON file.
 * Secondary actions: paste JSON, download the template for the AI.
 */
export default function ImportPanel({ onImported }: { onImported: (added: StoredQuiz[]) => void }) {
  const { t, tx } = useI18n()
  const toast = useToast()
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [showPaste, setShowPaste] = useState(false)
  const [pasted, setPasted] = useState('')
  const [reports, setReports] = useState<Report[]>([])

  const issueText = (i: ParseIssue) => tx(`parse.${i.code}`, { ...i.params, q: i.q ?? '' })

  async function importText(text: string, source: string): Promise<StoredQuiz | null> {
    const r = parseQuizText(text)
    if (r.quiz) {
      const stored = await addQuiz(r.quiz)
      toast(t('import.success', { title: r.quiz.title, n: r.quiz.questions.length }))
      if (r.warnings.length) setReports((s) => [...s, { source, errors: [], warnings: r.warnings }])
      return stored
    }
    setReports((s) => [...s, { source, errors: r.errors, warnings: r.warnings }])
    return null
  }

  async function handleFiles(files: FileList | File[]) {
    setReports([])
    const added: StoredQuiz[] = []
    for (const f of Array.from(files)) {
      const s = await importText(await f.text(), f.name)
      if (s) added.push(s)
    }
    if (added.length) onImported(added)
  }

  async function handlePaste() {
    setReports([])
    const s = await importText(pasted, t('import.paste'))
    if (s) {
      setPasted('')
      setShowPaste(false)
      onImported([s])
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          if (e.dataTransfer.files.length) handleFiles(e.dataTransfer.files)
        }}
        className={clsx(
          'group flex w-full flex-col items-center gap-3 rounded-3xl border-2 border-dashed px-5 py-10 text-center transition-colors sm:py-14',
          dragging
            ? 'border-primary bg-primary-soft'
            : 'border-border-strong bg-surface hover:border-primary hover:bg-primary-soft/40',
        )}
      >
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-primary-fg shadow-sm transition-transform group-hover:-translate-y-0.5">
          <Upload size={26} />
        </span>
        <span className="text-lg font-semibold">{t('import.dropTitle')}</span>
        <span className="max-w-sm text-sm text-muted">{t('import.dropHint')}</span>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept=".json,application/json,text/plain"
        multiple
        hidden
        onChange={(e) => {
          if (e.target.files?.length) handleFiles(e.target.files)
          e.target.value = ''
        }}
      />

      <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
        <Button variant="ghost" size="sm" onClick={downloadTemplate}>
          <Download size={16} />
          {t('import.template')}
        </Button>
        <span className="h-4 w-px bg-border max-[359px]:hidden" aria-hidden />
        <Button variant="ghost" size="sm" onClick={() => setShowPaste((v) => !v)} aria-expanded={showPaste}>
          <ClipboardPaste size={16} />
          {t('import.paste')}
        </Button>
      </div>
      <p className="mt-1 text-center text-xs text-subtle">{t('import.templateHint')}</p>

      {showPaste && (
        <div className="animate-fade-in mt-4 space-y-3 text-left">
          <textarea
            value={pasted}
            onChange={(e) => setPasted(e.target.value)}
            placeholder={t('import.pastePlaceholder')}
            aria-label={t('import.paste')}
            rows={8}
            spellCheck={false}
            className="w-full resize-y rounded-2xl border border-border-strong bg-surface p-3 font-mono text-sm outline-none focus:border-primary"
          />
          <div className="flex justify-end">
            <Button variant="primary" disabled={!pasted.trim()} onClick={handlePaste}>
              {t('import.importBtn')}
            </Button>
          </div>
        </div>
      )}

      {reports.map((r, idx) => (
        <div
          key={idx}
          role={r.errors.length ? 'alert' : undefined}
          className={clsx(
            'animate-fade-in mt-4 rounded-2xl border p-4 text-left text-sm',
            r.errors.length ? 'border-danger-border bg-danger-soft' : 'border-warning-border bg-warning-soft',
          )}
        >
          {r.errors.length > 0 ? (
            <>
              <p className="flex items-start gap-2 font-semibold break-all text-danger">
                <XCircle size={18} className="mt-px shrink-0" />
                {t('import.failed', { file: r.source })}
              </p>
              <p className="mt-1 text-fg">{t('import.errorsTitle')}</p>
              <ul className="mt-2 list-disc space-y-1 pl-5 break-words text-fg">
                {r.errors.map((e, i) => (
                  <li key={i}>{issueText(e)}</li>
                ))}
              </ul>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <p className="text-muted">{t('import.tip')}</p>
                <Button
                  size="sm"
                  onClick={async () => {
                    await copyText(r.errors.map(issueText).join('\n'))
                    toast(t('common.copied'), 'info')
                  }}
                >
                  {t('import.copyErrors')}
                </Button>
              </div>
            </>
          ) : (
            <details>
              <summary className="flex cursor-pointer items-start gap-2 font-semibold break-all text-warning">
                <TriangleAlert size={18} className="mt-px shrink-0" />
                {r.source}: {t('import.warnings', { n: r.warnings.length })}
              </summary>
              <ul className="mt-2 list-disc space-y-1 pl-5 break-words text-fg">
                {r.warnings.map((w, i) => (
                  <li key={i}>{issueText(w)}</li>
                ))}
              </ul>
            </details>
          )}
        </div>
      ))}
    </div>
  )
}
