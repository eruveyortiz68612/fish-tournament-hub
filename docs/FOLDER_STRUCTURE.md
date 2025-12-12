# Folder Structure - Treasury Holding System

## 📁 Backend Structure

```
backend/
├── config/
│   └── db.js                    # PostgreSQL connection pool
├── middleware/
│   └── auth.js                  # authenticateToken, authorizeRoles
├── routes/
│   ├── auth.js                  # POST /register, /login, /change-password
│   ├── hierarchy.js             # GET /companies/tree, POST /companies, etc.
│   ├── invoices.js              # Invoice CRUD + mark-paid
│   ├── transfers.js             # Transfers + cascade
│   ├── reconciliation.js        # Upload + auto-match
│   ├── disbursements.js         # Disbursement processing
│   └── reports.js               # Cash flow waterfall, levels balance
├── services/
│   ├── hierarchyService.js      # Business logic for hierarchy
│   ├── invoiceService.js        # Invoice generation, payment tracking
│   ├── transferService.js       # Transfer recording
│   ├── matchingService.js       # Auto-matching algorithm
│   ├── disbursementService.js   # Disbursement logic
│   └── reportService.js         # Report generation
├── utils/
│   ├── cascadeEngine.js         # Cascade transfer logic
│   ├── fuzzyMatcher.js          # Levenshtein + Metaphone (natural)
│   └── statementParser.js       # Parse Excel/CSV bank statements
├── migrations/
│   ├── 001_initial_schema.sql
│   ├── 002_company_hierarchy.sql
│   ├── 003_intercompany_invoicing.sql
│   ├── 004_transfers_cascade.sql
│   ├── 005_bank_reconciliation.sql
│   ├── 006_disbursements.sql
│   ├── 007_indexes_optimization.sql
│   └── run.js                   # Migration runner
├── uploads/                     # Local file storage (Docker volume)
├── server.js                    # Express app entry point
└── package.json
```

## 📁 Frontend Structure

```
frontend/
├── app/
│   ├── login/
│   │   └── page.tsx             # Login page
│   ├── dashboard/
│   │   ├── layout.tsx           # Dashboard layout (sidebar, header)
│   │   ├── hierarchy/
│   │   │   └── page.tsx         # Company tree visualization
│   │   ├── invoices/
│   │   │   └── page.tsx         # Invoices dashboard
│   │   ├── transfers/
│   │   │   └── page.tsx         # Transfers + cascade viewer
│   │   ├── reconciliation/
│   │   │   └── page.tsx         # Bank reconciliation
│   │   ├── disbursements/
│   │   │   └── page.tsx         # Disbursements
│   │   └── reports/
│   │       └── page.tsx         # Reports dashboard
│   └── layout.tsx               # Root layout
├── components/
│   ├── ui/
│   │   ├── Button.tsx
│   │   ├── Input.tsx
│   │   ├── Card.tsx
│   │   ├── Modal.tsx
│   │   └── Loader.tsx
│   ├── hierarchy/
│   │   ├── CompanyTree.tsx      # Tree visualization component
│   │   ├── CompanyForm.tsx      # Create/edit company
│   │   └── MoveCompanyModal.tsx
│   ├── invoices/
│   │   ├── InvoiceForm.tsx
│   │   ├── InvoiceList.tsx
│   │   └── PayableReceivableTable.tsx
│   ├── transfers/
│   │   ├── TransferForm.tsx
│   │   ├── CascadeViewer.tsx    # Visualize cascade chain
│   │   └── ChainVisualization.tsx
│   ├── reconciliation/
│   │   ├── UploadStatement.tsx
│   │   ├── MatchingReview.tsx   # Review auto-matches
│   │   └── ManualMatchModal.tsx
│   ├── disbursements/
│   │   ├── DisbursementForm.tsx
│   │   └── DisbursementList.tsx
│   └── charts/
│       ├── CashFlowWaterfall.tsx # Recharts waterfall
│       └── LevelsBalance.tsx     # Recharts bar chart
├── lib/
│   └── axios.ts                  # Axios instance with token interceptor
├── types/
│   └── (api-contracts.ts copied from root /types)
└── package.json
```

## 📁 Root Level

```
treasury-holding-system/
├── backend/                      # Backend API
├── frontend/                     # Next.js frontend
├── types/
│   └── api-contracts.ts          # Shared TypeScript interfaces
├── docs/                         # Documentation
│   ├── API_DOCS.md
│   ├── ARCHITECTURE.md
│   ├── AI_AGENTS_STRATEGY.md
│   ├── ANTIGRAVITY_AGENTS_STRATEGY.md
│   ├── DEPLOYMENT_CHECKLIST.md
│   ├── CRISIS_PROTOCOL.md
│   └── WORKFLOW_GUIDE.md
├── .ai-rules.md
├── .gitignore
├── CHANGELOG.md
├── docker-compose.yml
├── README.md
└── task.md
```

## 🎯 Conventions

### File Naming
- **Backend**: camelCase (`hierarchyService.js`)
- **Frontend Components**: PascalCase (`CompanyTree.tsx`)
- **Frontend Pages**: lowercase (`page.tsx`)
- **Utilities**: camelCase (`fuzzyMatcher.js`)

### Function Naming
- **Services**: descriptive verbs (`generateInvoice`, `executeCascade`)
- **React Components**: PascalCase (`CompanyTree`)
- **Utilities**: camelCase (`calculateScore`)

### Directory Purpose
- `routes/`: Express route handlers (thin, delegate to services)
- `services/`: Business logic (fat, reusable)
- `utils/`: Pure functions, helpers
- `components/`: Reusable React components
- `app/`: Next.js pages using App Router

---

**This structure is designed for Antigravity Agents parallel development.**
Each agent knows exactly where to put files.
