# Architecture - Treasury Holding System

**Last Updated:** 2024-12-03
**Version:** 0.1.0-alpha

---

## 🏗️ System Overview

Treasury Holding System is designed to manage financial operations across a multi-level corporate holding structure (5+ tiers) with cascading money flow and inter-company relationships.

### Key Principles

1. **Hierarchical by Design** - Everything is based on company hierarchy
2. **Materialized Path** - Efficient queries for descendants/ancestors
3. **Event-Driven Cascades** - Transfers flow down automatically
4. **Consolidated Views** - Roll-up from all levels

---

## 📐 Architecture Diagram

```
┌─────────────────────────────────────────────────────────┐
│                     FRONTEND (Next.js 14)                │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌─────────┐ │
│  │Dashboard │  │Hierarchy │  │ Invoices │  │ Reports │ │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘  └────┬────┘ │
│       └──────────────┴─────────────┴──────────────┘     │
│                         │ HTTP/JSON                      │
└─────────────────────────┼─────────────────────────────────┘
                          │
┌─────────────────────────┼─────────────────────────────────┐
│                    BACKEND (Node.js + Express)            │
│  ┌──────────────────────┴──────────────────────────────┐ │
│  │              API Routes Layer                        │ │
│  │  /auth  /hierarchy  /invoices  /transfers  /reports │ │
│  └──────────────────┬───────────────────────────────────┘ │
│                     │                                      │
│  ┌──────────────────┴───────────────────────────────────┐ │
│  │          Business Logic / Services Layer             │ │
│  │  hierarchyService | invoiceService | transferService │ │
│  │  matchingService  | cascadeEngine  | reportService   │ │
│  └──────────────────┬───────────────────────────────────┘ │
│                     │                                      │
│  ┌──────────────────┴───────────────────────────────────┐ │
│  │              Database Access Layer (pg)              │ │
│  └──────────────────┬───────────────────────────────────┘ │
└─────────────────────┼───────────────────────────────────┘
                      │
┌─────────────────────┼───────────────────────────────────┐
│              DATABASE (PostgreSQL 15)                    │
│  ┌────────────────┐  ┌─────────────────┐                │
│  │   companies    │  │company_hierarchy│                │
│  │   (9 tables)   │  │ (relationships) │                │
│  └────────────────┘  └─────────────────┘                │
└──────────────────────────────────────────────────────────┘
```

---

## 🗃️ Data Flow

### 1. Money Flow Down (Cliente → Empleados)

```
External Client Payment ($100K)
    ↓
Factoradora (receives $100K, takes 3% commission)
    ↓ transfers $97K
Intermediate A (receives $97K, takes 1% commission)
    ↓ transfers $96.03K
Intermediate B (receives $96.03K, takes 0.5% commission)
    ↓ transfers $95.5K
Pagadora (receives $95.5K)
    ↓ disperses to
Employees (loan disbursements)
```

### 2. Invoicing Flow Up (Pagadora → Cliente)

```
Pagadora generates invoice → Intermediate B
Intermediate B generates invoice → Intermediate A
Intermediate A generates invoice → Factoradora
Factoradora generates invoice → External Client
```

---

## 🔑 Key Technical Decisions

### Materialized Path for Hierarchy

**Decision:** Use materialized path pattern instead of Adjacency List

**Reason:**
- O(1) queries for descendants (`WHERE path LIKE '/parent_id%'`)
- Simple PostgreSQL text operations
- No recursion needed
- Trade-off: Updates costlier (acceptable: hierarchy changes infrequently)

**Implementation:**
```sql
companies.path = '/factoradora_id/intermediate_a_id/intermediate_b_id'
```

### Separation of Invoices vs Transfers

**Decision:** Separate tables for `intercompany_invoices` and `intercompany_transfers`

**Reason:**
- Invoice = Accounting obligation (puede no coincidir con pago)
- Transfer = Actual bank movement
- Can exist independently
- Optional link via `related_transfer_id`

### Chain Tracking for Cascade Transfers

**Decision:** Add `chain_id` and `hop_number` to transfers

**Reason:**
- Track multi-hop money flow
- Reversal capability (rollback entire chain)
- Debugging broken cascades
- Reporting efficiency metrics

---

## 📦 Module Breakdown

### 1. Hierarchy Module
- **Purpose:** Manage company structure
- **Key Functions:** buildTree(), validateMove(), getAncestors()
- **Critical:** No cycles allowed

### 2. Invoicing Module
- **Purpose:** Inter-company billing
- **Key Functions:** generateInvoice(), markPaid(), consolidatedReport()
- **Business Rule:** Only invoice to direct parent/child

### 3. Transfers Module
- **Purpose:** Track bank movements
- **Key Functions:** executeCascade(), buildChain(), reconcile()
- **Critical:** Cascade atomicity (all or nothing)

### 4. Reconciliation Module
- **Purpose:** Match bank deposits to vouchers/transfers
- **Key Functions:** auto Match(), calculateScore(), manualReview()
- **Algorithm:** Fuzzy matching (natural lib: Levenshtein + Metaphone)

### 5. Reports Module
- **Purpose:** Consolidated views
- **Key Functions:** cashFlowWaterfall(), levelsBalance()
- **Critical:** Performance (caching strategy needed)

---

## 🔐 Security Architecture

### Authentication
- **Method:** JWT tokens
- **Expiration:** 7 days
- **Storage:** HttpOnly cookies (frontend) / localStorage (demo)

### Authorization
- **Method:** Role-Based Access Control (RBAC)
- **Roles:** admin, treasury, accountant, auditor
- **Implementation:** Middleware chain (authenticateToken → authorizeRoles)

### Data Protection
- **Passwords:** bcrypt (10 rounds)
- **SQL:** Parameterized queries (no string concat)
- **File uploads:** Type + size validation
- **CORS:** Whitelist origins only

---

## ⚡ Performance Considerations

### Database Indexes
```sql
CREATE INDEX idx_companies_path ON companies(path);
CREATE INDEX idx_companies_parent ON companies(parent_company_id);
CREATE INDEX idx_transfers_chain ON intercompany_transfers(chain_id);
CREATE INDEX idx_deposits_company ON bank_deposits(company_id, deposit_date);
```

### Caching Strategy (Future)
- Company hierarchy tree (changes infrequently)
- Consolidated reports (refresh every 5 min)
- User permissions (session duration)

---

## 🚀 Deployment Architecture

### Development
```
Docker Compose:
- PostgreSQL container
- Backend (hot reload)
- Frontend (Next.js dev server)
```

### Production (Future)
```
- Frontend: Vercel / Netlify
- Backend: Railway / Render
- Database: Supabase / Railway PostgreSQL
- Files: Cloudinary
```

---

**Architects:** Jorge + Antigravity AI
**Date:** 2024-12-03
