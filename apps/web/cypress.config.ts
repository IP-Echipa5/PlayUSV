import { defineConfig } from 'cypress';

// testele e2e ruleaza pe modul demo (fara backend), vezi README
export default defineConfig({
  e2e: {
    baseUrl: process.env.CYPRESS_BASE_URL ?? 'http://localhost:5173',
    supportFile: 'cypress/support/e2e.ts',
    viewportWidth: 393,
    viewportHeight: 852,
    video: false,
  },
});
