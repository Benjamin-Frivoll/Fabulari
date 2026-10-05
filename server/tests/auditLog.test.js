const request = require('supertest');
const { app } = require('../index');
const { startTestDb, stopTestDb, clearDb } = require('./setupTestDb');
const { seedUser } = require('./seed');

beforeAll(startTestDb);
afterAll(stopTestDb);
beforeEach(clearDb);

describe('audit-log routes', () => {
  it('a regular user is denied (403)', async () => {
    const user = await seedUser({ email: 'ala@test.com', isSuperAdmin: false });
    const res = await request(app).get(`/api/audit-log?actor=${user.id}`);
    expect(res.status).toBe(403);
  });

  it('a super-admin gets the audit log (200, array)', async () => {
    const superAdmin = await seedUser({ email: 'alsuper@test.com', isSuperAdmin: true });
    const res = await request(app).get(`/api/audit-log?actor=${superAdmin.id}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });
});