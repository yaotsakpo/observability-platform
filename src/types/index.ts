export interface LogEntry {
  id?: string;
  service: string;
  level: 'debug' | 'info' | 'warn' | 'error' | 'fatal';
  message: string;
  metadata?: Record<string, unknown>;
  timestamp?: string;
}

export interface MetricEntry {
  id?: string;
  service: string;
  name: string;
  value: number;
  unit: string;
  tags?: Record<string, string>;
  timestamp?: string;
}

export interface AlertRule {
  id?: string;
  name: string;
  service: string;
  metric: string;
  condition: 'gt' | 'lt' | 'eq' | 'gte' | 'lte';
  threshold: number;
  windowMs: number;
  active?: boolean;
  createdAt?: string;
}

export interface Alert {
  id?: string;
  ruleId: string;
  ruleName: string;
  service: string;
  message: string;
  currentValue: number;
  threshold: number;
  severity: 'warning' | 'critical';
  acknowledged: boolean;
  triggeredAt?: string;
}

export interface Incident {
  id?: string;
  title: string;
  service: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  status: 'open' | 'investigating' | 'resolved';
  description: string;
  createdAt?: string;
  resolvedAt?: string;
}

export interface IncidentAnalysis {
  incidentId: string;
  summary: string;
  relatedLogs: LogEntry[];
  errorRate: number;
  possibleCause: string;
  recommendation: string;
}
