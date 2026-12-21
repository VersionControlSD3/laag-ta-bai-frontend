import { expect, test } from '@playwright/test'
import { mockBackendApi, seedSession } from './helpers/mockApi'

test.describe('PWA Navigation, Theming & Accessibility (TC-19)', () => {
  test('[TC-19] verifies 5-tab BottomNav semantics, >=48px targets, zero overflow, dark theme consistency, and 404 route', async ({
    page,
  }) => {
    await seedSession(page, { onboarded: true, signedIn: true, theme: 'dark' })
    await mockBackendApi(page)

    await page.goto('/')

    const nav = page.getByRole('navigation', { name: 'Main' })
    await expect(nav).toBeVisible()

    // Check all 5 tabs have >= 48x48px touch targets and only 1 active aria-current="page" at a time.
    const tabs = [
      { name: 'Explore', url: /\/$/ },
      { name: 'Archives', url: /\/archives$/ },
      { name: 'Scan', url: /\/scan$/ },
      { name: 'Mastery', url: /\/mastery$/ },
      { name: 'Profile', url: /\/profile$/ },
    ]

    for (const tab of tabs) {
      const link = nav.getByRole('link', { name: tab.name })
      const box = await link.boundingBox()
      expect(box?.width ?? 0).toBeGreaterThanOrEqual(48)
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(48)

      await link.click()
      await expect(page).toHaveURL(tab.url)
      await expect(nav.locator('[aria-current="page"]')).toHaveCount(1)
      await expect(link).toHaveAttribute('aria-current', 'page')
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')

      const hasHorizontalOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      )
      expect(hasHorizontalOverflow).toBe(false)
    }

    // Unknown route renders friendly 404 with working return link to Explore.
    await page.goto('/does-not-exist-qa-route')
    await expect(page.getByText('404')).toBeVisible()
    await page.getByRole('link', { name: /Back to Explore/i }).click()
    await expect(page).toHaveURL(/\/$/)
  })
})
