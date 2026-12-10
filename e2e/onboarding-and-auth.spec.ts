import { expect, test } from '@playwright/test'
import { mockBackendApi } from './helpers/mockApi'

test.describe('Onboarding & Authentication (TC-09, TC-10, TC-11)', () => {
  test('[TC-09] guides a first-time visitor from splash through onboarding slides, permissions, and sign-up', async ({
    page,
  }) => {
    await mockBackendApi(page)
    await page.goto('/')

    await expect(page).toHaveURL(/\/(splash|onboarding)$/)
    await expect(page.getByRole('heading', { name: 'Every corner has a story.' })).toBeVisible({ timeout: 5000 })

    await page.getByRole('button', { name: /Next/ }).click()
    await expect(page.getByRole('heading', { name: 'Point. Scan. Step into history.' })).toBeVisible()

    await page.getByRole('button', { name: /Next/ }).click()
    await expect(page.getByRole('heading', { name: 'Learn more with every laag.' })).toBeVisible()

    await page.getByRole('button', { name: /Start exploring/ }).click()
    await expect(page).toHaveURL(/\/permissions$/)
    await expect(page.getByRole('heading', { name: 'Ready to explore?' })).toBeVisible()

    await page.getByRole('button', { name: 'Maybe later' }).click()
    await expect(page).toHaveURL(/\/register$/)
    await expect(page.getByRole('heading', { name: 'Create Account' })).toBeVisible()
  })

  test('[TC-10] validates Sign-Up required fields, renders legal pages, and signs in via Login', async ({ page }) => {
    await mockBackendApi(page)

    // Sign-Up empty submission validation
    await page.goto('/register')
    await expect(page.getByRole('heading', { name: 'Create Account' })).toBeVisible()
    await page.getByRole('button', { name: 'Create account' }).click()
    await expect(page.getByText('Full name is required.')).toBeVisible()
    await expect(page.getByText('Email is required.')).toBeVisible()
    await expect(page.getByText('Date of birth is required.')).toBeVisible()
    await expect(page.getByText('Nationality is required.')).toBeVisible()
    await expect(page.getByText('You must accept the Terms and Privacy Policy.')).toBeVisible()

    // Legal routes (/terms and /privacy)
    await page.goto('/terms')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await page.goto('/privacy')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()

    // Skip onboarding -> Login -> Dev sign-in -> Explore
    await page.goto('/onboarding')
    await page.getByRole('button', { name: 'Skip onboarding' }).click()
    await expect(page).toHaveURL(/\/login$/)

    await page.getByRole('button', { name: 'Continue as dev traveler' }).click()
    await expect(page).toHaveURL(/\/$/)
    await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible()
    await expect(page.getByRole('region', { name: 'Today' })).toBeVisible()
  })

  test('[TC-11] validates Forgot Password email input, returns to Login, and guards invalid Reset Password links', async ({
    page,
  }) => {
    await mockBackendApi(page)
    await page.goto('/forgot-password')

    await expect(page.getByRole('heading', { name: 'Forgot Password?' })).toBeVisible()
    await page.getByRole('button', { name: 'Send Reset Link' }).click()
    await expect(page.getByLabel('Email')).toHaveAttribute('aria-invalid', 'true')

    await page.getByRole('link', { name: 'Back to log in' }).click()
    await expect(page).toHaveURL(/\/login$/)

    // Direct visit to /reset-password without a recovery session shows an invalid-link guard.
    await page.goto('/reset-password')
    await expect(page.getByText(/invalid or expired|not configured/i)).toBeVisible()
  })
})
