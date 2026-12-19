import { env, validateEnv } from '../config/env.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { User } from '../models/User.js';
import { Service } from '../models/Service.js';
import { Incident } from '../models/Incident.js';
import { IncidentUpdate } from '../models/IncidentUpdate.js';
import { resetCounter } from '../models/Counter.js';
import { syncServiceStatus } from '../services/serviceStatus.js';

function hoursAgo(hours) {
  return new Date(Date.now() - hours * 60 * 60 * 1000);
}

async function seed() {
  validateEnv();
  await connectDB(env.mongoUri);
  console.log(`Connected to MongoDB at ${env.mongoUri}`);

  // Clean existing demo data so running seed twice stays deterministic.
  await Promise.all([
    IncidentUpdate.deleteMany({}),
    Incident.deleteMany({}),
    Service.deleteMany({}),
    User.deleteMany({}),
  ]);

  const [admin, engineer] = await User.create([
    {
      name: 'Bhupesh Pise',
      email: 'bhupesh@opspulse.dev',
      password: 'Password123!',
      role: 'admin',
    },
    {
      name: 'Ananya Verma',
      email: 'ananya@opspulse.dev',
      password: 'Password123!',
      role: 'engineer',
    },
  ]);

  const services = await Service.create([
    {
      name: 'Auth API',
      description: 'JWT issuance, OAuth callbacks, and session verification gateway.',
      ownerTeam: 'Platform',
      environment: 'production',
      createdBy: admin._id,
    },
    {
      name: 'Billing Worker',
      description: 'Asynchronous invoice generation and payment retry queue.',
      ownerTeam: 'Payments',
      environment: 'production',
      createdBy: admin._id,
    },
    {
      name: 'Deploy Runner',
      description: 'Container build and Kubernetes rollout orchestrator.',
      ownerTeam: 'Infra',
      environment: 'production',
      createdBy: engineer._id,
    },
    {
      name: 'Analytics Pipeline',
      description: 'Daily usage aggregation ETL jobs feeding internal dashboards.',
      ownerTeam: 'Data',
      environment: 'staging',
      createdBy: engineer._id,
    },
    {
      name: 'Notification Service',
      description: 'Email, Slack, and webhook alert delivery dispatcher.',
      ownerTeam: 'Platform',
      environment: 'production',
      status: 'maintenance',
      createdBy: admin._id,
    },
  ]);

  const [auth, billing, deploy, analytics, notify] = services;

  const incidentsData = [
    {
      incidentCode: 'INC-001',
      title: 'Auth API returning 502 spikes during token refresh',
      description: 'Elevated 502 responses observed from us-east gateway pods during peak login window. Roughly 8% of refresh requests timed out.',
      service: auth._id,
      severity: 'SEV1',
      status: 'investigating',
      reportedBy: admin._id,
      assignedTo: admin._id,
      startedAt: hoursAgo(2),
      createdAt: hoursAgo(2),
    },
    {
      incidentCode: 'INC-002',
      title: 'Billing Worker retry queue backlog exceeding 10k jobs',
      description: 'Payment webhook retries stalled after upstream gateway rate limit change. Invoices are delayed by approximately 25 minutes.',
      service: billing._id,
      severity: 'SEV2',
      status: 'open',
      reportedBy: engineer._id,
      assignedTo: engineer._id,
      startedAt: hoursAgo(5),
      createdAt: hoursAgo(5),
    },
    {
      incidentCode: 'INC-003',
      title: 'Deploy Runner image pull latency on staging cluster',
      description: 'Container pulls from regional mirror exceeded 90s SLA after cache eviction job ran prematurely.',
      service: deploy._id,
      severity: 'SEV2',
      status: 'mitigated',
      reportedBy: engineer._id,
      assignedTo: admin._id,
      startedAt: hoursAgo(14),
      createdAt: hoursAgo(14),
      rootCause: 'Nightly registry cache prune script lacked an allowlist for active release tags.',
    },
    {
      incidentCode: 'INC-004',
      title: 'Analytics ETL job duplicated hourly rollup rows',
      description: 'Staging dashboard displayed inflated request counts after a retried Spark step lacked an idempotent upsert key.',
      service: analytics._id,
      severity: 'SEV3',
      status: 'resolved',
      reportedBy: engineer._id,
      assignedTo: engineer._id,
      startedAt: hoursAgo(42),
      resolvedAt: hoursAgo(39),
      createdAt: hoursAgo(42),
      rootCause: 'Missing unique compound index on (dateHour, serviceId) in staging rollup collection.',
      resolutionSummary: 'Deduplicated affected partitions, added unique index, and switched batch writer to upsert.',
    },
    {
      incidentCode: 'INC-005',
      title: 'Auth API latency regression after TLS cipher rotation',
      description: 'P95 response time rose from 85ms to 240ms following routine TLS policy rollout.',
      service: auth._id,
      severity: 'SEV2',
      status: 'resolved',
      reportedBy: admin._id,
      assignedTo: admin._id,
      startedAt: hoursAgo(96),
      resolvedAt: hoursAgo(94),
      createdAt: hoursAgo(96),
      rootCause: 'Session resumption tickets were inadvertently disabled in the updated ingress config.',
      resolutionSummary: 'Re-enabled TLS session tickets and verified P95 returned to 88ms.',
    },
    {
      incidentCode: 'INC-006',
      title: 'Billing Worker PDF generator memory leak',
      description: 'Worker containers OOM-killed every 6 hours while rendering multi-page enterprise invoices.',
      service: billing._id,
      severity: 'SEV3',
      status: 'resolved',
      reportedBy: engineer._id,
      assignedTo: admin._id,
      startedAt: hoursAgo(160),
      resolvedAt: hoursAgo(155),
      createdAt: hoursAgo(160),
      rootCause: 'Headless browser tabs were not closed inside the finally block on thrown errors.',
      resolutionSummary: 'Wrapped PDF render call in try/finally to guarantee page cleanup and deployed patch.',
    },
    {
      incidentCode: 'INC-007',
      title: 'Notification Service webhook timeout during maintenance',
      description: 'Minor delays on non-critical Slack notifications while switching SMTP relay.',
      service: notify._id,
      severity: 'SEV4',
      status: 'resolved',
      reportedBy: admin._id,
      assignedTo: engineer._id,
      startedAt: hoursAgo(210),
      resolvedAt: hoursAgo(209),
      createdAt: hoursAgo(210),
      rootCause: 'DNS TTL propagation delay on new relay endpoint.',
      resolutionSummary: 'Lowered TTL and confirmed delivery latency under 2 seconds.',
    },
    {
      incidentCode: 'INC-008',
      title: 'Deploy Runner canary check skipped on rollback',
      description: 'Automated rollback succeeded but skipped posting final health summary event.',
      service: deploy._id,
      severity: 'SEV4',
      status: 'open',
      reportedBy: admin._id,
      assignedTo: engineer._id,
      startedAt: hoursAgo(26),
      createdAt: hoursAgo(26),
    },
  ];

  const createdIncidents = await Incident.insertMany(incidentsData);
  await resetCounter('incident', createdIncidents.length);

  const byCode = Object.fromEntries(createdIncidents.map((i) => [i.incidentCode, i]));

  await IncidentUpdate.insertMany([
    {
      incident: byCode['INC-001']._id,
      author: admin._id,
      type: 'status_change',
      previousStatus: null,
      newStatus: 'open',
      message: 'Incident opened automatically from high 502 error rate alert.',
      createdAt: hoursAgo(2),
    },
    {
      incident: byCode['INC-001']._id,
      author: admin._id,
      type: 'status_change',
      previousStatus: 'open',
      newStatus: 'investigating',
      message: 'Investigating Redis connection pool saturation on auth-gateway-2.',
      createdAt: hoursAgo(1.5),
    },
    {
      incident: byCode['INC-002']._id,
      author: engineer._id,
      type: 'comment',
      message: 'Paused low-priority retry workers to drain enterprise invoices first.',
      createdAt: hoursAgo(3),
    },
    {
      incident: byCode['INC-003']._id,
      author: admin._id,
      type: 'status_change',
      previousStatus: 'investigating',
      newStatus: 'mitigated',
      message: 'Warm-cached top 12 base images across staging nodes; deploy times back under 40s.',
      createdAt: hoursAgo(10),
    },
    {
      incident: byCode['INC-004']._id,
      author: engineer._id,
      type: 'postmortem',
      message: 'Postmortem verified: staging rollup idempotency test added to CI pipeline.',
      createdAt: hoursAgo(38),
    },
  ]);

  await Promise.all(services.map((svc) => syncServiceStatus(svc._id)));

  console.log('Seed complete!');
  console.log('Demo logins:');
  console.log('  Admin:    bhupesh@opspulse.dev / Password123!');
  console.log('  Engineer: ananya@opspulse.dev  / Password123!');

  await disconnectDB();
}

seed().catch(async (err) => {
  console.error('Seed failed:', err);
  await disconnectDB();
  process.exit(1);
});
