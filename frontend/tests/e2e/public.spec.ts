import { test, expect } from '@playwright/test';

test('public home and clinic discovery load', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle(/MediSlot/);
  await page.goto('/find-clinics');
  await expect(page.getByRole('heading', { name: 'Find Clinics' })).toBeVisible();
});

test('login rejects an invalid account safely', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email Address').fill('missing@example.invalid');
  await page.locator('#login-password').fill('InvalidPassword123!');
  await page.getByRole('button', { name: 'Sign In' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
});
