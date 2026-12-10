import { expect, test } from '@playwright/test'
import { createTestPng, MOCK_LANDMARKS, mockBackendApi, seedSession } from './helpers/mockApi'

test.describe('Scan-to-Story & Ask bAI Chat (TC-14, TC-15)', () => {
  test('[TC-14] validates photo resolution, navigates to matched landmark on valid upload, and renders unrecognized fallback', async ({
    page,
  }) => {
    let scanCalls = 0
    await seedSession(page, { onboarded: true, signedIn: true })
    await mockBackendApi(page, {
      onScan: () => {
        scanCalls += 1
      },
    })

    await page.goto('/scan')

    // 1. Low-resolution upload (< 480px) rejected client-side without calling /v1/scan.
    await page.getByTestId('gallery-input').setInputFiles({
      name: 'too-small.png',
      mimeType: 'image/png',
      buffer: createTestPng(320, 240),
    })
    await expect(page.getByRole('alert')).toBeVisible()
    expect(scanCalls).toBe(0)

    // 2. Valid 1280x720 photo navigates to matched landmark with confidence badge.
    await page.getByTestId('gallery-input').setInputFiles({
      name: 'magellans-cross.png',
      mimeType: 'image/png',
      buffer: createTestPng(1280, 720),
    })

    await expect(page).toHaveURL(/\/landmarks\/magellans-cross$/)
    await expect(page.getByRole('heading', { name: "Magellan's Cross" })).toBeVisible()
    await expect(page.getByText('Landmark matched · 96%')).toBeVisible()
    expect(scanCalls).toBe(1)
  })

  test('[TC-14] shows fallback landmark suggestions when a scan is unrecognized', async ({ page }) => {
    await seedSession(page, { onboarded: true, signedIn: true })
    await mockBackendApi(page, {
      scanResult: {
        status: 'unrecognized',
        confidence: 0.22,
        landmark: null,
        candidateSource: 'visual_related',
        geofenceVerified: false,
        inCebu: null,
        detectedHint: 'Scenic mountain overlook',
        candidates: MOCK_LANDMARKS,
        progress: null,
      },
    })

    await page.goto('/scan')
    await page.getByTestId('gallery-input').setInputFiles({
      name: 'overlook.png',
      mimeType: 'image/png',
      buffer: createTestPng(1280, 720),
    })

    await expect(page.getByText(/Scenic mountain overlook/)).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Related Cebu landmarks' })).toBeVisible()
    await expect(page.getByRole('link', { name: /Read story/ }).first()).toBeVisible()
  })

  test('[TC-15] opens Ask bAI from a landmark, sends a quick prompt, saves feedback, and persists chat across reload', async ({
    page,
  }) => {
    await seedSession(page, { onboarded: true, signedIn: true })
    await mockBackendApi(page)

    await page.goto('/landmarks/magellans-cross')
    await page.getByRole('link', { name: /Ask bAI/ }).click()

    await expect(page).toHaveURL(/\/landmarks\/magellans-cross\/chat$/)
    await expect(page.getByRole('heading', { level: 1, name: "Ask bAI about Magellan's Cross" })).toBeVisible()

    await page.getByRole('button', { name: 'Where is this place?' }).click()
    await expect(page.getByText('Plaza Sugbo')).toBeVisible()

    const helpfulBtn = page.getByRole('button', { name: 'Helpful' })
    await helpfulBtn.click()
    await expect(helpfulBtn).toHaveAttribute('aria-pressed', 'true')

    await page.reload()
    await expect(page.getByText('Plaza Sugbo')).toBeVisible()
  })
})
