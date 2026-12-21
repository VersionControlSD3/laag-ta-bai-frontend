import { expect, test } from '@playwright/test'
import { mockBackendApi, seedSession } from './helpers/mockApi'

test.describe('Explore, Landmark Detail & Archives (TC-12, TC-13, TC-16)', () => {
  test('[TC-12] discovers landmarks on Explore with search and Free entry quick filter', async ({ page }) => {
    await seedSession(page, { onboarded: true, signedIn: true })
    await mockBackendApi(page)

    await page.goto('/')

    const today = page.getByRole('region', { name: 'Today' })
    await expect(today.getByRole('link', { name: /Magellan's Cross/ })).toBeVisible()
    const popular = page.getByRole('region', { name: 'Popular Landmarks' })
    await expect(popular.getByRole('link', { name: /Fort San Pedro/ })).toBeVisible()

    // Quick filter: Free entry excludes paid landmarks (Fort San Pedro = PHP 30).
    await page.getByRole('button', { name: 'Free entry' }).click()
    const results = page.getByRole('region', { name: 'Search results' })
    await expect(results.getByRole('link', { name: /Cebu Taoist Temple/ })).toBeVisible()
    await expect(results.getByRole('link', { name: /Fort San Pedro/ })).toHaveCount(0)

    // Clear quick filter and use search box.
    await page.getByRole('button', { name: 'Free entry' }).click()
    await page.getByRole('searchbox', { name: 'Search landmarks' }).fill('Fort')
    await expect(page.getByRole('region', { name: 'Search results' }).getByRole('link', { name: /Fort San Pedro/ })).toBeVisible()
  })

  test('[TC-13] renders landmark story, supports check-in, bookmarking, and guards invalid landmark 404', async ({
    page,
  }) => {
    await seedSession(page, { onboarded: true, signedIn: true })
    await mockBackendApi(page)

    await page.goto('/landmarks/fort-san-pedro')
    await expect(page.getByRole('heading', { name: 'Fort San Pedro' })).toBeVisible()
    await expect(page.getByText('The smallest and oldest triangular bastion fort in the Philippines.')).toBeVisible()
    await expect(page.getByText('₱30 entry')).toBeVisible()

    // Manual Check-In (POST /v1/me/visits)
    await page.getByRole('button', { name: "I'm here, check me in" }).click()
    await expect(page.getByRole('button', { name: 'Checked in' })).toBeDisabled()

    // Bookmark toggle
    await page.getByRole('button', { name: 'Save for offline reading' }).click()
    await expect(page.getByRole('button', { name: 'Remove bookmark' })).toHaveAttribute('aria-pressed', 'true')

    // Invalid landmark ID shows 404 guard
    await page.goto('/landmarks/nonexistent-landmark-qa-999')
    await expect(page.getByText("We couldn't find this landmark")).toBeVisible()
    await expect(page.getByRole('link', { name: 'Explore landmarks' })).toHaveAttribute('href', '/')
  })

  test('[TC-16] persists saved bookmarks across reload, supports Undo, displays Visit History, and works offline', async ({
    page,
    context,
  }) => {
    await seedSession(page, { onboarded: true, signedIn: true })
    await mockBackendApi(page)

    // Bookmark Fort San Pedro first
    await page.goto('/landmarks/fort-san-pedro')
    await page.getByRole('button', { name: 'Save for offline reading' }).click()

    await page.goto('/archives')
    const favorites = page.getByRole('region', { name: /Bookmarked Landmarks/i })
    await expect(favorites.getByRole('link', { name: 'Fort San Pedro' })).toBeVisible()

    // Visit History from GET /v1/me
    const history = page.getByRole('region', { name: /Visit History/i })
    await expect(history.getByRole('link', { name: /Fort San Pedro/ })).toBeVisible()

    // Reload to verify bookmark persistence in localStorage
    await page.reload()
    await expect(
      page.getByRole('region', { name: /Bookmarked Landmarks/i }).getByRole('link', { name: 'Fort San Pedro' }),
    ).toBeVisible()

    // Remove bookmark and restore with Undo
    await page.getByRole('button', { name: 'Remove Fort San Pedro from bookmarks' }).click()
    await page.getByRole('button', { name: 'Undo' }).click()
    await expect(
      page.getByRole('region', { name: /Bookmarked Landmarks/i }).getByRole('link', { name: 'Fort San Pedro' }),
    ).toBeVisible()

    // Offline banner keeps saved bookmarks accessible
    await context.setOffline(true)
    await expect(page.getByText(/offline/i).first()).toBeVisible()
    await expect(
      page.getByRole('region', { name: /Bookmarked Landmarks/i }).getByRole('link', { name: 'Fort San Pedro' }),
    ).toBeVisible()
    await context.setOffline(false)
  })
})
