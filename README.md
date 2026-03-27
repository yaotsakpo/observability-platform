# observability-platform

A lightweight monitoring and observability system inspired by Datadog/New Relic. Provides log ingestion, metric recording, alerting rules, incident management, and automated incident analysis.

## Architecture

```
src/
├── index.ts                    # Express server entry point
├── database/
│   └── database.ts             # SQLite database singleton + schema
├── routes/
│   ├── logs.ts                 # Log ingestion & query endpoints
│   ├── metrics.ts              # Metric recording & aggregation endpoints
│   ├── alerts.ts               # Alert rules & triggered alerts
│   └── incidents.ts            # Incident CRUD, simulation, analysis
├── services/
│   ├── log-service.ts          # Log ingestion, querying, error rate calc
│   ├── metric-service.ts       # Metric recording & aggregation
│   ├── alert-engine.ts         # Background alert rule evaluation
│   └── incident-service.ts     # Incident management + AI-style analysis
└── types/
    └── index.ts                # TypeScript interfaces
```

## Tech Stack

- **Runtime:** Node.js with TypeScript
- **Framework:** Express.js
- **Database:** SQLite (better-sqlite3)
- **Architecture:** Clean layered architecture (routes → services → database)

## How to Run Locally

```bash
# Install dependencies
npm install

# Start the server
npm run dev

# Server runs at http://localhost:3000
```

## API Endpoints

### Logs
- `POST /api/logs/ingest` — Ingest a single log entry
- `POST /api/logs/ingest/batch` — Ingest multiple log entries
- `GET /api/logs?service=&level=&search=` — Query logs with filters

### Metrics
- `POST /api/metrics/record` — Record a metric data point
- `GET /api/metrics?service=&name=` — Query metrics
- `GET /api/metrics/aggregate?service=&name=&window=` — Get aggregated stats

### Alerts
- `POST /api/alerts/rules` — Create an alerting rule
- `GET /api/alerts/rules` — List all rules
- `GET /api/alerts?acknowledged=false` — List triggered alerts
- `PATCH /api/alerts/:id/acknowledge` — Acknowledge an alert

### Incidents
- `POST /api/incidents` — Create an incident
- `GET /api/incidents?status=open` — List incidents
- `GET /api/incidents/:id` — Get incident details
- `PATCH /api/incidents/:id/status` — Update incident status
- `POST /api/incidents/simulate` — Simulate an incident with error logs
- `GET /api/incidents/:id/analyze` — Analyze incident (root cause + recommendation)

## Example Usage

```bash
# Ingest a log
curl -X POST http://localhost:3000/api/logs/ingest \
  -H "Content-Type: application/json" \
  -d '{"service":"user-api","level":"error","message":"Connection refused to database"}'

# Record a metric
curl -X POST http://localhost:3000/api/metrics/record \
  -H "Content-Type: application/json" \
  -d '{"service":"user-api","name":"response_time","value":245,"unit":"ms"}'

# Create an alert rule
curl -X POST http://localhost:3000/api/alerts/rules \
  -H "Content-Type: application/json" \
  -d '{"name":"High Error Rate","service":"user-api","metric":"error_rate","condition":"gt","threshold":0.1,"windowMs":300000}'

# Simulate an incident
curl -X POST http://localhost:3000/api/incidents/simulate \
  -H "Content-Type: application/json" \
  -d '{"service":"user-api"}'
```

## Real-World Use Case

This system mirrors how platform engineering teams build internal observability tools that:

- **Ingest and store** structured logs and metrics from microservices
- **Evaluate alerting rules** on a schedule against real-time data
- **Manage incidents** through a lifecycle (open → investigating → resolved)
- **Analyze incidents** by correlating error logs, computing error rates, and generating root cause analysis

Demonstrates: event-driven architecture, background job processing, SQL query building, and domain-driven service design.
