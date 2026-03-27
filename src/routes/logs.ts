import { Router, Request, Response } from 'express';
import { Database } from '../database/database';
import { LogService } from '../services/log-service';

export function logRoutes(db: Database): Router {
  const router = Router();
  const logService = new LogService(db);

  router.post('/ingest', (req: Request, res: Response) => {
    try {
      const entry = req.body;
      if (!entry.service || !entry.level || !entry.message) {
        return res.status(400).json({ error: 'Missing required fields: service, level, message' });
      }
      const result = logService.ingest(entry);
      res.status(201).json(result);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  router.post('/ingest/batch', (req: Request, res: Response) => {
    try {
      const entries = req.body;
      if (!Array.isArray(entries)) {
        return res.status(400).json({ error: 'Body must be an array of log entries' });
      }
      const results = logService.ingestBatch(entries);
      res.status(201).json({ ingested: results.length, entries: results });
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  router.get('/', (req: Request, res: Response) => {
    try {
      const filters = {
        service: req.query.service as string | undefined,
        level: req.query.level as string | undefined,
        from: req.query.from as string | undefined,
        to: req.query.to as string | undefined,
        search: req.query.search as string | undefined,
        limit: req.query.limit ? parseInt(req.query.limit as string) : undefined,
      };
      const logs = logService.query(filters);
      res.json({ count: logs.length, logs });
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  return router;
}
