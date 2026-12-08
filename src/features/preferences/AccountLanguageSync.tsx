import { useEffect, useRef } from 'react'
import { useMe } from '@/api/hooks'
import { useAuth } from '@/features/auth/AuthContext'
import { isLanguage } from '@/i18n/types'
import { usePreferences } from './PreferencesContext'

/**
 * Signed-in users keep their language on the account (`PATCH /v1/me`), so a new browser or device
 * opens in the language they chose. Applies the profile's language when it loads or changes on the
 * server; guests keep the browser preference. Renders nothing.
 */
export function AccountLanguageSync() {
  const { user } = useAuth()
  const { data } = useMe()
  const { update } = usePreferences()
  const accountLanguage = data?.profile?.language
  const applied = useRef<string | null>(null)

  useEffect(() => {
    if (!user || !isLanguage(accountLanguage)) return
    // Once per account and server value, so a later local choice isn't overwritten by a refetch.
    const key = `${user.id}:${accountLanguage}`
    if (applied.current === key) return
    applied.current = key
    update({ language: accountLanguage })
  }, [user, accountLanguage, update])

  return null
}
