import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import vi from './vi'
import en from './en'
import { prefs } from '../lib/storage'

type Widen<T> = { [K in keyof T]: T[K] extends string ? string : Widen<T[K]> }
export type Dict = Widen<typeof vi>

type Leaves<T, P extends string = ''> = {
  [K in keyof T & string]: T[K] extends string ? `${P}${K}` : Leaves<T[K], `${P}${K}.`>
}[keyof T & string]
export type TKey = Leaves<Dict>

export type Lang = 'vi' | 'en'
const DICTS: Record<Lang, Dict> = { vi, en }

type Params = Record<string, string | number>

interface I18nValue {
  lang: Lang
  setLang: (l: Lang) => void
  t: (key: TKey, params?: Params) => string
  /** lookup for dynamic keys (e.g. parse issue codes); returns the key if missing */
  tx: (key: string, params?: Params) => string
}

const I18nContext = createContext<I18nValue | null>(null)

function lookup(dict: Dict, key: string): string | undefined {
  let cur: unknown = dict
  for (const part of key.split('.')) {
    if (typeof cur !== 'object' || cur === null) return undefined
    cur = (cur as Record<string, unknown>)[part]
  }
  return typeof cur === 'string' ? cur : undefined
}

function format(s: string, params?: Params) {
  if (!params) return s
  return s.replace(/\{(\w+)\}/g, (m, k) => (params[k] !== undefined ? String(params[k]) : m))
}

function initialLang(): Lang {
  const saved = prefs.get('lang')
  if (saved === 'vi' || saved === 'en') return saved
  const nav = typeof navigator !== 'undefined' ? navigator.language.toLowerCase() : 'vi'
  return nav.startsWith('vi') ? 'vi' : 'en'
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang)

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  const setLang = useCallback((l: Lang) => {
    prefs.set('lang', l)
    setLangState(l)
  }, [])

  const value = useMemo<I18nValue>(() => {
    const dict = DICTS[lang]
    const tx = (key: string, params?: Params) => format(lookup(dict, key) ?? lookup(vi, key) ?? key, params)
    return { lang, setLang, t: tx, tx }
  }, [lang, setLang])

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n() {
  const v = useContext(I18nContext)
  if (!v) throw new Error('useI18n must be used inside I18nProvider')
  return v
}
