import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { readJson, writeJson } from '@/lib/storage'
import { isLanguage } from '@/i18n/types'
import { DEFAULT_PREFERENCES, PreferencesContext, type Preferences, type ThemeMode } from './PreferencesContext'

const KEY = 'preferences'
const THEMES: readonly ThemeMode[] = ['light', 'dark', 'system']

/** Saved preferences can be old, hand-edited or from another build: drop values the app can't use. */
function loadPreferences(): Preferences {
  const saved = readJson<Partial<Preferences>>(KEY, {})
  const prefs: Preferences = { ...DEFAULT_PREFERENCES, ...(saved && typeof saved === 'object' ? saved : {}) }
  if (!isLanguage(prefs.language)) prefs.language = DEFAULT_PREFERENCES.language
  if (!THEMES.includes(prefs.theme)) prefs.theme = DEFAULT_PREFERENCES.theme
  return prefs
}

function systemPrefersDark(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches
}

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<Preferences>(loadPreferences)
  const [systemDark, setSystemDark] = useState(systemPrefersDark)

  useEffect(() => {
    const media = window.matchMedia?.('(prefers-color-scheme: dark)')
    if (!media) return
    const onChange = (event: MediaQueryListEvent) => setSystemDark(event.matches)
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])

  const resolvedTheme = prefs.theme === 'system' ? (systemDark ? 'dark' : 'light') : prefs.theme

  useEffect(() => {
    document.documentElement.dataset.theme = resolvedTheme
    document.documentElement.lang = prefs.language === 'ceb' ? 'ceb' : 'en'
  }, [resolvedTheme, prefs.language])

  const value = useMemo(
    () => ({
      ...prefs,
      resolvedTheme,
      update(patch: Partial<Preferences>) {
        setPrefs((current) => {
          const next = { ...current, ...patch }
          writeJson(KEY, next)
          return next
        })
      },
    }),
    [prefs, resolvedTheme],
  )

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>
}
