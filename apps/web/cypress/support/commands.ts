/**
 * Custom Cypress commands for Campus Sports Booking.
 *
 * apiLogin: logs in through the dev-only API route; used ONLY for test setup and cleanup.
 * uiDevLogin: logs in through the login screen, the way a user would; used in the tested steps.
 */

// Ambient declaration merging is how Cypress types custom commands.
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Cypress {
    interface Chainable {
      apiLogin(email: string): Chainable<string>;
      uiDevLogin(email: string): Chainable<void>;
    }
  }
}

Cypress.Commands.add('apiLogin', (email: string) => {
  // The API answers { token, user }.
  return cy
    .request('POST', `${Cypress.expose('apiUrl')}/auth/dev-login`, { email })
    .its('body.token');
});

Cypress.Commands.add('uiDevLogin', (email: string) => {
  // The app has no /login route: it shows the login screen at / when nobody is signed in.
  cy.visit('/');
  // Without VITE_GOOGLE_CLIENT_ID, this button opens the dev login form.
  cy.contains('button', 'Loghează-te cu Google').click();
  cy.get('[data-cy="dev-login-email"]').type(email);
  cy.get('[data-cy="dev-login-submit"]').click();
});

export {};
