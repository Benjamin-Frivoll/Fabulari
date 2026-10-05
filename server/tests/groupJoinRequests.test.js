const request = require('supertest');
const { app } = require('../index');
const { startTestDb, stopTestDb, clearDb } = require('./setupTestDb');
const { seedUser, seedGroup } = require('./seed');

beforeAll(startTestDb);
afterAll(stopTestDb);
beforeEach(clearDb);

describe('group-join-requests routes', () => {
  it('a non-member can request to join (201 pending)', async () => {
    const admin = await seedUser({ email: 'gja@test.com' });
    const outsider = await seedUser({ email: 'gjo@test.com' });
    const group = await seedGroup({ adminId: admin.id });

    const res = await request(app)
      .post('/api/group-join-requests')
      .send({ groupId: group.id, requestedBy: outsider.id });

    expect(res.status).toBe(201);
    expect(res.body.status).toBe('pending');
  });

  it('an existing member cannot request to join (409)', async () => {
    const admin = await seedUser({ email: 'gjma@test.com' });
    const member = await seedUser({ email: 'gjmm@test.com' });
    const group = await seedGroup({ adminId: admin.id, memberIds: [member.id] });

    const res = await request(app)
      .post('/api/group-join-requests')
      .send({ groupId: group.id, requestedBy: member.id });

    expect(res.status).toBe(409);
  });

  it('group-admin approve adds the user to the group members', async () => {
    const admin = await seedUser({ email: 'gjapa@test.com' });
    const outsider = await seedUser({ email: 'gjapo@test.com' });
    const group = await seedGroup({ adminId: admin.id });

    const created = await request(app)
      .post('/api/group-join-requests')
      .send({ groupId: group.id, requestedBy: outsider.id });

    const res = await request(app)
      .patch(`/api/group-join-requests/${created.body.id}/approve`)
      .send({ actor: admin.id });

    expect(res.status).toBe(200);

    const check = await request(app).get(`/api/groups/${group.id}`);
    expect(check.body.members).toContain(outsider.id);
  });
});