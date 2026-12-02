// fluxul principal din aplicatie: login demo -> baza -> interval -> confirmare -> rezervarile mele

const slot = (time: string) =>
  cy.contains('.row-title', new RegExp(`^${time} –`)).closest('button');
const tomorrow = () => cy.get('.day-strip .day').eq(1).click();

describe('lista de baze', () => {
  it('arata cele 4 baze si cautarea filtreaza lista', () => {
    cy.loginDemo('Student');
    cy.get('.list .row-title').should('have.length', 4);

    cy.get('input[type=search]').type('fot');
    cy.get('.list .row-title').should('have.length', 1).and('have.text', 'Teren de fotbal');

    cy.get('input[type=search]').clear().type('patinoar');
    cy.contains('Nicio bază nu se potrivește').should('be.visible');
  });
});

describe('rezervare ca profesor', () => {
  it('rezerva o ora maine la fotbal si o vede in Rezervari', () => {
    cy.loginDemo('Profesor');
    cy.openFacility('Teren de fotbal');
    tomorrow();

    // doua intervale consecutive = o ora
    slot('08:00').click();
    slot('08:30').click();
    cy.get('.bottom-bar').should('contain', '08:00 – 09:00');
    cy.contains('.bottom-bar button', 'Continuă').click();

    cy.get('[aria-label=Confirmare]').within(() => {
      cy.contains('.row', 'Interval').should('contain', '08:00 – 09:00');
      cy.contains('button', 'Rezervă').click();
    });

    // dupa rezervare aplicatia sare singura pe tab-ul Rezervari
    cy.contains('h1', 'Rezervări').should('be.visible');
    cy.contains('.row', 'Teren de fotbal')
      .should('contain', '08:00 – 09:00')
      .and('contain', 'Nouă');
  });
});

describe('reguli pentru studenti', () => {
  beforeEach(() => cy.loginDemo('Student'));

  it('inainte de 18:00 intervalele sunt blocate, iar maine la 18:00 are deja loc rezervat', () => {
    cy.openFacility('Bazin de înot');
    cy.contains('.row', 'Doar de la 18:00').should('be.disabled');
    slot('18:00').should('not.be.disabled');

    // in datele demo Ana e printre cei 10 de maine 18:00, deci nu mai poate rezerva acolo
    tomorrow();
    slot('18:00').should('be.disabled').and('contain', 'Rezervat de tine');
  });

  it('nu lasa rezervarea peste limita zilnica (60 min la bazin)', () => {
    cy.openFacility('Bazin de înot');
    slot('18:00').click();
    slot('18:30').click();
    slot('19:00').click();
    cy.get('.bottom-bar').should('contain', '18:00 – 19:30');
    cy.contains('.bottom-bar button', 'Continuă').click();

    cy.get('[aria-label=Confirmare]').within(() => {
      cy.contains('Depășești limita zilnică').should('exist');
      cy.contains('button', 'Rezervă').should('be.disabled');
    });
  });

  it('anularea unei rezervari o muta la Anulate', () => {
    cy.contains('.tab-bar button', 'Rezervări').click();
    cy.contains('.section-header', 'Săptămâna aceasta')
      .next('.list')
      .find('.swipe')
      .first()
      .as('prima');
    // un tap pe rand il deschide si apare butonul rosu de anulare
    cy.get('@prima').find('.swipe-content').trigger('pointerdown').trigger('pointerup');
    cy.get('@prima').find('.swipe-action').should('have.text', 'Anulează').click();
    cy.contains('Ai anulat rezervarea').should('be.visible');
    cy.contains('.section-header', 'Anulate').should('be.visible');
  });
});
