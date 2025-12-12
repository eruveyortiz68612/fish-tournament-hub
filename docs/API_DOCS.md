# API Documentation - Treasury Holding System

**Version:** v0.1.0
**Base URL:** `http://localhost:3001/api`
**Authentication:** Bearer Token (JWT)

---

## 📝 General Info

### Authentication Header
```
Authorization: Bearer <jwt_token>
```

### Common Response Codes
- `200` - Success
- `201` - Created
- `400` - Bad Request (validation error)
- `401` - Unauthorized (missing/invalid token)
- `403` - Forbidden (insufficient permissions)
- `404` - Not Found
- `500` - Internal Server Error

### Error Response Format
```json
{
  "error": "Error message here",
  "details": "Optional detailed explanation"
}
```

---

## 🔐 Authentication Endpoints

### POST /auth/register
**Description:** Register new user
**Auth Required:** No
**Roles Allowed:** N/A

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "SecurePass123",
  "name": "John Doe",
  "role": "admin" | "treasury" | "accountant" | "auditor"
}
```

**Success Response (201):**
```json
{
  "id": "uuid",
  "email": "user@example.com",
  "name": "John Doe",
  "role": "admin",
  "token": "jwt_token_here"
}
```

**Validations:**
- Email must be valid format
- Password min 8 characters
- Role must be one of allowed roles

---

### POST /auth/login
**Description:** Login existing user
**Auth Required:** No

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "SecurePass123"
}
```

**Success Response (200):**
```json
{
  "id": "uuid",
  "email": "user@example.com",
  "name": "John Doe",
  "role": "admin",
  "token": "jwt_token_here"
}
```

---

### POST /auth/change-password
**Description:** Change user password
**Auth Required:** Yes

**Request Body:**
```json
{
  "currentPassword": "OldPass123",
  "newPassword": "NewSecurePass456"
}
```

**Success Response (200):**
```json
{
  "message": "Password updated successfully"
}
```

---

## 🏢 Hierarchy Endpoints

### GET /hierarchy/companies/tree
**Description:** Get complete company hierarchy tree
**Auth Required:** Yes
**Roles Allowed:** All authenticated

**Success Response (200):**
```json
{
  "company": {
    "id": "uuid",
    "name": "Factoradora Principal",
    "rfc": "FAC123456ABC",
    "level": 0,
    "levelName": "Factoradora",
    "parentId": null,
    "path": "/factoradora_id",
    "active": true
  },
  "children": [
    {
      "company": { /* nested company */ },
      "children": [ /* recursive */ ]
    }
  ]
}
```

---

### POST /hierarchy/companies
**Description:** Create new company
**Auth Required:** Yes
**Roles Allowed:** admin, treasury

**Request Body:**
```json
{
  "name": "Nueva Empresa",
  "rfc": "EMP123456XYZ",
  "legalName": "Nueva Empresa S.A. de C.V.",
  "level": 1,
  "levelName": "Intermediate",
  "parentId": "parent_company_uuid",
  "bankAccounts": [
    {
      "bank": "BBVA",
      "accountNumber": "0123456789",
      "clabe": "012180001234567890"
    }
  ]
}
```

**Success Response (201):**
```json
{
  "id": "uuid",
  "name": "Nueva Empresa",
  "path": "/parent_id/new_company_id",
  "created_at": "2024-12-04T10:00:00Z"
}
```

**Validations:**
- Name required, max 255 chars
- RFC required, valid format
- Level must be integer >= 0
- ParentId must exist (if not level 0)

---

### GET /hierarchy/companies/:id/ancestors
**Description:** Get all ancestor companies
**Auth Required:** Yes

**Success Response (200):**
```json
[
  {
    "id": "uuid",
    "name": "Factoradora",
    "level": 0,
    "depth": 2
  },
  {
    "id": "uuid",
    "name": "Intermediate A",
    "level": 1,
    "depth": 1
  }
]
```

