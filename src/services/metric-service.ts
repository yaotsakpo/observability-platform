import { v4 as uuidv4 } from 'uuid';
import { Database } from '../database/database';
import { MetricEntry } from '../types';

export class MetricService {
  private db: Database;

  constructor(db: Database) {
    this.db = db;
  }

  record(entry: MetricEntry): MetricEntry {
    const id = uuidv4();
    const timestamp = entry.timestamp || new Date().toISOString();
    const tags = entry.tags ? JSON.stringify(entry.tags) : null;

    this.db.getDb().prepare(`
      INSERT INTO metrics (id, service, name, value, unit, tags, timestamp)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(id, entry.service, entry.name, entry.value, entry.unit, tags, timestamp);

    return { ...entry, id, timestamp };
  }

  query(filters: {
    service?: string;
    name?: string;
    from?: string;
    to?: string;
    limit?: number;
  }): MetricEntry[] {
    let sql = 'SELECT * FROM metrics WHERE 1=1';
    const params: unknown[] = [];

    if (filters.service) {
      sql += ' AND service = ?';
      params.push(filters.service);
    }
    if (filters.name) {
      sql += ' AND name = ?';
      params.push(filters.name);
    }
    if (filters.from) {
      sql += ' AND timestamp >= ?';
      params.push(filters.from);
    }
    if (filters.to) {
      sql += ' AND timestamp <= ?';
      params.push(filters.to);
    }

    sql += ' ORDER BY timestamp DESC';
    sql += ` LIMIT ${filters.limit || 100}`;

    const rows = this.db.getDb().prepare(sql).all(...params) as Array<Record<string, unknown>>;
    return rows.map((row) => ({
      id: row.id as string,
      service: row.service as string,
      name: row.name as string,
      value: row.value as number,
      unit: row.unit as string,
      tags: row.tags ? JSON.parse(row.tags as string) : undefined,
      timestamp: row.timestamp as string,
    }));
  }

  getAggregated(service: string, metricName: string, windowMs: number): {
    avg: number;
    min: number;
    max: number;
    count: number;
  } {
    const since = new Date(Date.now() - windowMs).toISOString();
    const result = this.db.getDb().prepare(`
      SELECT 
        AVG(value) as avg, 
        MIN(value) as min, 
        MAX(value) as max, 
        COUNT(*) as count
      FROM metrics 
      WHERE service = ? AND name = ? AND timestamp >= ?
    `).get(service, metricName, since) as { avg: number; min: number; max: number; count: number };

    return result || { avg: 0, min: 0, max: 0, count: 0 };
  }
}
