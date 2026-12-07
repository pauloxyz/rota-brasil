import { defineConfig } from '@playwright/test';
import base from './playwright.config';

/** Campanha longa pela interface (etapa 11). Fora da suíte normal: `npx playwright test -c playwright.campanha.config.ts`. */
export default defineConfig({
  ...base,
  testDir: 'e2e-campanha',
  timeout: 60 * 60_000,
});
