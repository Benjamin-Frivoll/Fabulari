const request = require('supertest');
const { app } = require('../index');
const { startTestDb, stopTestDb, clearDb } = require('./setupTestDb');
const { seedUser, seedGroup } = require('./seed');

beforeAll(startTestDb);
afterAll(stopTestDb);
beforeEach(clearDb);

describe('groups routes', () => {
  it('GET /api/groups returns all groups', async () => {
    const admin = await seedUser({ email: 'a@test.com', isSuperAdmin: true });
    await seedGroup({ name: 'G1', adminId: admin.id });
    await seedGroup({ name: 'G2', adminId: admin.id });

    const res = await request(app).get('/api/groups');
    expect(res.status).toBe(200);
    expect(res.body.length).toBe(2);
  });

  it('GET /api/groups/:id returns 404 for a missing group', async () => {
    const res = await request(app).get('/api/groups/6aab92e49f92cc19b3b97753');
    expect(res.status).toBe(404);
  });

  it('POST /api/groups lets a super-admin create a group', async () => {
    const admin = await seedUser({ email: 'super@test.com', isSuperAdmin: true });

    const res = await request(app)
      .post('/api/groups')
      .send({ name: 'New Group', createdBy: admin.id, actor: admin.id });

    expect(res.status).toBe(201);
    expect(res.body.name).toBe('New Group');
    expect(res.body.admins).toContain(admin.id);
  });

  it('POST /api/groups rejects a non-super-admin with 403', async () => {
    const user = await seedUser({ email: 'regular@test.com', isSuperAdmin: false });

    const res = await request(app)
      .post('/api/groups')
      .send({ name: 'Nope', createdBy: user.id, actor: user.id });

    expect(res.status).toBe(403);
  });

  it('GET /api/groups/:id/members returns members with the admin flag set correctly', async () => {
    const admin = await seedUser({ email: 'gadmin@test.com' });
    const member = await seedUser({ email: 'gmember@test.com' });
    const group = await seedGroup({ adminId: admin.id, memberIds: [member.id] });

    const res = await request(app).get(`/api/groups/${group.id}/members?actor=${admin.id}`);

    expect(res.status).toBe(200);
    expect(res.body.members.length).toBe(2);
    expect(res.body.members.find(m => m.id === admin.id).isAdmin).toBe(true);
    expect(res.body.members.find(m => m.id === member.id).isAdmin).toBe(false);
  });

  it('POST /api/groups/:id/promote makes a member an admin', async () => {
    const admin = await seedUser({ email: 'pa@test.com' });
    const member = await seedUser({ email: 'pm@test.com' });
    const group = await seedGroup({ adminId: admin.id, memberIds: [member.id] });

    const res = await request(app)
      .post(`/api/groups/${group.id}/promote`)
      .send({ actor: admin.id, userId: member.id });

    expect(res.status).toBe(200);

    const members = await request(app).get(`/api/groups/${group.id}/members?actor=${admin.id}`);
    expect(members.body.members.find(m => m.id === member.id).isAdmin).toBe(true);
  });

  it('POST /api/groups/:id/demote refuses to remove the last admin', async () => {
    const admin = await seedUser({ email: 'la@test.com' });
    const group = await seedGroup({ adminId: admin.id });

    const res = await request(app)
      .post(`/api/groups/${group.id}/demote`)
      .send({ actor: admin.id, userId: admin.id });

    expect(res.status).toBe(400);
  });
});