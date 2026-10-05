describe('Register and login flow', () => {
  it('a new user can register and then log in', () => {
    const email = `e2e_${Date.now()}@test.com`;   // unique each run so register never collides
    const password = 'password123';

    // register
    cy.visit('/register');
    cy.get('#email').type(email);
    cy.get('#password').type(password);
    cy.get('#confirmPassword').type(password);
    cy.get('button[type="submit"]').click();

    // register redirects to the login page
    cy.url().should('include', '/login');

    // log in with the new account
    cy.get('#email').type(email);
    cy.get('#password').type(password);
    cy.get('button[type="submit"]').click();

    // lands on dashboard
    cy.url().should('include', '/dashboard');
    cy.contains('My Groups');
  });
});