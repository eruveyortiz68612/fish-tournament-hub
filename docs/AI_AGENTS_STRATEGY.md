# AI Agents Strategy - Treasury Holding System

**Document Version:** 1.0
**Last Updated:** 2024-12-04
**Status:** 🟡 Planning Phase

---

## 🎯 Vision

Evolucionar de un sistema **rule-based** tradicional a un sistema **AI-powered** que aprende y mejora continuamente.

---

## 📋 Strategy Overview

### Phase 1: Foundation (v0.1 - v0.5)
**Goal:** Sistema funcional + Recopilación de datos

**Características:**
- ✅ Matching con **scoring fijo** (hardcoded weights)
- ✅ Validaciones **rule-based** (if/else logic)
- ✅ **Logging exhaustivo** de todas las decisiones
- ✅ Feedback loops (usuario marca correcto/incorrecto)

**Preparación para agentes:**
```javascript
// Todas las decisiones se loggean para training
await logMatchingDecision({
  voucherId,
  depositId,
  scoreComponents: {
    amount: 0.60,
    date: 0.30,
    name: 0.10
  },
  finalScore: 0.92,
  autoMatched: true,
  userOverride: null, // o true/false si usuario corrigió
  timestamp: new Date()
});
```

### Phase 2: First Agents (v0.6 - v0.7)
**Goal:** Agentes que aprenden de decisiones humanas

### Phase 3: Advanced Agents (v1.0+)
**Goal:** Agentes predictivos y de optimización

---

## 🤖 Agent 1: Smart Matching (v0.6)

### Purpose
Mejorar la precisión del matching bancario aprendiendo de correcciones manuales.

### How It Works

**Training Data:**
```javascript
{
  voucher: { amount: 5000, date: '2024-01-15', clientName: 'ACME' },
  deposit: { amount: 5000, date: '2024-01-15', counterparty: 'ACME CORP' },
  ruleBasedScore: 0.92,
  humanDecision: 'MATCH', // o 'NO_MATCH'
  features: [
    amountMatch: 1.0,
    dateDiff: 0,
    nameSimilarity: 0.75,
    sameBank: true,
    hierarchyRelation: 'parent'
  ]
}
```

**Model:**
```javascript
// Opción 1: Simple ML (TensorFlow.js)
import * as tf from '@tensorflow/tfjs-node';

const model = tf.sequential({
  layers: [
    tf.layers.dense({ units: 10, activation: 'relu', inputShape: [5] }),
    tf.layers.dense({ units: 1, activation: 'sigmoid' })
  ]
});

// Opción 2: LangChain + OpenAI
import { OpenAI } from "langchain/llms/openai";

const llm = new OpenAI({
  temperature: 0,
  modelName: "gpt-4"
});

const prompt = `
Given these features:
- Amount match: ${amountMatch}
- Date diff: ${dateDiff} days
- Name similarity: ${nameSimilarity}

Should we match? Consider historical patterns where similar cases were matched/not matched.
`;
```

**Auto-Tuning Weights:**
```javascript
// Cada semana, reentrenar con nuevos datos
async function retrainWeights() {
  const trainingData = await getManualCorrections({
    since: lastTraining,
    minSamples: 100
  });

  // Optimizar weights para maximizar F1-score
  const optimizedWeights = await optimizeWeights(trainingData);

  await updateScoringWeights(optimizedWeights);

  return {
    oldWeights: { amount: 0.60, date: 0.30, name: 0.10 },
    newWeights: { amount: 0.55, date: 0.35, name: 0.10 },
    improvement: '+5% accuracy'
  };
}
```

**Metrics Dashboard:**
- Accuracy before/after agent
- Precision/Recall curves
- Weights evolution over time
- Manual override rate (should decrease)

---

## 🤖 Agent 2: Anomaly Detection (v0.7)

### Purpose
Detectar transacciones sospechosas o fuera de patrón.

### How It Works

