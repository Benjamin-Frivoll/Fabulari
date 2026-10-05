const request = require('supertest');
const { app } = require('../index');
const { startTestDb, stopTestDb, clearDb } = require('./setupTestDb');
const { seedUser } = require('./seed');

beforeAll(startTestDb);
afterAll(stopTestDb);
beforeEach(clearDb);

describe('group-requests routes (create a new group)', () => {
  it('POST /api/group-requests creates a pending request', async () => {
    const user = await seedUser({ email: 'gr@test.com' });
    const res = await request(app)
      .post('/api/group-requests')
      .send({ groupName: 'Hiking', requestedBy: user.id });

    expect(res.status).toBe(201);
    expect(res.body.status).toBe('pending');
    expect(res.body.groupName).toBe('Hiking');
  });

  it('super-admin approve creates the group and makes the requester a member', async () => {
    const user = await seedUser({ email: 'grq@test.com' });
    const superAdmin = await seedUser({ email: 'grsuper@test.com', isSuperAdmin: true });

    const created = await request(app)
      .post('/api/group-requests')
      .send({ groupName: 'Climbing', requestedBy: user.id });

    const res = await request(app)
      .patch(`/api/group-requests/${created.body.id}/approve`)
      .send({ actor: superAdmin.id });

    expect(res.status).toBe(200);
    expect(res.body.group.name).toBe('Climbing');
    expect(res.body.group.members).toContain(user.id);
  });

  it('a non-super-admin cannot approve (403)', async () => {
    const user = await seedUser({ email: 'grn@test.com' });
    const created = await request(app)
      .post('/api/group-requests')
      .send({ groupName: 'Nope', requestedBy: user.id });

    const res = await request(app)
      .patch(`/api/group-requests/${created.body.id}/approve`)
      .send({ actor: user.id });

    expect(res.status).toBe(403);
  });
});