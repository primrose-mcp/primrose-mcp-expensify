/**
 * Expensify Entity Types
 *
 * Data structures for Expensify API entities.
 */

// =============================================================================
// Report States
// =============================================================================

export type ReportState = 'OPEN' | 'SUBMITTED' | 'APPROVED' | 'REIMBURSED' | 'ARCHIVED';

// =============================================================================
// Policy
// =============================================================================

export interface Policy {
  id: string;
  name: string;
  type: string;
  owner: string;
  outputCurrency?: string;
  role?: string;
}

export interface PolicyDetails {
  id: string;
  name: string;
  type: string;
  owner: string;
  outputCurrency?: string;
  categories?: Record<string, CategoryInfo>;
  tags?: Record<string, TagInfo>;
  reportFields?: ReportField[];
  employees?: Employee[];
  tax?: TaxInfo;
}

export interface CategoryInfo {
  enabled: boolean;
  glCode?: string;
  payrollCode?: string;
  commentHint?: string;
  areCommentsRequired?: boolean;
  maxExpenseAmount?: number;
}

export interface TagInfo {
  name: string;
  enabled: boolean;
  glCode?: string;
  tags?: Record<string, TagInfo>;
}

export interface ReportField {
  name: string;
  type: 'text' | 'dropdown' | 'date';
  values?: string[];
  externalID?: string;
}

export interface TaxInfo {
  name: string;
  ratesExternalID?: string;
  rates?: Record<string, TaxRate>;
}

export interface TaxRate {
  name: string;
  value: number;
  enabled: boolean;
}

// =============================================================================
// Employee
// =============================================================================

export interface Employee {
  email: string;
  role?: string;
  submitsTo?: string;
  approvesTo?: string;
  overLimitApprover?: string;
  isAdmin?: boolean;
  employeeID?: string;
  customField1?: string;
  customField2?: string;
}

export interface EmployeeUpdateInput {
  employeeEmail: string;
  managerEmail?: string;
  isAdmin?: boolean;
  policyID: string;
  employeeID?: string;
  approvalLimit?: number;
  overLimitApprover?: string;
  customField1?: string;
  customField2?: string;
}

// =============================================================================
// Report
// =============================================================================

export interface Report {
  reportID: string;
  reportName: string;
  submitter?: string;
  submitterEmail?: string;
  submitted?: string;
  status: ReportState;
  total: number;
  currency: string;
  policyID?: string;
  policyName?: string;
  created?: string;
  transactions?: Transaction[];
}

export interface ReportCreateInput {
  title: string;
  policyID?: string;
  employeeEmail: string;
}

// =============================================================================
// Transaction / Expense
// =============================================================================

export interface Transaction {
  transactionID: string;
  merchant: string;
  amount: number;
  currency: string;
  category?: string;
  tag?: string;
  billable?: boolean;
  reimbursable?: boolean;
  created: string;
  comment?: string;
  receiptURL?: string;
  externalID?: string;
  modifiedMerchant?: string;
  modifiedAmount?: number;
  modifiedCreated?: string;
}

export interface ExpenseCreateInput {
  employeeEmail: string;
  transactionList: TransactionInput[];
  policyID?: string;
}

export interface TransactionInput {
  merchant: string;
  amount: number;
  currency?: string;
  created: string;
  category?: string;
  tag?: string;
  billable?: boolean;
  reimbursable?: boolean;
  comment?: string;
  externalID?: string;
}

// =============================================================================
// Corporate Card
// =============================================================================

export interface DomainCard {
  cardID: string;
  bank: string;
  cardName: string;
  cardNumber: string;
  owner: string;
  scrapeMinDate?: string;
  lastImport?: string;
}

// =============================================================================
// Expense Rules
// =============================================================================

export interface ExpenseRule {
  ruleID: string;
  employeeEmail: string;
  tag?: string;
  billable?: boolean;
  applyWhen?: string;
}

export interface ExpenseRuleInput {
  employeeEmail: string;
  tag?: string;
  billable?: boolean;
  applyWhen?: 'tag' | 'category' | 'merchant';
  matchValue?: string;
}

// =============================================================================
// Export Related
// =============================================================================

export interface ExportFilters {
  startDate: string;
  endDate: string;
  policyIDList?: string[];
  reportIDList?: string[];
  reportState?: ReportState;
  markedAsExported?: string;
  employeeEmail?: string;
  limit?: number;
}

export interface ReconciliationFilters {
  startDate: string;
  endDate: string;
  domain?: string;
  feed?: string;
  reportedOnly?: boolean;
}

// =============================================================================
// Response Format
// =============================================================================

export type ResponseFormat = 'json' | 'markdown';