**Normal Pattern Learning:**
```javascript
// Por cada empresa, aprender su "normalidad"
const companyProfile = {
  companyId: 'abc-123',
  dailyTransactions: {
    mean: 15,
    stdDev: 3,
    max: 25
  },
  typicalAmounts: {
    median: 50000,
    p90: 150000,
    p99: 500000
  },
  typicalCounterparties: ['PARENT_CO', 'CHILD_CO_1', 'CHILD_CO_2'],
  typicalTiming: {
    daysOfWeek: [1, 2, 3, 4, 5], // weekdays
    hoursOfDay: [9, 10, 11, 14, 15, 16]
  }
};
```

**Anomaly Scoring:**
```javascript
function calculateAnomalyScore(transaction, profile) {
  let score = 0;

  // Amount anomaly
  if (transaction.amount > profile.typicalAmounts.p99) {
    score += 0.4; // 40% weight
  }

  // Timing anomaly
  if (isWeekend(transaction.date) || isNightTime(transaction.time)) {
    score += 0.2;
  }

  // Counterparty anomaly
  if (!profile.typicalCounterparties.includes(transaction.counterparty)) {
    score += 0.3;
  }

  // Frequency anomaly
  if (countToday > profile.dailyTransactions.mean + 3 * profile.dailyTransactions.stdDev) {
    score += 0.1;
  }

  return score; // 0-1 scale
}
```

**Alert System:**
```javascript
// Threshold: 0.7 = high suspicion
if (anomalyScore >= 0.7) {
  await createAlert({
    severity: 'HIGH',
    type: 'ANOMALY_DETECTED',
    transaction,
    reasons: [
      'Amount is 5x typical maximum',
      'Transaction at 3 AM (unusual hour)',
      'New counterparty not in history'
    ],
    recommendedAction: 'MANUAL_REVIEW'
  });
}
```

---

## 🤖 Agent 3: Cash Flow Prediction (v1.1)

### Purpose
Predecir necesidades de liquidez para cada empresa del holding.

### How It Works

**Time Series Model:**
```javascript
// Entrenar con histórico de flujos
const historicalData = {
  company: 'PAGADORA_1',
  cashFlows: [
    { date: '2024-01-01', inflow: 100000, outflow: 95000 },
    { date: '2024-01-02', inflow: 120000, outflow: 110000 },
    // ...
  ]
};

// Predecir próximos 7 días
const prediction = await predictCashFlow({
  companyId: 'PAGADORA_1',
  horizon: 7, // days
  features: [
    'historical_patterns',
    'day_of_week',
    'seasonality',
    'pending_invoices',
    'scheduled_disbursements'
  ]
});

// Result:
{
  predictions: [
    { date: '2024-12-05', expectedInflow: 105000, confidence: 0.85 },
    { date: '2024-12-06', expectedInflow: 98000, confidence: 0.82 },
    // ...
  ],
  alerts: [
    {
      date: '2024-12-08',
      issue: 'POTENTIAL_DEFICIT',
      amount: -15000,
      recommendation: 'Request transfer from parent company'
    }
  ]
}
```

---

## 🤖 Agent 4: Route Optimization (v1.2)

### Purpose
Optimizar rutas de transferencias para minimizar comisiones.

### How It Works

**Graph-Based Optimization:**
```javascript
// Modelar holding como grafo
const holdingGraph = {
  nodes: [
    { id: 'FACTORADORA', level: 0, commission: 0.03 },
    { id: 'INTERMEDIATE_A', level: 1, commission: 0.01 },
    { id: 'INTERMEDIATE_B', level: 2, commission: 0.005 },
    { id: 'PAGADORA', level: 3, commission: 0 }
  ],
  edges: [
    { from: 'FACTORADORA', to: 'INTERMEDIATE_A', cost: 0.03 },
    { from: 'INTERMEDIATE_A', to: 'INTERMEDIATE_B', cost: 0.01 },
    // ...
  ]
};

// Encontrar ruta óptima
function findOptimalRoute(from, to, amount) {
  // Dijkstra's algorithm con comisiones como peso
  const routes = getAllPossibleRoutes(from, to);

  const bestRoute = routes.reduce((best, route) => {
    const totalCost = route.hops.reduce((sum, hop) =>
      sum + (hop.commission * amount), 0
    );

    return totalCost < best.cost ? { route, cost: totalCost } : best;
  }, { route: null, cost: Infinity });

  return bestRoute;
}

// Sugerencia:
{
  from: 'FACTORADORA',
  to: 'PAGADORA_1',
  amount: 100000,
  optimalRoute: ['FACTORADORA', 'INTERMEDIATE_A', 'PAGADORA_1'],
  totalCommission: 4000, // vs 5000 por ruta default
  savings: 1000,
  reasoning: 'Skipping INTERMEDIATE_B saves 0.5% commission'
}
```

