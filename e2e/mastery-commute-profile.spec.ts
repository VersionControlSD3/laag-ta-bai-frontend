import { expect, test } from '@playwright/test'
import type { ProfileUpdate } from '../src/api/types'
import { mockBackendApi, seedSession } from './helpers/mockApi'

test.describe('Mastery, Profile & Local Commute (TC-17, TC-18, TC-20)', () => {
  test('[TC-17] displays traveler mastery rank, active quests, and full quests/badges screens', async ({ page }) => {
    await seedSession(page, { onboarded: true, signedIn: true })
    await mockBackendApi(page)

    await page.goto('/mastery')

    await expect(page.getByRole('heading', { level: 1, name: 'Cebuano Explorer' })).toBeVisible()
    await expect(page.getByText('1,240 / 1,500')).toBeVisible()

    const questRail = page.getByRole('list', { name: 'Active quests, nearest to completion first' })
    await expect(questRail.getByRole('heading', { level: 3 }).first()).toHaveText('Old Cebu Trail')

    await page.getByRole('link', { name: 'See all quests' }).click()
    await expect(page).toHaveURL(/\/mastery\/quests$/)

    await page.goto('/mastery')
    await page.getByRole('link', { name: 'See all badges' }).click()
    await expect(page).toHaveURL(/\/mastery\/badges$/)
  })

  test('[TC-18] edits profile details, persists Dark theme & Cebuano language, and confirms logout modal', async ({
    page,
  }) => {
    const patches: ProfileUpdate[] = []
    await seedSession(page, { onboarded: true, signedIn: true })
    await mockBackendApi(page, {
      onPatchMe: (patch) => patches.push(patch),
    })

    await page.goto('/profile')
    await expect(page.getByRole('heading', { name: 'Dev Traveler' })).toBeVisible()

    // Edit display name and submit PATCH /v1/me.
    await page.getByRole('button', { name: 'Edit profile details' }).click()
    const editor = page.getByRole('region', { name: 'Edit profile details' })
    await editor.getByRole('textbox', { name: 'Display name' }).fill('Maria Sugbo')
    await editor.getByRole('button', { name: 'Save changes' }).click()

    await expect(page.getByRole('heading', { name: 'Maria Sugbo' })).toBeVisible()
    expect(patches.some((p) => p.displayName === 'Maria Sugbo')).toBe(true)

    // Switch Appearance -> Dark
    await page.getByRole('button', { name: /Appearance, current selection:/i }).click()
    await page.getByRole('dialog', { name: /Choose appearance/i }).getByRole('radio', { name: 'Dark' }).click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')

    // Logout confirmation modal (Cancel keeps session active)
    await page.getByRole('button', { name: /^Log out$/i }).click()
    const logoutDialog = page.getByRole('dialog', { name: /Log out\?/i })
    await expect(logoutDialog).toBeVisible()
    await logoutDialog.getByRole('button', { name: 'Cancel' }).click()
    await expect(logoutDialog).toHaveCount(0)

    // Switch Language -> Cebuano and verify reload persistence
    await page.getByRole('button', { name: /Language, current selection: English/i }).click()
    await page.getByRole('dialog', { name: /Choose language/i }).getByRole('radio', { name: /Cebuano/i }).click()
    await expect(page.locator('html')).toHaveAttribute('lang', 'ceb')

    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await expect(page.locator('html')).toHaveAttribute('lang', 'ceb')
  })

  test('[TC-20] computes local jeepney commute directions between two Cebu landmarks', async ({ page }) => {
    await seedSession(page, { onboarded: true, signedIn: true })
    await mockBackendApi(page)

    await page.goto('/commute')

    await expect(page.getByRole('heading', { level: 1, name: 'Local Commute' })).toBeVisible()
    await page.getByRole('combobox', { name: 'From' }).selectOption({ label: 'Cebu Taoist Temple' })
    await page.getByRole('combobox', { name: 'To' }).selectOption({ label: "Magellan's Cross" })
    await page.getByRole('button', { name: 'Find Route' }).click()

    const suggested = page.getByRole('region', { name: 'Suggested Route' })
    await expect(suggested.getByText('41 min')).toBeVisible()
    await expect(suggested.getByText('PHP 13.00')).toBeVisible()
    await expect(suggested.getByRole('heading', { level: 3, name: 'Ride the jeepney 04L' })).toBeVisible()
    await expect(suggested.getByText('Directions by Google')).toBeVisible()
  })
})
