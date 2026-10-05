const request = require('supertest');
const { app } = require('../index');
const { startTestDb, stopTestDb, clearDb } = require('./setupTestDb');

beforeAll(startTestDb);
afterAll(stopTestDb);
beforeEach(clearDb);

describe('auth routes', () => {
    it('POST /api/register/ creates a user, lowercases the email, and never returns the password', async () => {
        const res = await request(app)
            .post('/api/register')
            .send({ email: 'Test@example.com', password: 'secret123' });
        
        expect(res.status).toBe(201);
        expect(res.body.email).toBe('test@example.com');
        expect(res.body.password).toBeUndefined();
        expect(res.body.id).toBeDefined();
    });

    it('POST /api/register rejects a duplicate email with 409', async () => {
        await request(app).post('/api/register').send({ email: 'dup@example.com', password: 'pw' });
        const res = await request(app).post('/api/register').send({ email: 'dup@example.com', password: 'pw' });

        expect(res.status).toBe(409);
    });

    it('POST /api/login returns the user for correct credentials', async () => {
        await request(app).post('/api/register').send({ email: 'login@example.com', password: 'rightpw' });

        const res = await request(app).post('/api/login').send({ email: 'login@example.com', password: 'rightpw' });

        expect(res.status).toBe(200);
        expect(res.body.email).toBe('login@example.com');
        expect(res.body.password).toBeUndefined();
    });

    it('POST /api/login rejects a wrong password with 401', async () => {
        await request(app).post('/api/register').send({ email: 'login2@example.com', password: 'rightpw' });

        const res = await request(app).post('/api/login').send({ email: 'login2@example.com', password: 'wrongpw' });

        expect(res.status).toBe(401);
    });
});