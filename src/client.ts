/**
 * Expensify Integration Server API Client
 *
 * Implements the full Expensify Integration Server API.
 * Reference: https://integrations.expensify.com/Integration-Server/doc/
 *
 * MULTI-TENANT: Credentials are passed per-request via TenantCredentials.
 */

import type {
  CategoryInfo,
  DomainCard,
  Employee,
  EmployeeUpdateInput,
  ExpenseCreateInput,
  ExpenseRuleInput,
  ExportFilters,
  Policy,
  PolicyDetails,
  ReconciliationFilters,
  ReportField,
  ReportState,
  TagInfo,
  Transaction,
} from './types/entities.js';
import type { TenantCredentials } from './types/env.js';
import { ApiError, AuthenticationError, RateLimitError } from './utils/errors.js';

// =============================================================================
// Configuration
// =============================================================================

const API_BASE_URL = 'https://integrations.expensify.com/Integration-Server/ExpensifyIntegrations';

// =============================================================================
// Client Interface
// =============================================================================

export interface ExpensifyClient {
  // Connection
  testConnection(): Promise<{ connected: boolean; message: string }>;

  // Policy Operations
  getPolicyList(adminOnly?: boolean): Promise<Policy[]>;
  getPolicy(
    policyId: string,
    fields?: ('categories' | 'tags' | 'reportFields' | 'employees' | 'tax')[]
  ): Promise<PolicyDetails>;
  createPolicy(name: string, plan: 'team' | 'corporate'): Promise<{ policyID: string }>;
  updatePolicyCategories(
    policyId: string,
    categories: Record<string, Partial<CategoryInfo>>
  ): Promise<{ success: boolean }>;
  updatePolicyTags(policyId: string, tags: Record<string, Partial<TagInfo>>): Promise<{ success: boolean }>;
  updatePolicyReportFields(
    policyId: string,
    reportFields: ReportField[]
  ): Promise<{ success: boolean }>;

  // Employee Operations
  getEmployees(policyId: string): Promise<Employee[]>;
  updateEmployee(input: EmployeeUpdateInput): Promise<{ success: boolean }>;
  addEmployeeToPolicy(
    policyId: string,
    employeeEmail: string,
    role?: string
  ): Promise<{ success: boolean }>;
  removeEmployeeFromPolicy(policyId: string, employeeEmail: string): Promise<{ success: boolean }>;

  // Report Operations
  exportReports(filters: ExportFilters): Promise<{
    reports: Array<{
      reportID: string;
      reportName: string;
      submitterEmail: string;
      submitted: string;
      status: ReportState;
      total: number;
      currency: string;
      transactions: Transaction[];
    }>;
  }>;
  createReport(params: {
    title: string;
    policyID?: string;
    employeeEmail: string;
  }): Promise<{ reportID: string }>;
  updateReportStatus(
    reportIdOrFilters: string | { startDate: string; endDate: string; policyID?: string },
    status: 'APPROVED' | 'REIMBURSED'
  ): Promise<{ success: boolean }>;
  markReportsAsExported(
    reportIds: string[],
    exportLabel: string
  ): Promise<{ success: boolean }>;
  downloadReportPdf(reportIds: string[]): Promise<{ pdfData: string }>;

  // Expense/Transaction Operations
  createExpense(params: ExpenseCreateInput): Promise<{ transactionID: string }>;
  getCategories(policyId: string): Promise<
    Array<{
      name: string;
      enabled: boolean;
      glCode?: string;
    }>
  >;
  getTags(policyId: string): Promise<
    Array<{
      name: string;
      enabled: boolean;
      glCode?: string;
    }>
  >;

  // Expense Rules
  createExpenseRule(policyId: string, rule: ExpenseRuleInput): Promise<{ success: boolean }>;
  updateExpenseRule(
    policyId: string,
    ruleId: string,
    rule: Partial<ExpenseRuleInput>
  ): Promise<{ success: boolean }>;

  // Corporate Cards
  getDomainCards(domain: string): Promise<DomainCard[]>;

