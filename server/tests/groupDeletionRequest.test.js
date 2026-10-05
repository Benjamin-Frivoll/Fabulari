const request = require('supertest');
const { app } = require('../index');
const { startTestDb, stopTestDb, clearDb } = require('./setupTestDb');
const { seedUser, seedGroup, seedChannel } = require('./seed');

beforeAll(startTestDb);
afterAll(stopTestDb);
beforeEach(clearDb);

describe('group-deletion-requests routes', () => {
  it('a group admin can request deletion (201 pending)', async () => {
    const admin = await seedUser({ email: 'gda@test.com' });
    const group = await seedGroup({ adminId: admin.id });

    const res = await request(app)
      .post('/api/group-deletion-requests')
      .send({ groupId: group.id, requestedBy: admin.id });

    expect(res.status).toBe(201);
    expect(res.body.status).toBe('pending');
  });

  it('super-admin approve deletes the group and its channels (cascade)', async () => {
    const admin = await seedUser({ email: 'gdadmin@test.com' });
    const superAdmin = await seedUser({ email: 'gdsuper@test.com', isSuperAdmin: true });
    const group = await seedGroup({ adminId: admin.id });
    await seedChannel({ groupId: group.id, memberIds: [admin.id] });

    const created = await request(app)
      .post('/api/group-deletion-requests')
      .send({ groupId: group.id, requestedBy: admin.id });

    const res = await request(app)
      .patch(`/api/group-deletion-requests/${created.body.id}/approve`)
      .send({ actor: superAdmin.id });

    expect(res.status).toBe(200);

    const check = await request(app).get(`/api/groups/${group.id}`);
    expect(check.status).toBe(404);

    const channels = await request(app).get(`/api/channels?groupId=${group.id}`);
    expect(channels.body).toEqual([]);
  });
});