import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app';
import { prisma } from '../config/db';
import { createTestUser, resetDatabase } from './helpers';

const app = createApp();

describe('Authentication & RBAC', () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('registers a restaurant as PENDING and prevents self-assigning ADMIN', async () => {
    const adminAttempt = await request(app).post('/api/auth/register').send({
      email: 'hacker@example.com',
      password: 'Password123!',
      role: 'ADMIN',
      organizationName: 'Fake Admin',
      contactName: 'Bad Actor',
      address: '100 Main St',
      latitude: 12.97,
      longitude: 77.59,
    });
    expect(adminAttempt.status).toBe(400);

    const res = await request(app).post('/api/auth/register').send({
      email: 'kitchen@example.com',
      password: 'Password123!',
      role: 'RESTAURANT',
      organizationName: 'Green Kitchen',
      contactName: 'Rohan',
      address: '100 Feet Road, Indiranagar',
      latitude: 12.9719,
      longitude: 77.6412,
    });

    expect(res.status).toBe(201);
    expect(res.body.accessToken).toBeTruthy();
    expect(res.body.user.role).toBe('RESTAURANT');
    expect(res.body.user.verificationStatus).toBe('PENDING');
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(res.headers['set-cookie']).toBeDefined();
  });

  it('logs in with valid credentials and rejects wrong password', async () => {
    await createTestUser({
      email: 'ngo@example.com',
      password: 'CorrectPassword1!',
      role: 'NGO',
      organizationName: 'Care Shelter',
    });

    const bad = await request(app).post('/api/auth/login').send({
      email: 'ngo@example.com',
      password: 'WrongPassword!',
    });
    expect(bad.status).toBe(401);

    const ok = await request(app).post('/api/auth/login').send({
      email: 'ngo@example.com',
      password: 'CorrectPassword1!',
    });
    expect(ok.status).toBe(200);
    expect(ok.body.accessToken).toBeTruthy();
    expect(ok.body.user.email).toBe('ngo@example.com');
  });

  it('rotates refresh token and rejects reusing the old cookie', async () => {
    const agent = request.agent(app);
    await createTestUser({
      email: 'rotate@example.com',
      password: 'Password123!',
      role: 'NGO',
      organizationName: 'Rotate Trust',
    });

    const loginRes = await agent.post('/api/auth/login').send({
      email: 'rotate@example.com',
      password: 'Password123!',
    });
    expect(loginRes.status).toBe(200);
    const oldCookie = loginRes.headers['set-cookie'][0];

    const refreshRes = await agent.post('/api/auth/refresh');
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.accessToken).toBeTruthy();

    const replayRes = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', oldCookie);
    expect(replayRes.status).toBe(401);
  });

  it('blocks non-admin users from accessing admin endpoints', async () => {
    const ngo = await createTestUser({
      email: 'ngo2@example.com',
      role: 'NGO',
      organizationName: 'Helping Hands',
    });

    const res = await request(app)
      .get('/api/admin/stats')
      .set('Authorization', `Bearer ${ngo.token}`);

    expect(res.status).toBe(403);
  });
});
