import clsx from 'clsx'
import { memo, useEffect, useState } from 'react'
import ReactMarkdown, { type Components, type Options } from 'react-markdown'
import remarkGfm from 'remark-gfm'

type PluggableList = NonNullable<Options['remarkPlugins']>

/*
 * KaTeX (math) and highlight.js (code colors) are heavy, so they are loaded
 * on demand — only when some text actually contains math or a code block.
 * Plain-text quizzes never download them.
 */
const MATH_RE = /\$[^$\n]+\$|\$\$[\s\S]+?\$\$/
const CODE_RE = /```|~~~/

/**
 * Normalizes the math syntaxes AIs commonly produce (outside code):
 * - `\[ … \]` and a `$$ … $$` alone on its line  -> centered display block
 * - `\( … \)`                                    -> inline `$ … $`
 * - `$$ … $$` inside a sentence                   -> inline but \displaystyle (full-size)
 */
export function normalizeMath(src: string): string {
  return src
    .split(/(```[\s\S]*?(?:```|$)|~~~[\s\S]*?(?:~~~|$)|`[^`\n]*`)/)
    .map((part, i) => {
      if (i % 2 === 1) return part // code: leave untouched
      return part
        .replace(/\\\[([\s\S]+?)\\\]/g, (_, m: string) => `\n$$\n${m.trim()}\n$$\n`)
        .replace(/\\\(([\s\S]+?)\\\)/g, (_, m: string) => `$${m.trim()}$`)
        .replace(/^[ \t]*\$\$([^\n]+?)\$\$[ \t]*$/gm, (_, m: string) => `$$\n${m.trim()}\n$$`)
        .replace(/\$\$([^\n$]+?)\$\$/g, (_, m: string) => `$\\displaystyle ${m.trim()}$`)
    })
    .join('')
}

type Plugins = { remark: PluggableList; rehype: PluggableList }
let mathPlugins: Plugins | null = null
let codePlugins: Plugins | null = null
let mathLoading: Promise<void> | null = null
let codeLoading: Promise<void> | null = null

function loadMath() {
  mathLoading ??= Promise.all([import('remark-math'), import('rehype-katex'), import('katex/dist/katex.min.css')]).then(
    ([rm, rk]) => {
      mathPlugins = {
        remark: [[rm.default, { singleDollarTextMath: true }]],
        rehype: [[rk.default, { throwOnError: false, strict: false }]],
      }
    },
  )
  return mathLoading
}

function loadCode() {
  codeLoading ??= import('rehype-highlight').then((rh) => {
    codePlugins = { remark: [], rehype: [[rh.default, { detect: true }]] }
  })
  return codeLoading
}

const components: Components = {
  a: ({ node: _node, ...props }) => <a {...props} target="_blank" rel="noopener noreferrer" />,
  img: ({ node: _node, ...props }) => <img {...props} loading="lazy" referrerPolicy="no-referrer" />,
}

/**
 * Renders question/option/explanation text: Markdown + GFM tables,
 * code highlighting, KaTeX math, images. Raw HTML is NOT rendered (safe for
 * untrusted AI output).
 */
export const Markdown = memo(function Markdown({
  children,
  inline = false,
  className,
}: {
  children: string
  inline?: boolean
  className?: string
}) {
  const text = normalizeMath(children)
  const needsMath = MATH_RE.test(text)
  const needsCode = CODE_RE.test(text)
  const ready = (!needsMath || !!mathPlugins) && (!needsCode || !!codePlugins)
  const [, rerender] = useState(0)

  useEffect(() => {
    if (ready) return
    let alive = true
    Promise.all([needsMath && loadMath(), needsCode && loadCode()]).then(() => alive && rerender((n) => n + 1))
    return () => {
      alive = false
    }
  }, [ready, needsMath, needsCode])

  const remark: PluggableList = [remarkGfm, ...(needsMath && mathPlugins ? mathPlugins.remark : [])]
  const rehype: PluggableList = [
    ...(needsMath && mathPlugins ? mathPlugins.rehype : []),
    ...(needsCode && codePlugins ? codePlugins.rehype : []),
  ]

  return (
    // keep the layout while plugins load, but don't flash raw LaTeX
    <div className={clsx('md', inline && 'md-inline', !ready && 'invisible', className)}>
      <ReactMarkdown remarkPlugins={remark} rehypePlugins={rehype} components={components}>
        {text}
      </ReactMarkdown>
    </div>
  )
})
