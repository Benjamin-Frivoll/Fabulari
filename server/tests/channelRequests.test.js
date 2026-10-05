const request = require('supertest');
const { app } = require('../index');
const { startTestDb, stopTestDb, clearDb } = require('./setupTestDb');
const { seedUser, seedGroup } = require('./seed');

beforeAll(startTestDb);
afterAll(stopTestDb);
beforeEach(clearDb);

describe('channel-requests routes (propose a new channel)', () => {
  it('POST /api/channel-requests by a group member creates a pending request', async () => {
    const admin = await seedUser({ email: 'cra@test.com' });
    const member = await seedUser({ email: 'crm@test.com' });
    const group = await seedGroup({ adminId: admin.id, memberIds: [member.id] });

    const res = await request(app)
      .post('/api/channel-requests')
      .send({ channelName: 'random', groupId: group.id, requestedBy: member.id });

    expect(res.status).toBe(201);
    expect(res.body.status).toBe('pending');
  });

  it('group-admin approve creates the channel', async () => {
    const admin = await seedUser({ email: 'craa@test.com' });
    const member = await seedUser({ email: 'cram@test.com' });
    const group = await seedGroup({ adminId: admin.id, memberIds: [member.id] });

    const created = await request(app)
      .post('/api/channel-requests')
      .send({ channelName: 'general', groupId: group.id, requestedBy: member.id });

    const res = await request(app)
      .patch(`/api/channel-requests/${created.body.id}/approve`)
      .send({ actor: admin.id });

    expect(res.status).toBe(200);
    expect(res.body.channel.name).toBe('general');
  });

  it('a non-admin cannot approve a channel request (403)', async () => {
    const admin = await seedUser({ email: 'crna@test.com' });
    const member = await seedUser({ email: 'crnm@test.com' });
    const group = await seedGroup({ adminId: admin.id, memberIds: [member.id] });

    const created = await request(app)
      .post('/api/channel-requests')
      .send({ channelName: 'nope', groupId: group.id, requestedBy: member.id });

    const res = await request(app)
      .patch(`/api/channel-requests/${created.body.id}/approve`)
      .send({ actor: member.id });

    expect(res.status).toBe(403);
  });
});