/**
 * E2E-01: a student books a slot and then cancels it, against the real API and database.
 * Test case in Testiny: E2E-01. Jira: CSB-XX.
 */
import { addDays, today } from '../../src/lib/time';

const API_URL: string = Cypress.expose('apiUrl');
// Unique per run, so bookings left by earlier runs never match.
const FACILITY_NAME = `Bazin test E2E ${Date.now()}`;

describe('E2E-01 – rezervarea și anularea unui interval', () => {
  // Tomorrow in Bucharest, like the app, even when the CI machine runs in UTC.
  const tomorrow = addDays(today(), 1);
  let adminToken = '';
  let facilityId = '';

  // Setup through the API: a facility open every day, so the test never depends on the seed data.
  before(() => {
    cy.apiLogin(Cypress.expose('adminEmail')).then((token) => {
      adminToken = token;
      cy.request({
        method: 'POST',
        url: `${API_URL}/facilities`,
        headers: { Authorization: `Bearer ${token}` },
        body: {
          name: FACILITY_NAME,
          type: 'POOL',
          openTime: '08:00',
          closeTime: '22:00',
          capacityPerSlot: 10,
          studentDailyLimitMinutes: 60,
          unitNames: ['Bazin'],
        },
      })
        .its('body.id')
        .then((id: string) => {
          facilityId = id;
        });
    });
  });

  // Cleanup through the API, even when a test failed halfway.
  after(() => {
    if (!facilityId) return;
    // The API refuses to delete a facility with active bookings, so cancel any that are left.
    cy.apiLogin(Cypress.expose('studentEmail')).then((token) => {
      const headers = { Authorization: `Bearer ${token}` };
      cy.request({ url: `${API_URL}/bookings/me`, headers }).then(({ body }) => {
        for (const booking of body) {
          if (booking.facilityId === facilityId && booking.status === 'ACTIVE') {
            cy.request({
              method: 'POST',
              url: `${API_URL}/bookings/${booking.id}/cancel`,
              headers,
            });
          }
        }
      });
    });
    cy.request({
      method: 'DELETE',
      url: `${API_URL}/facilities/${facilityId}`,
      headers: { Authorization: `Bearer ${adminToken}` },
    });
  });

  it('studentul rezervă intervalul 18:00–18:30 și îl anulează', () => {
    // Watch the real requests, so the test waits for them instead of fixed delays.
    cy.intercept('POST', '**/api/bookings').as('createBooking');
    cy.intercept('POST', '**/api/bookings/*/cancel').as('cancelBooking');

    // 1. Log in as a student through the UI.
    cy.uiDevLogin(Cypress.expose('studentEmail'));
    cy.contains('h1', 'Baze sportive').should('be.visible');

    // 2. Open the test facility.
    cy.contains('[data-cy="facility-row"]', FACILITY_NAME).click();

    // 3. Pick tomorrow: slots before 18:00 are not available to students.
    cy.get(`[data-cy="day-${tomorrow}"]`).click();
    cy.get('[data-cy="slot-17:30"]').should('be.disabled');

    // 4. Select 18:00–18:30 and continue to the confirmation sheet.
    cy.get('[data-cy="slot-18:00"]').click();
    cy.get('[data-cy="continue"]').click();
    cy.get('[data-cy="booking-summary"]')
      .should('contain', FACILITY_NAME)
      .and('contain', '18:00 – 18:30');

    // 5. Book: the API must answer 201 Created.
    cy.get('[data-cy="confirm-booking"]').click();
    cy.wait('@createBooking').its('response.statusCode').should('eq', 201);

    // 6. The booking is listed as new.
    cy.get('[data-cy="tab-bookings"]').click();
    cy.contains('[data-cy="booking-row"]', FACILITY_NAME).should('contain', 'Nouă');

    // 7. Cancel it: a tap on the row slides it open and uncovers the cancel button.
    cy.contains('[data-cy="booking-row"]', FACILITY_NAME).contains(FACILITY_NAME).click();
    cy.contains('[data-cy="booking-row"]', FACILITY_NAME)
      .find('[data-cy="cancel-booking"]')
      .click();
    cy.wait('@cancelBooking').its('response.statusCode').should('eq', 200);
    cy.contains('[data-cy="booking-row"]', FACILITY_NAME).should('contain', 'Anulată');

    // 8. The slot is free again: 0 of 10 places taken.
    cy.visit('/');
    cy.contains('[data-cy="facility-row"]', FACILITY_NAME).click();
    cy.get(`[data-cy="day-${tomorrow}"]`).click();
    cy.get('[data-cy="slot-18:00"]').should('contain', '0/10 locuri');
  });

  it('studentul nu poate selecta un interval înainte de 18:00', () => {
    cy.uiDevLogin(Cypress.expose('studentEmail'));
    cy.contains('[data-cy="facility-row"]', FACILITY_NAME).click();
    cy.get(`[data-cy="day-${tomorrow}"]`).click();

    // force: Cypress normally refuses to click a disabled button.
    cy.get('[data-cy="slot-17:30"]')
      .should('be.disabled')
      .and('contain', 'Doar de la 18:00')
      .click({ force: true });
    cy.get('[data-cy="continue"]').should('be.disabled');
  });
});
