import { Router, Request, Response } from 'express';
import { Database } from '../database/database';
import { IncidentService } from '../services/incident-service';

export function incidentRoutes(db: Database): Router {
  const router = Router();
  const incidentService = new IncidentService(db);

  router.post('/', (req: Request, res: Response) => {
    try {
      const incident = req.body;
      if (!incident.title || !incident.service || !incident.severity || !incident.description) {
        return res.status(400).json({ error: 'Missing required fields: title, service, severity, description' });
      }
      const result = incidentService.create(incident);
      res.status(201).json(result);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  router.get('/', (req: Request, res: Response) => {
    try {
      const status = req.query.status as string | undefined;
      const incidents = incidentService.getAll(status);
      res.json({ count: incidents.length, incidents });
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  router.get('/:id', (req: Request, res: Response) => {
    try {
      const incident = incidentService.getById(req.params.id);
      if (!incident) {
        return res.status(404).json({ error: 'Incident not found' });
      }
      res.json(incident);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  router.patch('/:id/status', (req: Request, res: Response) => {
    try {
      const { status } = req.body;
      if (!status || !['open', 'investigating', 'resolved'].includes(status)) {
        return res.status(400).json({ error: 'Valid status required: open, investigating, resolved' });
      }
      const success = incidentService.updateStatus(req.params.id, status);
      if (!success) {
        return res.status(404).json({ error: 'Incident not found' });
      }
      res.json({ message: `Incident status updated to ${status}` });
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  router.post('/simulate', (req: Request, res: Response) => {
    try {
      const { service } = req.body;
      if (!service) {
        return res.status(400).json({ error: 'Service name required' });
      }
      const incident = incidentService.simulateIncident(service);
      res.status(201).json({ message: 'Incident simulated with error logs', incident });
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  router.get('/:id/analyze', (req: Request, res: Response) => {
    try {
      const analysis = incidentService.analyze(req.params.id);
      if (!analysis) {
        return res.status(404).json({ error: 'Incident not found' });
      }
      res.json(analysis);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  return router;
}
