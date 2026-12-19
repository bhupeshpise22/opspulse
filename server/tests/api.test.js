import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { User } from '../src/models/User.js';
import { Service } from '../src/models/Service.js';
import { Incident } from '../src/models/Incident.js';
import { IncidentUpdate } from '../src/models/IncidentUpdate.js';
import { resetCounter } from '../src/models/Counter.js';

const TEST_MONGO_URI =
  process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/opspulse_test';

process.env.NODE_ENV = 'test';

let token;
let userId;

async function clearDb() {
  await Promise.all([
    IncidentUpdate.deleteMany({}),
    Incident.deleteMany({}),
    Service.deleteMany({}),
    User.deleteMany({}),
  ]);
  await resetCounter('incident', 0);
}

beforeAll(async () => {
  await connectDB(TEST_MONGO_URI);
});

afterAll(async () => {
  await clearDb();
  await disconnectDB();
});

beforeEach(async () => {
  await clearDb();
  const res = await request(app).post('/api/auth/register').send({
    name: 'Test Engineer',
    email: 'test@opspulse.dev',
    password: 'Password123!',
  });
  token = res.body.data.token;
  userId = res.body.data.user._id;
});

describe('OpsPulse API Integration Tests', () => {
  it('GET /api/health returns healthy status and dbState', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.dbStatus).toBe('connected');
  });

  it('rejects duplicate registration with 409', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Another User',
      email: 'test@opspulse.dev',
      password: 'Password123!',
    });
    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
  });

  it('rejects invalid login credentials with 401', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'test@opspulse.dev',
      password: 'wrong-password',
    });
    expect(res.status).toBe(401);
  });

  it('blocks protected endpoints without JWT token', async () => {
    const res = await request(app).get('/api/incidents');
    expect(res.status).toBe(401);
  });

  it('returns 400 on invalid MongoDB ObjectId format', async () => {
    const res = await request(app)
      .get('/api/incidents/not-a-valid-id')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('returns 400 with field details on invalid incident payload', async () => {
    const res = await request(app)
      .post('/api/incidents')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Hi' });
    expect(res.status).toBe(400);
    expect(Array.isArray(res.body.details)).toBe(true);
    expect(res.body.details.length).toBeGreaterThan(0);
  });

  it('supports full incident lifecycle, status guard, service sync, and dashboard metrics', async () => {
    // 1. Create a service
    const svcRes = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Payments API',
        ownerTeam: 'Payments',
        environment: 'production',
        description: 'Handles checkout and invoicing',
      });
    expect(svcRes.status).toBe(201);
    const serviceId = svcRes.body.data.service._id;
    expect(svcRes.body.data.service.status).toBe('operational');

    // 2. Create a SEV1 incident -> service should auto-transition to "outage"
    const incRes = await request(app)
      .post('/api/incidents')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Checkout returning HTTP 500',
        description: 'All payment submissions failing with database timeout error.',
        service: serviceId,
        severity: 'SEV1',
        assignedTo: userId,
      });
    expect(incRes.status).toBe(201);
    const incident = incRes.body.data.incident;
    expect(incident.incidentCode).toBe('INC-001');
    expect(incident.service.status).toBe('outage');

    // 3. Cannot delete a service with linked incidents
    const blockedDelete = await request(app)
      .delete(`/api/services/${serviceId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(blockedDelete.status).toBe(409);

    // 4. Cannot resolve incident without resolutionSummary
    const badResolve = await request(app)
      .patch(`/api/incidents/${incident._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'resolved' });
    expect(badResolve.status).toBe(400);

    // 5. Add a timeline comment
    const updateRes = await request(app)
      .post(`/api/incidents/${incident._id}/updates`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        message: 'Identified connection pool exhaustion on primary replica.',
        type: 'comment',
      });
    expect(updateRes.status).toBe(201);

    // 6. Resolve incident properly -> service returns to "operational"
    const resolveRes = await request(app)
      .patch(`/api/incidents/${incident._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        status: 'resolved',
        rootCause: 'Connection pool limit too low under burst load.',
        resolutionSummary: 'Increased pool size and restarted API pods.',
      });
    expect(resolveRes.status).toBe(200);
    expect(resolveRes.body.data.incident.resolvedAt).toBeTruthy();
    expect(resolveRes.body.data.incident.service.status).toBe('operational');

    // 7. Verify timeline recorded initial open, comment, and resolution
    const detailRes = await request(app)
      .get(`/api/incidents/${incident._id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.updates.length).toBe(3);

    // 8. Regex-special search does not crash MongoDB
    const searchRes = await request(app)
      .get('/api/incidents?search=[checkout')
      .set('Authorization', `Bearer ${token}`);
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data.incidents.length).toBe(0);

    // 9. Dashboard aggregation reflects resolved incident
    const dashRes = await request(app)
      .get('/api/dashboard/summary')
      .set('Authorization', `Bearer ${token}`);
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.data.kpis.totalIncidents).toBe(1);
    expect(dashRes.body.data.kpis.resolvedIncidents).toBe(1);
    expect(dashRes.body.data.kpis.activeIncidents).toBe(0);
    expect(dashRes.body.data.trend.length).toBe(14);
  });

  it('reopening a resolved incident clears resolvedAt and logs status_change', async () => {
    const svc = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Auth Gateway', ownerTeam: 'Platform' });
    const inc = await request(app)
      .post('/api/incidents')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Token timeout regression',
        description: 'Refresh endpoint returned intermittent 504 gateway timeouts.',
        service: svc.body.data.service._id,
        severity: 'SEV2',
      });

    await request(app)
      .patch(`/api/incidents/${inc.body.data.incident._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'resolved', resolutionSummary: 'Rolled back config.' });

    const reopenRes = await request(app)
      .patch(`/api/incidents/${inc.body.data.incident._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'investigating', statusNote: 'Regression observed again.' });

    expect(reopenRes.status).toBe(200);
    expect(reopenRes.body.data.incident.resolvedAt).toBeNull();
    expect(reopenRes.body.data.incident.service.status).toBe('degraded');

    const detail = await request(app)
      .get(`/api/incidents/${inc.body.data.incident._id}`)
      .set('Authorization', `Bearer ${token}`);
    const lastUpdate = detail.body.data.updates.at(-1);
    expect(lastUpdate.type).toBe('status_change');
    expect(lastUpdate.previousStatus).toBe('resolved');
    expect(lastUpdate.newStatus).toBe('investigating');
  });

  it('returns 404 when updating or deleting a non-existent valid ObjectId', async () => {
    const missingId = '507f1f77bcf86cd799439011';
    const patchRes = await request(app)
      .patch(`/api/incidents/${missingId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ severity: 'SEV4' });
    const delRes = await request(app)
      .delete(`/api/incidents/${missingId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(patchRes.status).toBe(404);
    expect(delRes.status).toBe(404);
  });

  it('paginates incidents accurately with page and limit parameters', async () => {
    const svc = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Worker API', ownerTeam: 'Infra' });

    for (let i = 1; i <= 3; i += 1) {
      await request(app)
        .post('/api/incidents')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: `Worker queue spike #${i}`,
          description: `Simulated backlog threshold alert number ${i} for testing.`,
          service: svc.body.data.service._id,
          severity: 'SEV3',
        });
    }

    const pageRes = await request(app)
      .get('/api/incidents?page=1&limit=2')
      .set('Authorization', `Bearer ${token}`);
    expect(pageRes.status).toBe(200);
    expect(pageRes.body.data.incidents.length).toBe(2);
    expect(pageRes.body.data.pagination).toEqual({
      page: 1,
      limit: 2,
      total: 3,
      totalPages: 2,
    });
  });

  it('re-syncs service health when exiting manual maintenance mode', async () => {
    const svc = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Search Index', ownerTeam: 'Data', status: 'maintenance' });
    const serviceId = svc.body.data.service._id;

    await request(app)
      .post('/api/incidents')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Search cluster shard unavailable',
        description: 'Primary shard unreachable during scheduled maintenance window.',
        service: serviceId,
        severity: 'SEV1',
      });

    // While in maintenance, status stays locked as maintenance.
    const lockedRes = await request(app)
      .get(`/api/services/${serviceId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(lockedRes.body.data.service.status).toBe('maintenance');

    // Exiting maintenance automatically reflects the active SEV1 outage.
    const exitRes = await request(app)
      .patch(`/api/services/${serviceId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'operational' });
    expect(exitRes.status).toBe(200);
    expect(exitRes.body.data.service.status).toBe('outage');
  });
});
