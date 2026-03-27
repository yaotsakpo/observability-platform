import { v4 as uuidv4 } from 'uuid';
import { Database } from '../database/database';
import { LogEntry } from '../types';

export class LogService {
  private db: Database;

  constructor(db: Database) {
    this.db = db;
  }

  ingest(entry: LogEntry): LogEntry {
    const id = uuidv4();
    const timestamp = entry.timestamp || new Date().toISOString();
    const metadata = entry.metadata ? JSON.stringify(entry.metadata) : null;

    this.db.getDb().prepare(`
      INSERT INTO logs (id, service, level, message, metadata, timestamp)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(id, entry.service, entry.level, entry.message, metadata, timestamp);

    return { ...entry, id, timestamp };
  }

  ingestBatch(entries: LogEntry[]): LogEntry[] {
    const insert = this.db.getDb().prepare(`
      INSERT INTO logs (id, service, level, message, metadata, timestamp)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    const results: LogEntry[] = [];
    const tx = this.db.getDb().transaction((items: LogEntry[]) => {
      for (const entry of items) {
        const id = uuidv4();
        const timestamp = entry.timestamp || new Date().toISOString();
        const metadata = entry.metadata ? JSON.stringify(entry.metadata) : null;
        insert.run(id, entry.service, entry.level, entry.message, metadata, timestamp);
        results.push({ ...entry, id, timestamp });
      }
    });

    tx(entries);
    return results;
  }

  query(filters: {
    service?: string;
    level?: string;
    from?: string;
    to?: string;
    limit?: number;
    search?: string;
  }): LogEntry[] {
    let sql = 'SELECT * FROM logs WHERE 1=1';
    const params: unknown[] = [];

    if (filters.service) {
      sql += ' AND service = ?';
      params.push(filters.service);
    }
    if (filters.level) {
      sql += ' AND level = ?';
      params.push(filters.level);
    }
    if (filters.from) {
      sql += ' AND timestamp >= ?';
      params.push(filters.from);
    }
    if (filters.to) {
      sql += ' AND timestamp <= ?';
      params.push(filters.to);
    }
    if (filters.search) {
      sql += ' AND message LIKE ?';
      params.push(`%${filters.search}%`);
    }

    sql += ' ORDER BY timestamp DESC';
    sql += ` LIMIT ${filters.limit || 100}`;

    const rows = this.db.getDb().prepare(sql).all(...params) as Array<Record<string, unknown>>;
    return rows.map((row) => ({
      id: row.id as string,
      service: row.service as string,
      level: row.level as LogEntry['level'],
      message: row.message as string,
      metadata: row.metadata ? JSON.parse(row.metadata as string) : undefined,
      timestamp: row.timestamp as string,
    }));
  }

  getErrorRate(service: string, windowMs: number): number {
    const since = new Date(Date.now() - windowMs).toISOString();
    const total = this.db.getDb().prepare(
      'SELECT COUNT(*) as count FROM logs WHERE service = ? AND timestamp >= ?'
    ).get(service, since) as { count: number };

    if (total.count === 0) return 0;

    const errors = this.db.getDb().prepare(
      'SELECT COUNT(*) as count FROM logs WHERE service = ? AND level IN (?, ?) AND timestamp >= ?'
    ).get(service, 'error', 'fatal', since) as { count: number };

    return errors.count / total.count;
  }
}