  // Reconciliation
  exportReconciliation(
    filters: ReconciliationFilters
  ): Promise<{ reconciliationData: string }>;

  // Tag Approvers
  updateTagApprover(
    policyId: string,
    tagName: string,
    approverEmail: string | null
  ): Promise<{ success: boolean }>;
}

// =============================================================================
// API Response Types
// =============================================================================

interface ExpensifyResponse {
  responseCode?: number;
  responseMessage?: string;
}

interface PolicyListResponse extends ExpensifyResponse {
  policyList: Array<{
    id: string;
    name: string;
    type: string;
    owner: string;
    outputCurrency?: string;
    role?: string;
  }>;
}

interface PolicyResponse extends ExpensifyResponse {
  policy?: {
    id: string;
    name: string;
    type: string;
    owner: string;
    outputCurrency?: string;
    categories?: Record<string, CategoryInfo>;
    tags?: Record<string, TagInfo>;
    reportFields?: ReportField[];
    employees?: Employee[];
    tax?: {
      name: string;
      ratesExternalID?: string;
      rates?: Record<string, { name: string; value: number; enabled: boolean }>;
    };
  };
}

interface CreateResponse extends ExpensifyResponse {
  transactionID?: string;
  reportID?: string;
  policyID?: string;
}

interface DomainCardsResponse extends ExpensifyResponse {
  cardList: Array<{
    cardID: string;
    bank: string;
    cardName: string;
    cardNumber: string;
    owner: string;
    scrapeMinDate?: string;
    lastImport?: string;
  }>;
}

// =============================================================================
// Client Implementation
// =============================================================================

class ExpensifyClientImpl implements ExpensifyClient {
  private credentials: TenantCredentials;

  constructor(credentials: TenantCredentials) {
    this.credentials = credentials;
  }

  // ===========================================================================
  // Request Helper
  // ===========================================================================

  private async request<T>(
    jobType: string,
    inputSettings: Record<string, unknown>,
    additionalParams?: Record<string, unknown>
  ): Promise<T> {
    const requestJobDescription = {
      type: jobType,
      credentials: {
        partnerUserID: this.credentials.partnerUserId,
        partnerUserSecret: this.credentials.partnerUserSecret,
      },
      inputSettings,
      ...additionalParams,
    };

    const formData = new URLSearchParams();
    formData.set('requestJobDescription', JSON.stringify(requestJobDescription));

    const response = await fetch(API_BASE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: formData.toString(),
    });

    // Handle rate limiting
    if (response.status === 429) {
      const retryAfter = response.headers.get('Retry-After');
      throw new RateLimitError(
        'Expensify rate limit exceeded (max 5 requests per 10 seconds)',
        retryAfter ? Number.parseInt(retryAfter, 10) : 10
      );
    }

    // Handle authentication errors
    if (response.status === 401 || response.status === 403) {
      throw new AuthenticationError(
        'Expensify authentication failed. Check your partnerUserID and partnerUserSecret.'
      );
    }

    if (!response.ok) {
      const errorBody = await response.text();
      throw new ApiError(`Expensify API error: ${response.status} - ${errorBody}`, response.status);
    }

    const text = await response.text();

