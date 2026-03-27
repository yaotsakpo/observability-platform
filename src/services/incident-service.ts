import { v4 as uuidv4 } from 'uuid';
import { Database } from '../database/database';
import { Incident, IncidentAnalysis } from '../types';
import { LogService } from './log-service';

export class IncidentService {
  private db: Database;
  private logService: LogService;

  constructor(db: Database) {
    this.db = db;
    this.logService = new LogService(db);
  }

  create(incident: Incident): Incident {
    const id = uuidv4();
    this.db.getDb().prepare(`
      INSERT INTO incidents (id, title, service, severity, status, description)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(id, incident.title, incident.service, incident.severity, incident.status || 'open', incident.description);

    return { ...incident, id, status: incident.status || 'open' };
  }

  getAll(status?: string): Incident[] {
    let sql = 'SELECT * FROM incidents';
    const params: unknown[] = [];

    if (status) {
      sql += ' WHERE status = ?';
      params.push(status);
    }

    sql += ' ORDER BY created_at DESC';

    const rows = this.db.getDb().prepare(sql).all(...params) as Array<Record<string, unknown>>;
    return rows.map(this.mapIncident);
  }

  getById(id: string): Incident | null {
    const row = this.db.getDb().prepare('SELECT * FROM incidents WHERE id = ?').get(id) as Record<string, unknown> | undefined;
    return row ? this.mapIncident(row) : null;
  }

  updateStatus(id: string, status: string): boolean {
    const resolvedAt = status === 'resolved' ? new Date().toISOString() : null;
    const result = this.db.getDb().prepare(
      'UPDATE incidents SET status = ?, resolved_at = COALESCE(?, resolved_at) WHERE id = ?'
    ).run(status, resolvedAt, id);
    return result.changes > 0;
  }

  analyze(incidentId: string): IncidentAnalysis | null {
    const incident = this.getById(incidentId);
    if (!incident) return null;

    const windowMs = 30 * 60 * 1000; // 30 minutes
    const relatedLogs = this.logService.query({
      service: incident.service,
      limit: 50,
    });

    const errorRate = this.logService.getErrorRate(incident.service, windowMs);

    const errorLogs = relatedLogs.filter((l) => l.level === 'error' || l.level === 'fatal');
    const possibleCause = this.inferCause(errorLogs.map((l) => l.message));
    const recommendation = this.generateRecommendation(errorRate, possibleCause);

    return {
      incidentId,
      summary: `Incident "${incident.title}" on service ${incident.service} — ${errorLogs.length} errors found in recent logs. Error rate: ${(errorRate * 100).toFixed(1)}%`,
      relatedLogs: errorLogs.slice(0, 10),
      errorRate,
      possibleCause,
      recommendation,
    };
  }

  simulateIncident(service: string): Incident {
    const scenarios = [
      { title: 'High Error Rate Spike', severity: 'critical' as const, description: 'Sudden increase in 5xx errors across all endpoints' },
      { title: 'Database Connection Pool Exhausted', severity: 'high' as const, description: 'Connection pool at capacity, queries timing out' },
      { title: 'Memory Leak Detected', severity: 'high' as const, description: 'Memory usage steadily increasing, approaching OOM threshold' },
      { title: 'Upstream Dependency Timeout', severity: 'medium' as const, description: 'External API calls exceeding timeout threshold' },
    ];

    const scenario = scenarios[Math.floor(Math.random() * scenarios.length)];

    // Inject error logs to simulate the incident
    const errorMessages = [
      `Connection refused: ${service}-db:5432`,
      `Timeout after 30000ms waiting for response`,
      `FATAL: too many connections for role "${service}"`,
      `OutOfMemoryError: heap space exceeded`,
      `ECONNRESET: socket hang up`,
    ];

    for (let i = 0; i < 10; i++) {
      this.logService.ingest({
        service,
        level: Math.random() > 0.3 ? 'error' : 'fatal',
        message: errorMessages[Math.floor(Math.random() * errorMessages.length)],
        metadata: { simulated: true, incident: scenario.title },
      });
    }

    return this.create({
      title: scenario.title,
      service,
      severity: scenario.severity,
      status: 'open',
      description: scenario.description,
    });
  }

  private inferCause(errorMessages: string[]): string {
    const joined = errorMessages.join(' ').toLowerCase();

    if (joined.includes('connection') || joined.includes('refused')) {
      return 'Database or network connectivity issue — service unable to reach a downstream dependency';
    }
    if (joined.includes('timeout')) {
      return 'Upstream service or database query timeout — possible performance degradation or resource exhaustion';
    }
    if (joined.includes('memory') || joined.includes('heap') || joined.includes('oom')) {
      return 'Memory leak or insufficient memory allocation — process consuming more memory than available';
    }
    if (joined.includes('socket') || joined.includes('econnreset')) {
      return 'Network instability — connections being reset, possibly due to load balancer or proxy issues';
    }
    if (errorMessages.length === 0) {
      return 'No error logs found in the analysis window — incident may have resolved or logs may be delayed';
    }

    return 'Multiple error patterns detected — manual investigation recommended';
  }

  private generateRecommendation(errorRate: number, cause: string): string {
    const recommendations: string[] = [];

    if (errorRate > 0.5) {
      recommendations.push('CRITICAL: Error rate above 50% — consider rolling back the latest deployment');
    } else if (errorRate > 0.1) {
      recommendations.push('HIGH: Elevated error rate — investigate immediately and prepare rollback');
    }

    if (cause.includes('Database')) {
      recommendations.push('Check database connection pool settings and current active connections');
      recommendations.push('Verify database server health and disk space');
    }
    if (cause.includes('timeout')) {
      recommendations.push('Review timeout configurations and increase if appropriate');
      recommendations.push('Check upstream service health dashboards');
    }
    if (cause.includes('Memory')) {
      recommendations.push('Restart affected pods/containers to reclaim memory');
      recommendations.push('Profile memory usage to identify leak source');
    }
    if (cause.includes('Network')) {
      recommendations.push('Check load balancer health and connection limits');
      recommendations.push('Verify DNS resolution and network policies');
    }

    if (recommendations.length === 0) {
      recommendations.push('Review recent deployments and configuration changes');
      recommendations.push('Check service logs for additional context');
    }

    return recommendations.join('\n');
  }

  private mapIncident(row: Record<string, unknown>): Incident {
    return {
      id: row.id as string,
      title: row.title as string,
      service: row.service as string,
      severity: row.severity as Incident['severity'],
      status: row.status as Incident['status'],
      description: row.description as string,
      createdAt: row.created_at as string,
      resolvedAt: row.resolved_at as string | undefined,
    };
  }
}