---

### GET /hierarchy/companies/:id/descendants
**Description:** Get all descendant companies
**Auth Required:** Yes

**Query Params:**
- `maxDepth` (optional): Limit depth of descendants

**Success Response (200):**
```json
[
  {
    "id": "uuid",
    "name": "Child Company",
    "level": 2,
    "depth": 1
  }
]
```

---

## 💰 Invoice Endpoints

### POST /invoices
**Description:** Create inter-company invoice
**Auth Required:** Yes
**Roles Allowed:** admin, treasury, accountant

**Request Body:**
```json
{
  "billerCompanyId": "company_uuid",
  "billableCompanyId": "company_uuid",
  "amount": 10000.00,
  "serviceDescription": "Servicios de nómina",
  "invoiceDate": "2024-12-01",
  "dueDate": "2024-12-15"
}
```

**Success Response (201):**
```json
{
  "id": "uuid",
  "invoiceNumber": "INV-2024-0001",
  "amount": 10000.00,
  "status": "pending",
  "created_at": "2024-12-04T10:00:00Z"
}
```

**Validations:**
- Amount must be > 0
- Biller and Billable must be parent/child (direct relationship)
- Due date must be after invoice date

---

### GET /invoices/company/:id/payable
**Description:** Get invoices this company must pay
**Auth Required:** Yes

**Success Response (200):**
```json
[
  {
    "id": "uuid",
    "invoiceNumber": "INV-2024-0001",
    "billerCompany": "Parent Company",
    "amount": 10000.00,
    "dueDate": "2024-12-15",
    "status": "pending"
  }
]
```

---

### GET /invoices/company/:id/receivable
**Description:** Get invoices this company will receive
**Auth Required:** Yes

**Success Response (200):**
```json
[
  {
    "id": "uuid",
    "invoiceNumber": "INV-2024-0002",
    "billableCompany": "Child Company",
    "amount": 5000.00,
    "dueDate": "2024-12-20",
    "status": "pending"
  }
]
```

---

### POST /invoices/:id/mark-paid
**Description:** Mark invoice as paid
**Auth Required:** Yes
**Roles Allowed:** admin, treasury, accountant

**Request Body:**
```json
{
  "paymentDate": "2024-12-10",
  "relatedTransferId": "transfer_uuid" // optional
}
```

**Success Response (200):**
```json
{
  "id": "uuid",
  "status": "paid",
  "paymentDate": "2024-12-10"
}
```

---

## 💸 Transfer Endpoints

### POST /transfers
**Description:** Record inter-company transfer
**Auth Required:** Yes
**Roles Allowed:** admin, treasury

**Request Body:**
```json
{
  "sourceCompanyId": "company_uuid",
  "targetCompanyId": "company_uuid",
  "amount": 100000.00,
  "transferDate": "2024-12-04",
  "description": "Cascade payment"
}
```

**Success Response (201):**
```json
{
  "id": "uuid",
  "transactionNumber": "TRF-2024-0001",
  "amount": 100000.00,
  "reconciled": false
}
```

---

### POST /transfers/cascade
**Description:** Execute automatic cascade transfer
**Auth Required:** Yes
**Roles Allowed:** admin, treasury

**Request Body:**
```json
{
  "sourceCompanyId": "factoradora_uuid",
  "amount": 100000.00,
  "targetLevel": 3 // or targetCompanyId
}
```

**Success Response (201):**
```json
{
  "chainId": "uuid",
  "totalHops": 3,
  "transfers": [
    {
      "hopNumber": 1,
      "from": "Factoradora",
      "to": "Intermediate A",
      "amount": 97000.00,
      "commission": 3000.00
    },
    {
      "hopNumber": 2,
      "from": "Intermediate A",
      "to": "Intermediate B"amount": 96030.00,
      "commission": 970.00
    }
  ]
}
```

---