    // Expensify returns JSON or raw text depending on the request type
    try {
      const json = JSON.parse(text);
      // Check for error response
      if (json.responseCode && json.responseCode !== 200) {
        throw new ApiError(
          json.responseMessage || `Expensify error: ${json.responseCode}`,
          json.responseCode
        );
      }
      return json as T;
    } catch (e) {
      if (e instanceof ApiError) throw e;
      // Return raw text for file exports
      return text as unknown as T;
    }
  }

  // ===========================================================================
  // Connection
  // ===========================================================================

  async testConnection(): Promise<{ connected: boolean; message: string }> {
    try {
      await this.getPolicyList();
      return { connected: true, message: 'Successfully connected to Expensify' };
    } catch (error) {
      return {
        connected: false,
        message: error instanceof Error ? error.message : 'Connection failed',
      };
    }
  }

  // ===========================================================================
  // Policy Operations
  // ===========================================================================

  async getPolicyList(adminOnly = false): Promise<Policy[]> {
    const response = await this.request<PolicyListResponse>('get', {
      type: 'policyList',
      adminOnly,
    });
    return response.policyList || [];
  }

  async getPolicy(
    policyId: string,
    fields?: ('categories' | 'tags' | 'reportFields' | 'employees' | 'tax')[]
  ): Promise<PolicyDetails> {
    const response = await this.request<PolicyResponse>('get', {
      type: 'policy',
      policyID: policyId,
      fields: fields || ['categories', 'tags', 'reportFields', 'employees', 'tax'],
    });

    if (!response.policy) {
      throw new ApiError(`Policy ${policyId} not found`, 404);
    }

    return {
      id: response.policy.id,
      name: response.policy.name,
      type: response.policy.type,
      owner: response.policy.owner,
      outputCurrency: response.policy.outputCurrency,
      categories: response.policy.categories,
      tags: response.policy.tags,
      reportFields: response.policy.reportFields,
      employees: response.policy.employees,
      tax: response.policy.tax,
    };
  }

  async createPolicy(name: string, plan: 'team' | 'corporate'): Promise<{ policyID: string }> {
    const response = await this.request<CreateResponse>('create', {
      type: 'policy',
      policyName: name,
      plan,
    });
    return { policyID: response.policyID || '' };
  }

  async updatePolicyCategories(
    policyId: string,
    categories: Record<string, Partial<CategoryInfo>>
  ): Promise<{ success: boolean }> {
    await this.request('update', {
      type: 'categories',
      policyID: policyId,
      categories,
    });
    return { success: true };
  }

  async updatePolicyTags(
    policyId: string,
    tags: Record<string, Partial<TagInfo>>
  ): Promise<{ success: boolean }> {
    await this.request('update', {
      type: 'tags',
      policyID: policyId,
      tags,
    });
    return { success: true };
  }

  async updatePolicyReportFields(
    policyId: string,
    reportFields: ReportField[]
  ): Promise<{ success: boolean }> {
    await this.request('update', {
      type: 'reportFields',
      policyID: policyId,
      reportFields,
    });
    return { success: true };
  }

  // ===========================================================================
  // Employee Operations
  // ===========================================================================

  async getEmployees(policyId: string): Promise<Employee[]> {
    const policy = await this.getPolicy(policyId, ['employees']);
    return policy.employees || [];
  }

  async updateEmployee(input: EmployeeUpdateInput): Promise<{ success: boolean }> {
    await this.request('update', {
      type: 'employees',
      policyID: input.policyID,
      employees: [
        {
          employeeEmail: input.employeeEmail,
          managerEmail: input.managerEmail,
          isAdmin: input.isAdmin,
          employeeID: input.employeeID,
          approvalLimit: input.approvalLimit,
          overLimitApprover: input.overLimitApprover,
          customField1: input.customField1,
          customField2: input.customField2,
        },
      ],
    });
    return { success: true };
  }

  async addEmployeeToPolicy(
    policyId: string,
    employeeEmail: string,
    role?: string
  ): Promise<{ success: boolean }> {
    await this.request('update', {
      type: 'employees',
      policyID: policyId,
      employees: [
        {
          employeeEmail,
          role: role || 'user',
        },
      ],
    });
    return { success: true };
  }

  async removeEmployeeFromPolicy(
    policyId: string,
    employeeEmail: string
  ): Promise<{ success: boolean }> {
    await this.request('update', {
      type: 'employees',
      policyID: policyId,
      employees: [
        {
          employeeEmail,
          role: 'remove',
        },
      ],
    });
    return { success: true };
  }

  // ===========================================================================
  // Report Operations
  // ===========================================================================

  async exportReports(filters: ExportFilters): Promise<{
    reports: Array<{
      reportID: string;
      reportName: string;
      submitterEmail: string;
      submitted: string;
      status: ReportState;
      total: number;
      currency: string;
      transactions: Transaction[];
    }>;
  }> {
    // Use FreeMarker template for structured export
    const template = `[<#list reports as report>{"reportID":"\${report.reportID}","reportName":"<#if report.reportName??>\${report.reportName?json_string}<#else></#if>","submitterEmail":"<#if report.submitterEmail??>\${report.submitterEmail}<#else></#if>","submitted":"<#if report.submitted??>\${report.submitted}<#else></#if>","status":"\${report.status}","total":\${report.total},"currency":"\${report.currency}","transactions":[<#list report.transactionList as tx>{"transactionID":"\${tx.transactionID}","merchant":"<#if tx.merchant??>\${tx.merchant?json_string}<#else></#if>","amount":\${tx.amount},"currency":"\${tx.currency}","category":"<#if tx.category??>\${tx.category?json_string}<#else></#if>","tag":"<#if tx.tag??>\${tx.tag?json_string}<#else></#if>","billable":\${tx.billable?string('true','false')},"reimbursable":\${tx.reimbursable?string('true','false')},"created":"\${tx.created}","comment":"<#if tx.comment??>\${tx.comment?json_string}<#else></#if>"}<#if tx_has_next>,</#if></#list>]}<#if report_has_next>,</#if></#list>]`;

    const inputSettings: Record<string, unknown> = {
      type: 'combinedReportData',
      filters: {
        startDate: filters.startDate,
        endDate: filters.endDate,
        ...(filters.policyIDList && { policyIDList: filters.policyIDList }),
        ...(filters.reportIDList && { reportIDList: filters.reportIDList }),
        ...(filters.reportState && { reportState: filters.reportState }),
        ...(filters.markedAsExported && { markedAsExported: filters.markedAsExported }),
        ...(filters.employeeEmail && { employeeEmail: filters.employeeEmail }),
        ...(filters.limit && { limit: filters.limit.toString() }),
      },
      template,
    };

    const response = await this.request<string>('file', inputSettings, {
      outputSettings: { fileExtension: 'json' },
    });

    try {
      const reports = JSON.parse(response);
      return { reports };
    } catch {
      // If template fails, return empty
      return { reports: [] };
    }
  }

  async createReport(params: {
    title: string;
    policyID?: string;
    employeeEmail: string;
  }): Promise<{ reportID: string }> {
    const response = await this.request<CreateResponse>('create', {
      type: 'report',
      employeeEmail: params.employeeEmail,
      report: {
        title: params.title,
        policyID: params.policyID,
      },
    });
    return { reportID: response.reportID || '' };
  }

  async updateReportStatus(
    reportIdOrFilters: string | { startDate: string; endDate: string; policyID?: string },
    status: 'APPROVED' | 'REIMBURSED'
  ): Promise<{ success: boolean }> {
    const inputSettings: Record<string, unknown> = {
      type: 'reportStatus',
      status,
    };

    if (typeof reportIdOrFilters === 'string') {
      inputSettings.reportIDList = [reportIdOrFilters];
    } else {
      inputSettings.filters = {
        startDate: reportIdOrFilters.startDate,
        endDate: reportIdOrFilters.endDate,
        ...(reportIdOrFilters.policyID && { policyID: reportIdOrFilters.policyID }),
      };
    }

    await this.request('update', inputSettings);
    return { success: true };
  }

  async markReportsAsExported(
    reportIds: string[],
    exportLabel: string
  ): Promise<{ success: boolean }> {
    await this.request('update', {
      type: 'markedAsExported',
      reportIDList: reportIds,
      markedAsExported: exportLabel,
    });
    return { success: true };
  }

  async downloadReportPdf(reportIds: string[]): Promise<{ pdfData: string }> {
    const response = await this.request<string>('file', {
      type: 'pdf',
      reportIDList: reportIds,
    });
    return { pdfData: response };
  }

  // ===========================================================================
  // Expense/Transaction Operations
  // ===========================================================================

  async createExpense(params: ExpenseCreateInput): Promise<{ transactionID: string }> {
    const transactions = params.transactionList.map((tx) => ({
      merchant: tx.merchant,
      amount: Math.round(tx.amount * 100), // Convert to cents
      currency: tx.currency || 'USD',
      created: tx.created,
      category: tx.category,
      tag: tx.tag,
      billable: tx.billable ?? false,
      reimbursable: tx.reimbursable ?? true,
      comment: tx.comment,
      externalID: tx.externalID,
    }));

    const response = await this.request<CreateResponse>('create', {
      type: 'expense',
      employeeEmail: params.employeeEmail,
      transactionList: transactions,
      ...(params.policyID && { policyID: params.policyID }),
    });

    return { transactionID: response.transactionID || '' };
  }

  async getCategories(
    policyId: string
  ): Promise<Array<{ name: string; enabled: boolean; glCode?: string }>> {
    const policy = await this.getPolicy(policyId, ['categories']);
    if (!policy.categories) return [];

    return Object.entries(policy.categories).map(([name, cat]) => ({
      name,
      enabled: cat.enabled,
      glCode: cat.glCode,
    }));
  }

  async getTags(
    policyId: string
  ): Promise<Array<{ name: string; enabled: boolean; glCode?: string }>> {
    const policy = await this.getPolicy(policyId, ['tags']);
    if (!policy.tags) return [];

    const result: Array<{ name: string; enabled: boolean; glCode?: string }> = [];

    const flattenTags = (tags: Record<string, TagInfo>, prefix = '') => {
      for (const [name, tag] of Object.entries(tags)) {
        const fullName = prefix ? `${prefix}:${name}` : name;
        result.push({
          name: fullName,
          enabled: tag.enabled,
          glCode: tag.glCode,
        });
        if (tag.tags) {
          flattenTags(tag.tags, fullName);
        }
      }
    };

    flattenTags(policy.tags);
    return result;
  }

  // ===========================================================================
  // Expense Rules
  // ===========================================================================

  async createExpenseRule(
    policyId: string,
    rule: ExpenseRuleInput
  ): Promise<{ success: boolean }> {
    await this.request('create', {
      type: 'expenseRules',
      policyID: policyId,
      rules: [rule],
    });
    return { success: true };
  }

  async updateExpenseRule(
    policyId: string,
    ruleId: string,
    rule: Partial<ExpenseRuleInput>
  ): Promise<{ success: boolean }> {
    await this.request('update', {
      type: 'expenseRules',
      policyID: policyId,
      rules: [{ ruleID: ruleId, ...rule }],
    });
    return { success: true };
  }

  // ===========================================================================
  // Corporate Cards
  // ===========================================================================

  async getDomainCards(domain: string): Promise<DomainCard[]> {
    const response = await this.request<DomainCardsResponse>('get', {
      type: 'domainCardList',
      domain,
    });
    return response.cardList || [];
  }

  // ===========================================================================
  // Reconciliation
  // ===========================================================================

  async exportReconciliation(
    filters: ReconciliationFilters
  ): Promise<{ reconciliationData: string }> {
    const response = await this.request<string>('reconciliation', {
      type: 'domain',
      credentials: {
        partnerUserID: this.credentials.partnerUserId,
        partnerUserSecret: this.credentials.partnerUserSecret,
      },
      startDate: filters.startDate,
      endDate: filters.endDate,
      ...(filters.domain && { domain: filters.domain }),
      ...(filters.feed && { feed: filters.feed }),
      ...(filters.reportedOnly !== undefined && { reportedOnly: filters.reportedOnly }),
    });
    return { reconciliationData: response };
  }

  // ===========================================================================
  // Tag Approvers
  // ===========================================================================

  async updateTagApprover(
    policyId: string,
    tagName: string,
    approverEmail: string | null
  ): Promise<{ success: boolean }> {
    await this.request('update', {
      type: 'tagApprovers',
      policyID: policyId,
      tags: {
        [tagName]: {
          approver: approverEmail,
        },
      },
    });
    return { success: true };
  }
}

// =============================================================================
// Factory Function
// =============================================================================

/**
 * Create an Expensify client instance with tenant-specific credentials.
 */
export function createExpensifyClient(credentials: TenantCredentials): ExpensifyClient {
  return new ExpensifyClientImpl(credentials);
}
