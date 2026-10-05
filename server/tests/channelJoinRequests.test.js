const request = require('supertest');
const { app } = require('../index');
const { startTestDb, stopTestDb, clearDb } = require('./setupTestDb');
const { seedUser, seedGroup, seedChannel } = require('./seed');

beforeAll(startTestDb);
afterAll(stopTestDb);
beforeEach(clearDb);

describe('channel-join-requests routes', () => {
  it('a group member can request to join a channel (201 pending)', async () => {
    const admin = await seedUser({ email: 'cja@test.com' });
    const member = await seedUser({ email: 'cjm@test.com' });
    const group = await seedGroup({ adminId: admin.id, memberIds: [member.id] });
    const channel = await seedChannel({ groupId: group.id, memberIds: [admin.id] });

    const res = await request(app)
      .post('/api/channel-join-requests')
      .send({ channelId: channel.id, requestedBy: member.id });

    expect(res.status).toBe(201);
    expect(res.body.status).toBe('pending');
  });

  it('a non-group-member is blocked by the two-tier gate (403)', async () => {
    const admin = await seedUser({ email: 'cjga@test.com' });
    const outsider = await seedUser({ email: 'cjgo@test.com' });
    const group = await seedGroup({ adminId: admin.id });
    const channel = await seedChannel({ groupId: group.id, memberIds: [admin.id] });

    const res = await request(app)
      .post('/api/channel-join-requests')
      .send({ channelId: channel.id, requestedBy: outsider.id });

    expect(res.status).toBe(403);
  });

  it('group-admin approve adds the user to the channel members', async () => {
    const admin = await seedUser({ email: 'cjapa@test.com' });
    const member = await seedUser({ email: 'cjapm@test.com' });
    const group = await seedGroup({ adminId: admin.id, memberIds: [member.id] });
    const channel = await seedChannel({ groupId: group.id, memberIds: [admin.id] });

    const created = await request(app)
      .post('/api/channel-join-requests')
      .send({ channelId: channel.id, requestedBy: member.id });

    const res = await request(app)
      .patch(`/api/channel-join-requests/${created.body.id}/approve`)
      .send({ actor: admin.id });

    expect(res.status).toBe(200);

    const channels = await request(app).get(`/api/channels?groupId=${group.id}`);
    const ch = channels.body.find(c => c.id === channel.id);
    expect(ch.members).toContain(member.id);
  });
});