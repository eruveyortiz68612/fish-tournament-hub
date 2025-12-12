// API Contracts - Shared TypeScript Types
// Used by both Backend and Frontend

// ========================================
// COMMON TYPES
// ========================================

export type UUID = string;

export type UserRole = 'admin' | 'treasury' | 'accountant' | 'auditor';

export type InvoiceStatus = 'pending' | 'paid' | 'cancelled';

export type DisbursementStatus = 'pending' | 'processing' | 'confirmed' | 'failed';

export type TransferDirection = 'up' | 'down';

// ========================================
// USER & AUTH
// ========================================

export interface User {
  id: UUID;
  email: string;
  name: string;
  role: UserRole;
  createdAt: Date;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  name: string;
  role: UserRole;
}

export interface AuthResponse {
  id: UUID;
  email: string;
  name: string;
  role: UserRole;
  token: string;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

// ========================================
// COMPANY & HIERARCHY
// ========================================

export interface BankAccount {
  bank: string;
  accountNumber: string;
  clabe: string;
}

export interface Company {
  id: UUID;
  name: string;
  rfc: string;
  legalName: string;
  companyLevel: number;
  levelName: string;
  parentCompanyId: UUID | null;
  path: string;
  bankAccounts: BankAccount[];
  active: boolean;
  createdAt: Date;
}

export interface CompanyTreeNode {
  company: Company;
  children: CompanyTreeNode[];
}

export interface CreateCompanyRequest {
  name: string;
  rfc: string;
  legalName: string;
  level: number;
  levelName: string;
  parentId: UUID | null;
  bankAccounts: BankAccount[];
}

export interface CompanyAncestor {
  id: UUID;
  name: string;
  level: number;
  depth: number;
}

// ========================================
// INVOICES
// ========================================

export interface Invoice {
  id: UUID;
  invoiceNumber: string;
  billerCompanyId: UUID;
  billableCompanyId: UUID;
  amount: number;
  serviceDescription: string;
  invoiceDate: Date;
  dueDate: Date;
  paymentStatus: InvoiceStatus;
  paymentDate: Date | null;
  relatedTransferId: UUID | null;
  createdAt: Date;
}

export interface CreateInvoiceRequest {
  billerCompanyId: UUID;
  billableCompanyId: UUID;
  amount: number;
  serviceDescription: string;
  invoiceDate: string;
  dueDate: string;
}

export interface MarkInvoicePaidRequest {
  paymentDate: string;
  relatedTransferId?: UUID;
}

export interface InvoiceWithCompanies extends Invoice {
  billerCompany: string;
  billableCompany: string;
}

// ========================================
// TRANSFERS
// ========================================

export interface Transfer {
  id: UUID;
  transactionNumber: string;
  sourceCompanyId: UUID;
  targetCompanyId: UUID;
  sourceLevel: number;
  targetLevel: number;
  transferDirection: TransferDirection;
  amount: number;
  commission: number;
  transferDate: Date;
  chainId: UUID | null;
  hopNumber: number | null;
  reconciled: boolean;
  createdAt: Date;
}

export interface CreateTransferRequest {
  sourceCompanyId: UUID;
  targetCompanyId: UUID;
  amount: number;
  transferDate: string;
  description?: string;
}

export interface CascadeTransferRequest {
  sourceCompanyId: UUID;
  amount: number;
  targetLevel?: number;
  targetCompanyId?: UUID;
}

export interface CascadeHop {
  hopNumber: number;
  from: string;
  to: string;
  amount: number;
  commission: number;
}

export interface CascadeTransferResponse {
  chainId: UUID;
  totalHops: number;
  transfers: CascadeHop[];
}

export interface TransferChain {
  chainId: UUID;
  totalAmount: number;
  totalCommission: number;
  transfers: Transfer[];
}

// ========================================
// BANK RECONCILIATION
// ========================================

export interface BankStatement {
  id: UUID;
  companyId: UUID;
  filePath: string;
  fileName: string;
  bankName: string;
  accountNumber: string;
  startDate: Date;
  endDate: Date;
  processed: boolean;
  createdAt: Date;
}

export interface BankDeposit {
  id: UUID;
  statementId: UUID;
  depositDate: Date;
  amount: number;
  description: string;
  counterpartyName: string;
  isIntercompany: boolean;
  matched: boolean;
  matchedVoucherId: UUID | null;
  confidence: number | null;
}

export interface UploadStatementRequest {
  companyId: UUID;
  bankName: string;
  // file: File (handled by multipart/form-data)
}

export interface UploadStatementResponse {
  statementId: UUID;
  fileName: string;
  depositsFound: number;
  status: string;
}

export interface AutoMatchRequest {
  statementId: UUID;
  threshold?: number;
}

export interface MatchResult {
  depositId: UUID;
  voucherId: UUID;
  confidence: number;
  autoMatched: boolean;
}

export interface AutoMatchResponse {
  totalDeposits: number;
  autoMatched: number;
  needsReview: number;
  matches: MatchResult[];
}

export interface ReconciliationStatus {
  companyId: UUID;
  pendingDeposits: number;
  matchedDeposits: number;
  lastStatement: Date | null;
}

// ========================================
// DISBURSEMENTS
// ========================================

export interface Employee {
  id: UUID;
  name: string;
  rfc: string;
  nss: string;
  curp: string;
  payerCompanyId: UUID;
  bankName: string;
  clabe: string;
  active: boolean;
}

export interface DisbursementItem {
  employeeId: UUID;
  amount: number;
  concept: string;
}

export interface Disbursement {
  id: UUID;
  payerCompanyId: UUID;
  totalAmount: number;
  disbursementDate: Date;
  status: DisbursementStatus;
  confirmationFile: string | null;
  createdAt: Date;
}

export interface CreateDisbursementRequest {
  payerCompanyId: UUID;
  employees: DisbursementItem[];
  disbursementDate: string;
}

// ========================================
// REPORTS
// ========================================

export interface LevelCashFlow {
  level: number;
  levelName: string;
  inflow: number;
  outflow: number;
  balance: number;
}

export interface CashFlowWaterfallResponse {
  period: string;
  levels: LevelCashFlow[];
}

export interface LevelBalance {
  level: number;
  companies: number;
  totalBalance: number;
}

export interface LevelsBalanceResponse {
  levels: LevelBalance[];
}

// ========================================
// ERROR RESPONSES
// ========================================

export interface APIError {
  error: string;
  details?: string;
}
