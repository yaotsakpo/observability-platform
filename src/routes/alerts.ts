import { Router, Request, Response } from 'express';
import { Database } from '../database/database';
import { AlertEngine } from '../services/alert-engine';

export function alertRoutes(db: Database): Router {
  const router = Router();
  const alertEngine = new AlertEngine(db);

  router.post('/rules', (req: Request, res: Response) => {
    try {
      const rule = req.body;
      if (!rule.name || !rule.service || !rule.metric || !rule.condition || rule.threshold === undefined || !rule.windowMs) {
        return res.status(400).json({ error: 'Missing required fields: name, service, metric, condition, threshold, windowMs' });
      }
      const result = alertEngine.createRule(rule);
      res.status(201).json(result);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  router.get('/rules', (_req: Request, res: Response) => {
    try {
      const rules = alertEngine.getRules();
      res.json({ count: rules.length, rules });
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  router.get('/', (req: Request, res: Response) => {
    try {
      const acknowledged = req.query.acknowledged !== undefined
        ? req.query.acknowledged === 'true'
        : undefined;
      const alerts = alertEngine.getAlerts(acknowledged);
      res.json({ count: alerts.length, alerts });
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  router.patch('/:id/acknowledge', (req: Request, res: Response) => {
    try {
      const success = alertEngine.acknowledgeAlert(req.params.id);
      if (!success) {
        return res.status(404).json({ error: 'Alert not found' });
      }
      res.json({ message: 'Alert acknowledged' });
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  return router;
}
