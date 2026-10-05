const request = require('supertest');
const { app } = require('../index');
const { startTestDb, stopTestDb, clearDb } = require('./setupTestDb');
const { seedUser, seedGroup, seedChannel } = require('./seed');

beforeAll(startTestDb);
afterAll(stopTestDb);
beforeEach(clearDb);

describe('channels routes', () => {
  it('GET /api/channels?groupId filters channels by group', async () => {
    const admin = await seedUser({ email: 'ca@test.com' });
    const group = await seedGroup({ adminId: admin.id });
    await seedChannel({ name: 'general', groupId: group.id, memberIds: [admin.id] });

    const res = await request(app).get(`/api/channels?groupId=${group.id}`);
    expect(res.status).toBe(200);
    expect(res.body.length).toBe(1);
    expect(res.body[0].name).toBe('general');
  });

  it('POST /api/channels lets a group admin create a channel', async () => {
    const admin = await seedUser({ email: 'cca@test.com' });
    const group = await seedGroup({ adminId: admin.id });

    const res = await request(app)
      .post('/api/channels')
      .send({ name: 'random', groupId: group.id, createdBy: admin.id });

    expect(res.status).toBe(201);
    expect(res.body.name).toBe('random');
  });

  it('POST /api/channels rejects a non-admin member with 403', async () => {
    const admin = await seedUser({ email: 'cadmin@test.com' });
    const member = await seedUser({ email: 'cmem@test.com' });
    const group = await seedGroup({ adminId: admin.id, memberIds: [member.id] });

    const res = await request(app)
      .post('/api/channels')
      .send({ name: 'nope', groupId: group.id, createdBy: member.id });

    expect(res.status).toBe(403);
  });
});