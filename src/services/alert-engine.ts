import { v4 as uuidv4 } from 'uuid';
import { Database } from '../database/database';
import { AlertRule, Alert } from '../types';
import { MetricService } from './metric-service';
import { LogService } from './log-service';

export class AlertEngine {
  private db: Database;
  private metricService: MetricService;
  private logService: LogService;
  private intervalId: ReturnType<typeof setInterval> | null = null;

  constructor(db: Database) {
    this.db = db;
    this.metricService = new MetricService(db);
    this.logService = new LogService(db);
  }

  start(intervalMs: number): void {
    this.intervalId = setInterval(() => this.checkRules(), intervalMs);
    console.log('[AlertEngine] Started monitoring');
  }

  stop(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
      console.log('[AlertEngine] Stopped monitoring');
    }
  }

  createRule(rule: AlertRule): AlertRule {
    const id = uuidv4();
    this.db.getDb().prepare(`
      INSERT INTO alert_rules (id, name, service, metric, condition, threshold, window_ms, active)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, rule.name, rule.service, rule.metric, rule.condition, rule.threshold, rule.windowMs, 1);

    return { ...rule, id, active: true };
  }

  getRules(): AlertRule[] {
    const rows = this.db.getDb().prepare('SELECT * FROM alert_rules').all() as Array<Record<string, unknown>>;
    return rows.map(this.mapRule);
  }

  getAlerts(acknowledged?: boolean): Alert[] {
    let sql = 'SELECT * FROM alerts';
    const params: unknown[] = [];

    if (acknowledged !== undefined) {
      sql += ' WHERE acknowledged = ?';
      params.push(acknowledged ? 1 : 0);
    }

    sql += ' ORDER BY triggered_at DESC LIMIT 100';

    const rows = this.db.getDb().prepare(sql).all(...params) as Array<Record<string, unknown>>;
    return rows.map(this.mapAlert);
  }

  acknowledgeAlert(alertId: string): boolean {
    const result = this.db.getDb().prepare(
      'UPDATE alerts SET acknowledged = 1 WHERE id = ?'
    ).run(alertId);
    return result.changes > 0;
  }

  private checkRules(): void {
    const rules = this.db.getDb().prepare(
      'SELECT * FROM alert_rules WHERE active = 1'
    ).all() as Array<Record<string, unknown>>;

    for (const row of rules) {
      const rule = this.mapRule(row);
      this.evaluateRule(rule);
    }
  }

  private evaluateRule(rule: AlertRule): void {
    let currentValue: number;

    if (rule.metric === 'error_rate') {
      currentValue = this.logService.getErrorRate(rule.service, rule.windowMs);
    } else {
      const agg = this.metricService.getAggregated(rule.service, rule.metric, rule.windowMs);
      currentValue = agg.avg;
    }

    const triggered = this.checkCondition(currentValue, rule.condition, rule.threshold);

    if (triggered) {
      this.createAlert(rule, currentValue);
    }
  }

  private checkCondition(value: number, condition: string, threshold: number): boolean {
    switch (condition) {
      case 'gt': return value > threshold;
      case 'lt': return value < threshold;
      case 'eq': return value === threshold;
      case 'gte': return value >= threshold;
      case 'lte': return value <= threshold;
      default: return false;
    }
  }

  private createAlert(rule: AlertRule, currentValue: number): void {
    const id = uuidv4();
    const severity = currentValue > rule.threshold * 1.5 ? 'critical' : 'warning';
    const message = `${rule.name}: ${rule.metric} is ${currentValue.toFixed(4)} (threshold: ${rule.threshold})`;

    this.db.getDb().prepare(`
      INSERT INTO alerts (id, rule_id, rule_name, service, message, current_value, threshold, severity)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, rule.id, rule.name, rule.service, message, currentValue, rule.threshold, severity);

    console.log(`[ALERT] ${severity.toUpperCase()}: ${message}`);
  }

  private mapRule(row: Record<string, unknown>): AlertRule {
    return {
      id: row.id as string,
      name: row.name as string,
      service: row.service as string,
      metric: row.metric as string,
      condition: row.condition as AlertRule['condition'],
      threshold: row.threshold as number,
      windowMs: row.window_ms as number,
      active: (row.active as number) === 1,
      createdAt: row.created_at as string,
    };
  }

  private mapAlert(row: Record<string, unknown>): Alert {
    return {
      id: row.id as string,
      ruleId: row.rule_id as string,
      ruleName: row.rule_name as string,
      service: row.service as string,
      message: row.message as string,
      currentValue: row.current_value as number,
      threshold: row.threshold as number,
      severity: row.severity as Alert['severity'],
      acknowledged: (row.acknowledged as number) === 1,
      triggeredAt: row.triggered_at as string,
    };
  }
}
