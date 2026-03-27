import express from 'express';
import cors from 'cors';
import { Database } from './database/database';
import { logRoutes } from './routes/logs';
import { metricRoutes } from './routes/metrics';
import { alertRoutes } from './routes/alerts';
import { incidentRoutes } from './routes/incidents';
import { AlertEngine } from './services/alert-engine';

const PORT = process.env.PORT ? parseInt(process.env.PORT) : 3000;
const DB_PATH = process.env.DB_PATH || './data/observability.db';

const app = express();
app.use(cors());
app.use(express.json());

const db = Database.getInstance(DB_PATH);
db.initialize();

app.use('/api/logs', logRoutes(db));
app.use('/api/metrics', metricRoutes(db));
app.use('/api/alerts', alertRoutes(db));
app.use('/api/incidents', incidentRoutes(db));

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', uptime: process.uptime() });
});

const alertEngine = new AlertEngine(db);
const checkInterval = process.env.ALERT_CHECK_INTERVAL_MS
  ? parseInt(process.env.ALERT_CHECK_INTERVAL_MS)
  : 10000;
alertEngine.start(checkInterval);

app.listen(PORT, () => {
  console.log(`Observability Platform running on http://localhost:${PORT}`);
  console.log(`Alert engine checking every ${checkInterval}ms`);
});

export default app;