### GET /transfers/chain/:chainId
**Description:** Get all transfers in a cascade chain
**Auth Required:** Yes

**Success Response (200):**
```json
{
  "chainId": "uuid",
  "totalAmount": 100000.00,
  "totalCommission": 4485.00,
  "transfers": [ /* array of transfers */ ]
}
```

---

## 🏦 Reconciliation Endpoints

### POST /reconciliation/upload-statement
**Description:** Upload bank statement file
**Auth Required:** Yes
**Roles Allowed:** admin, treasury

**Request:**
- Content-Type: multipart/form-data
- file: PDF, Excel, or CSV

**Request Body:**
```
form-data:
  companyId: "company_uuid"
  bankName: "BBVA"
  file: <binary>
```

**Success Response (201):**
```json
{
  "statementId": "uuid",
  "fileName": "statement_202412.xlsx",
  "depositsFound": 15,
  "status": "pending_processing"
}
```

---

### POST /reconciliation/process/:statementId
**Description:** Process uploaded statement
**Auth Required:** Yes

**Success Response (200):**
```json
{
  "statementId": "uuid",
  "depositsExtracted": 15,
  "status": "processed"
}
```

---

### POST /reconciliation/auto-match
**Description:** Run automatic matching algorithm
**Auth Required:** Yes

**Request Body:**
```json
{
  "statementId": "uuid",
  "threshold": 0.85 // optional, default 0.85
}
```

**Success Response (200):**
```json
{
  "totalDeposits": 15,
  "autoMatched": 12,
  "needsReview": 3,
  "matches": [
    {
      "depositId": "uuid",
      "voucherId": "uuid",
      "confidence": 0.92,
      "autoMatched": true
    }
  ]
}
```

---

### GET /reconciliation/status/:companyId
**Description:** Get reconciliation status for company
**Auth Required:** Yes

**Success Response (200):**
```json
{
  "companyId": "uuid",
  "pendingDeposits": 3,
  "matchedDeposits": 45,
  "lastStatement": "2024-12-01"
}
```

---

## 📊 Reports Endpoints

### GET /reports/cash-flow-waterfall
**Description:** Cash flow waterfall report
**Auth Required:** Yes
**Roles Allowed:** admin, treasury, auditor

**Query Params:**
- `startDate`: ISO date
- `endDate`: ISO date

**Success Response (200):**
```json
{
  "period": "2024-12-01 to 2024-12-31",
  "levels": [
    {
      "level": 0,
      "levelName": "Factoradora",
      "inflow": 1000000.00,
      "outflow": 970000.00,
      "balance": 30000.00
    }
  ]
}
```

---

### GET /reports/levels-balance
**Description:** Balance by hierarchy level
**Auth Required:** Yes

**Success Response (200):**
```json
{
  "levels": [
    {
      "level": 0,
      "companies": 1,
      "totalBalance": 30000.00
    }
  ]
}
```

---

## 📦 Disbursement Endpoints

### POST /disbursements
**Description:** Create employee disbursement
**Auth Required:** Yes
**Roles Allowed:** admin, treasury

**Request Body:**
```json
{
  "payerCompanyId": "pagadora_uuid",
  "employees": [
    {
      "employeeId": "employee_uuid",
      "amount": 5000.00,
      "concept": "Loan disbursement"
    }
  ],
  "disbursementDate": "2024-12-05"
}
```

**Success Response (201):**
```json
{
  "id": "uuid",
  "totalAmount": 50000.00,
  "employeeCount": 10,
  "status": "pending"
}
```

---

### POST /disbursements/:id/upload-confirmation
**Description:** Upload bank confirmation of disbursement
**Auth Required:** Yes

**Request:**
- Content-Type: multipart/form-data

**Success Response (200):**
```json
{
  "id": "uuid",
  "status": "confirmed",
  "confirmationFile": "https://..."
}
```

---

**Last Updated:** 2024-12-04
**Maintained by:** Development Team
