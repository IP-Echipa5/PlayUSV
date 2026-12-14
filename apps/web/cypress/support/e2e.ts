import './commands';

// ora fixa: miercuri 2 dec 2026, 12:00 la bucuresti (10:00 utc, ora de iarna).
// demo-ul isi face datele relativ la azi, asa ca testele nu depind de cand rulezi.
export const NOW = new Date('2026-12-02T10:00:00Z');

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Cypress {
    interface Chainable {
      /** deschide demo-ul la ora fixa si intra cu rolul ales */
      loginDemo(role: 'Student' | 'Profesor' | 'Administrator'): Chainable<void>;
      /** deschide o baza din lista */
      openFacility(name: string): Chainable<void>;
    }
  }
}

Cypress.Commands.add('loginDemo', (role) => {
  // doar Date, timerele raman reale ca sa mearga react
  cy.clock(NOW, ['Date']);
  cy.visit('/?demo');
  cy.contains('Intră în demo ca').should('be.visible');
  cy.contains('.row-title', role).click();
  cy.contains('h1', 'Baze sportive').should('be.visible');
});

Cypress.Commands.add('openFacility', (name) => {
  cy.contains('.row-title', name).click();
  cy.get('.nav-bar').should('contain', name);
});
