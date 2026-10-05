const request = require('supertest');
const { app } = require('../index');
const { startTestDb, stopTestDb, clearDb } = require('./setupTestDb');
const { seedUser, seedGroup, seedChannel } = require('./seed');

beforeAll(startTestDb);
afterAll(stopTestDb);
beforeEach(clearDb);

describe('messages routes', () => {
  it('GET /api/messages returns an empty list for a channel member with no messages', async () => {
    const admin = await seedUser({ email: 'ma@test.com' });
    const group = await seedGroup({ adminId: admin.id });
    const channel = await seedChannel({ groupId: group.id, memberIds: [admin.id] });

    const res = await request(app).get(`/api/messages?channelId=${channel.id}&actor=${admin.id}`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it('GET /api/messages rejects a non-member non-admin with 403', async () => {
    const admin = await seedUser({ email: 'madmin@test.com' });
    const outsider = await seedUser({ email: 'out@test.com' });
    const group = await seedGroup({ adminId: admin.id });
    const channel = await seedChannel({ groupId: group.id, memberIds: [admin.id] });

    const res = await request(app).get(`/api/messages?channelId=${channel.id}&actor=${outsider.id}`);
    expect(res.status).toBe(403);
  });

  it('GET /api/messages requires channelId and actor (400)', async () => {
    const res = await request(app).get('/api/messages');
    expect(res.status).toBe(400);
  });
});