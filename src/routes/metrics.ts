import { Router, Request, Response } from 'express';
import { Database } from '../database/database';
import { MetricService } from '../services/metric-service';

export function metricRoutes(db: Database): Router {
  const router = Router();
  const metricService = new MetricService(db);

  router.post('/record', (req: Request, res: Response) => {
    try {
      const entry = req.body;
      if (!entry.service || !entry.name || entry.value === undefined || !entry.unit) {
        return res.status(400).json({ error: 'Missing required fields: service, name, value, unit' });
      }
      const result = metricService.record(entry);
      res.status(201).json(result);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  router.get('/', (req: Request, res: Response) => {
    try {
      const filters = {
        service: req.query.service as string | undefined,
        name: req.query.name as string | undefined,
        from: req.query.from as string | undefined,
        to: req.query.to as string | undefined,
        limit: req.query.limit ? parseInt(req.query.limit as string) : undefined,
      };
      const metrics = metricService.query(filters);
      res.json({ count: metrics.length, metrics });
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  router.get('/aggregate', (req: Request, res: Response) => {
    try {
      const { service, name, window } = req.query;
      if (!service || !name) {
        return res.status(400).json({ error: 'Required query params: service, name' });
      }
      const windowMs = window ? parseInt(window as string) : 300000;
      const result = metricService.getAggregated(service as string, name as string, windowMs);
      res.json(result);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  return router;
}
