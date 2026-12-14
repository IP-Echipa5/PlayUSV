import { defineConfig } from 'cypress';

// rezervare.cy.ts ruleaza pe modul demo, booking_flow.cy.ts pe api-ul real; vezi README
export default defineConfig({
  e2e: {
    baseUrl: process.env.CYPRESS_BASE_URL ?? 'http://localhost:5173',
    supportFile: 'cypress/support/e2e.ts',
    viewportWidth: 393,
    viewportHeight: 852,
    video: false,
    expose: {
      apiUrl: 'http://localhost:3000/api',
      // dev-login creates an account that does not exist yet; the admin must be in ADMIN_EMAILS.
      adminEmail: 'admin@usm.ro',
      studentEmail: 'student.test@student.usv.ro',
    },
  },
});