---

## 🤖 Agent 5: Financial Chatbot (v1.3)

### Purpose
Asistente conversacional para consultas financieras.

### How It Works

**LangChain + SQL Chain:**
```javascript
import { ChatOpenAI } from "langchain/chat_models/openai";
import { SQLDatabaseChain } from "langchain/chains/sql_db";

const chatbot = new ChatOpenAI({ temperature: 0 });
const chain = new SQLDatabaseChain({
  llm: chatbot,
  database: postgresDB
});

// Usuario pregunta:
"¿Cuánto hemos transferido a PAGADORA_1 este mes?"

// Agente genera SQL:
SELECT SUM(amount)
FROM intercompany_transfers
WHERE target_company_id = 'pagadora_1_id'
  AND transfer_date >= '2024-12-01'

// Responde:
"Se han transferido $1,250,000 MXN a PAGADORA_1 en diciembre 2024."
```

---

## 📊 Architecture for Agents

### Database Schema Addition

```sql
-- Nueva tabla para guardar decisiones
CREATE TABLE ai_training_data (
  id UUID PRIMARY KEY,
  agent_type VARCHAR(50), -- 'matching', 'anomaly', etc.
  input_features JSONB,
  model_prediction JSONB,
  human_feedback JSONB,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Índices para queries de training
CREATE INDEX idx_training_agent ON ai_training_data(agent_type);
CREATE INDEX idx_training_date ON ai_training_data(created_at);
```

### Service Layer

```javascript
// backend/services/aiAgentService.js
class AIAgentService {
  async logDecision(agentType, input, prediction, humanFeedback) {
    await db.query(`
      INSERT INTO ai_training_data (agent_type, input_features, model_prediction, human_feedback)
      VALUES ($1, $2, $3, $4)
    `, [agentType, input, prediction, humanFeedback]);
  }

  async getTrainingData(agentType, since) {
    return db.query(`
      SELECT * FROM ai_training_data
      WHERE agent_type = $1 AND created_at >= $2
    `, [agentType, since]);
  }

  async retrain(agentType) {
    const data = await this.getTrainingData(agentType, lastMonth);
    // Call ML training pipeline
    return await trainModel(agentType, data);
  }
}
```

---

## 🔧 Dependencies (Future)

```json
{
  "dependencies": {
    "@tensorflow/tfjs-node": "^4.15.0",
    "langchain": "^0.1.0",
    "openai": "^4.20.0",
    "ml-matrix": "^6.11.0"
  }
}
```

---

## 📈 Success Metrics

| Agent | Target Metric | Baseline | Target |
|-------|--------------|----------|--------|
| Smart Matching | Accuracy | 85% | 95%+ |
| Anomaly Detection | Detection Rate | N/A | 90%+ |
| Cash Flow Prediction | MAE | N/A | <10% |
| Route Optimization | Cost Reduction | 0% | 15%+ |
| Chatbot | User Satisfaction | N/A | 4.5/5 |

---

## 🚦 Rollout Plan

1. **v0.5:** Collect 3 months of data
2. **v0.6:** Deploy Smart Matching in "shadow mode" (runs but doesn't auto-decide)
3. **Review:** Compare agent vs rule-based for 1 month
4. **v0.6.1:** Enable agent in production if >90% accuracy
5. **Repeat for each subsequent agent**

---

**Maintained by:** Jorge + Antigravity AI
**Next Review:** After v0.5 completion
