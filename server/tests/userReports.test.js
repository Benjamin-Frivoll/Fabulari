const request = require('supertest');
const { app } = require('../index');
const { startTestDb, stopTestDb, clearDb } = require('./setupTestDb');
const { seedUser, seedGroup } = require('./seed');

beforeAll(startTestDb);
afterAll(stopTestDb);
beforeEach(clearDb);

describe('user-reports routes', () => {
  it('a member can report another member (201 pending)', async () => {
    const admin = await seedUser({ email: 'ura-admin@test.com' });
    const reporter = await seedUser({ email: 'ura-reporter@test.com' });
    const target = await seedUser({ email: 'ura-target@test.com' });
    const group = await seedGroup({ adminId: admin.id, memberIds: [reporter.id, target.id] });

    const res = await request(app)
      .post('/api/user-reports')
      .send({ groupId: group.id, reportedBy: reporter.id, targetUser: target.id, action: 'kick' });

    expect(res.status).toBe(201);
    expect(res.body.status).toBe('pending');
    expect(res.body.action).toBe('kick');
  });

  it('approving a kick report removes the target from the group', async () => {
    const admin = await seedUser({ email: 'urb-admin@test.com' });
    const reporter = await seedUser({ email: 'urb-reporter@test.com' });
    const target = await seedUser({ email: 'urb-target@test.com' });
    const group = await seedGroup({ adminId: admin.id, memberIds: [reporter.id, target.id] });

    const created = await request(app)
      .post('/api/user-reports')
      .send({ groupId: group.id, reportedBy: reporter.id, targetUser: target.id, action: 'kick' });

    const res = await request(app)
      .patch(`/api/user-reports/${created.body.id}/approve`)
      .send({ actor: admin.id });

    expect(res.status).toBe(200);

    const check = await request(app).get(`/api/groups/${group.id}`);
    expect(check.body.members).not.toContain(target.id);
  });

  it('approving a ban report bans the target', async () => {
    const admin = await seedUser({ email: 'urc-admin@test.com' });
    const reporter = await seedUser({ email: 'urc-reporter@test.com' });
    const target = await seedUser({ email: 'urc-target@test.com' });
    const group = await seedGroup({ adminId: admin.id, memberIds: [reporter.id, target.id] });

    const created = await request(app)
      .post('/api/user-reports')
      .send({ groupId: group.id, reportedBy: reporter.id, targetUser: target.id, action: 'ban' });

    await request(app)
      .patch(`/api/user-reports/${created.body.id}/approve`)
      .send({ actor: admin.id });

    const check = await request(app).get(`/api/groups/${group.id}`);
    expect(check.body.bannedMembers).toContain(target.id);
    expect(check.body.members).not.toContain(target.id);
  });
});