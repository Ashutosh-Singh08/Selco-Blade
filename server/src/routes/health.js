import { Router } from 'express';
import { getDatabaseState } from '../config/db.js';
import { publicReadinessSummary } from '../config/env.js';

const router = Router();

router.get('/', (req, res) => {
  const database = getDatabaseState();
  res.status(database === 'connected' ? 200 : 503).json({
    success: database === 'connected',
    service: 'selco-api',
    status: database === 'connected' ? 'ok' : 'degraded',
    database,
    timestamp: new Date().toISOString()
  });
});

router.get('/live', (req, res) => {
  res.json({ success: true, status: 'alive', timestamp: new Date().toISOString() });
});

router.get('/ready', (req, res) => {
  const database = getDatabaseState();
  const environment = publicReadinessSummary({ requireLivePayments: false });
  const ready = database === 'connected' && environment.checks
    .filter((item) => ['MongoDB', 'Client origin', 'JWT secret', 'OTP secret'].includes(item.name))
    .every((item) => item.ok);
  res.status(ready ? 200 : 503).json({ success: ready, status: ready ? 'ready' : 'not-ready', database, environment: { stage: environment.stage }, timestamp: new Date().toISOString() });
});

export default router;
