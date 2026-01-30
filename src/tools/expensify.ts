/**
 * Expensify Tools
 *
 * MCP tools for Expensify expense management operations.
 * All tools are prefixed with 'expensify_'.
 */

import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { ExpensifyClient } from '../client.js';
import type { CategoryInfo, ReportState, TagInfo } from '../types/entities.js';
import { formatErrorResponse, formatResponse } from '../utils/formatters.js';

/**
 * Register all Expensify tools
 */
export function registerExpensifyTools(server: McpServer, client: ExpensifyClient): void {
  // ===========================================================================
  // Policy Tools
  // ===========================================================================

  server.tool(
    'expensify_get_policies',
    `Get list of policies accessible to the authenticated user.

Returns all policies the partner has access to, including policy ID, name, type, and owner.

Args:
  - adminOnly: If true, only return policies where user is admin (default: false)
  - format: Response format ('json' or 'markdown')

Returns:
  List of policies with their details.`,
    {
      adminOnly: z.boolean().default(false).describe('Only return policies where user is admin'),
      format: z.enum(['json', 'markdown']).default('json').describe('Response format'),
    },
    async ({ adminOnly, format }) => {
      try {
        const policies = await client.getPolicyList(adminOnly);
        return formatResponse(policies, format, 'policies');
      } catch (error) {
        return formatErrorResponse(error);
      }
    }
  );

  server.tool(
    'expensify_get_policy',
    `Get detailed information about a specific policy.

Returns policy details including categories, tags, report fields, employees, and tax configuration.

Args:
  - policyId: The policy ID
  - fields: Which fields to retrieve (categories, tags, reportFields, employees, tax)
  - format: Response format

Returns:
  Detailed policy information.`,
    {
      policyId: z.string().describe('Policy ID'),
      fields: z
        .array(z.enum(['categories', 'tags', 'reportFields', 'employees', 'tax']))
        .optional()
        .describe('Fields to retrieve'),
      format: z.enum(['json', 'markdown']).default('json'),
    },
    async ({ policyId, fields, format }) => {
      try {
        const policy = await client.getPolicy(policyId, fields);
        return formatResponse(policy, format, 'policy');
      } catch (error) {
        return formatErrorResponse(error);
      }
    }
  );

  server.tool(
    'expensify_create_policy',
    `Create a new expense policy.

Args:
  - name: Name of the new policy
  - plan: Policy plan type ('team' or 'corporate')

Returns:
  The created policy ID.`,
    {
      name: z.string().describe('Policy name'),
      plan: z.enum(['team', 'corporate']).describe('Policy plan type'),
    },
    async ({ name, plan }) => {
      try {
        const result = await client.createPolicy(name, plan);
        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify({ success: true, message: 'Policy created', policyID: result.policyID }, null, 2),
            },
          ],
        };
      } catch (error) {
        return formatErrorResponse(error);
      }
    }
  );

  server.tool(
    'expensify_update_categories',
    `Update expense categories for a policy.

Allows enabling/disabling categories and setting GL codes.

Args:
  - policyId: Policy ID
  - categories: JSON string of category settings (e.g., {"Travel": {"enabled": true, "glCode": "1001"}})

Returns:
  Success confirmation.`,
    {
      policyId: z.string().describe('Policy ID'),
      categoriesJson: z.string().describe('JSON string of categories to update'),
    },
    async ({ policyId, categoriesJson }) => {
      try {
        const categories = JSON.parse(categoriesJson) as Record<string, Partial<CategoryInfo>>;
        await client.updatePolicyCategories(policyId, categories);
        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify({ success: true, message: 'Categories updated' }, null, 2),
            },
          ],
        };
      } catch (error) {
        return formatErrorResponse(error);
      }
    }
  );

  server.tool(
    'expensify_update_tags',
    `Update expense tags for a policy.

Allows managing multi-level tag hierarchies.

Args:
  - policyId: Policy ID
  - tagsJson: JSON string of tag settings

Returns:
  Success confirmation.`,
    {
      policyId: z.string().describe('Policy ID'),
      tagsJson: z.string().describe('JSON string of tags to update'),
    },
    async ({ policyId, tagsJson }) => {
      try {
        const tags = JSON.parse(tagsJson) as Record<string, Partial<TagInfo>>;
        await client.updatePolicyTags(policyId, tags);
        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify({ success: true, message: 'Tags updated' }, null, 2),
            },
          ],
        };
      } catch (error) {
        return formatErrorResponse(error);
      }
    }
  );

  server.tool(
    'expensify_update_report_fields',
    `Update custom report fields for a policy.

Allows adding text, dropdown, or date fields to reports.

Args:
  - policyId: Policy ID
  - reportFieldsJson: JSON string of field definitions

Returns:
  Success confirmation.`,
    {
      policyId: z.string().describe('Policy ID'),
      reportFieldsJson: z.string().describe('JSON string of report fields'),
    },
    async ({ policyId, reportFieldsJson }) => {
      try {
        const reportFields = JSON.parse(reportFieldsJson) as Array<{
          name: string;
          type: 'text' | 'dropdown' | 'date';
          values?: string[];
          externalID?: string;
        }>;
        await client.updatePolicyReportFields(policyId, reportFields);
        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify({ success: true, message: 'Report fields updated' }, null, 2),
            },
          ],
        };
      } catch (error) {
        return formatErrorResponse(error);
      }
    }
  );

  // ===========================================================================
  // Employee Tools
  // ===========================================================================

  server.tool(
    'expensify_get_employees',
    `Get employees for a policy.

Returns list of employees with their roles and reporting structure.

Args:
  - policyId: Policy ID
  - format: Response format

Returns:
  List of employees.`,
    {
      policyId: z.string().describe('Policy ID'),
      format: z.enum(['json', 'markdown']).default('json'),
    },
    async ({ policyId, format }) => {
      try {
        const employees = await client.getEmployees(policyId);
        return formatResponse(employees, format, 'employees');
      } catch (error) {
        return formatErrorResponse(error);
      }
    }
  );

  server.tool(
    'expensify_update_employee',
    `Update employee settings in a policy.

Args:
  - policyId: Policy ID
  - employeeEmail: Employee email
  - managerEmail: Manager's email
  - isAdmin: Whether employee is admin
  - employeeID: External employee ID
  - approvalLimit: Approval limit amount
  - overLimitApprover: Approver for over-limit expenses

Returns:
  Success confirmation.`,
    {
      policyId: z.string().describe('Policy ID'),
      employeeEmail: z.string().describe('Employee email'),
      managerEmail: z.string().optional().describe("Manager's email"),
      isAdmin: z.boolean().optional().describe('Whether employee is admin'),
      employeeID: z.string().optional().describe('External employee ID'),
      approvalLimit: z.number().optional().describe('Approval limit amount'),
      overLimitApprover: z.string().optional().describe('Over-limit approver email'),
    },
    async ({ policyId, employeeEmail, managerEmail, isAdmin, employeeID, approvalLimit, overLimitApprover }) => {
      try {
        await client.updateEmployee({
          policyID: policyId,
          employeeEmail,
          managerEmail,
          isAdmin,
          employeeID,
          approvalLimit,
          overLimitApprover,
        });
        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify({ success: true, message: 'Employee updated' }, null, 2),
            },
          ],
        };
      } catch (error) {
        return formatErrorResponse(error);
      }
    }
  );

  server.tool(
    'expensify_add_employee',
    `Add an employee to a policy.

Args:
  - policyId: Policy ID
  - employeeEmail: Employee email to add
  - role: Employee role (default: 'user')

Returns:
  Success confirmation.`,
    {
      policyId: z.string().describe('Policy ID'),
      employeeEmail: z.string().describe('Employee email'),
      role: z.string().optional().describe('Employee role'),
    },
    async ({ policyId, employeeEmail, role }) => {
      try {
        await client.addEmployeeToPolicy(policyId, employeeEmail, role);
        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify({ success: true, message: 'Employee added to policy' }, null, 2),
            },
          ],
        };
      } catch (error) {
        return formatErrorResponse(error);
      }
    }
  );

  server.tool(
    'expensify_remove_employee',
    `Remove an employee from a policy.

Args:
  - policyId: Policy ID
  - employeeEmail: Employee email to remove

Returns:
  Success confirmation.`,
    {
      policyId: z.string().describe('Policy ID'),
      employeeEmail: z.string().describe('Employee email'),
    },
    async ({ policyId, employeeEmail }) => {
      try {
        await client.removeEmployeeFromPolicy(policyId, employeeEmail);
        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify({ success: true, message: 'Employee removed from policy' }, null, 2),
            },
          ],
        };
      } catch (error) {
        return formatErrorResponse(error);
      }
    }
  );

  // ===========================================================================
  // Report Tools
  // ===========================================================================

  server.tool(
    'expensify_export_reports',
    `Export expense reports with their transactions.

Returns reports matching the specified filters with full transaction details.

Args:
  - startDate: Start date (YYYY-MM-DD)
  - endDate: End date (YYYY-MM-DD)
  - policyId: Filter by policy ID
  - reportState: Filter by report state (OPEN, SUBMITTED, APPROVED, REIMBURSED, ARCHIVED)
  - employeeEmail: Filter by submitter email
  - limit: Maximum number of reports
  - format: Response format

Returns:
  List of reports with their transactions.`,
    {
      startDate: z.string().describe('Start date (YYYY-MM-DD)'),
      endDate: z.string().describe('End date (YYYY-MM-DD)'),
      policyId: z.string().optional().describe('Filter by policy ID'),
      reportState: z
        .enum(['OPEN', 'SUBMITTED', 'APPROVED', 'REIMBURSED', 'ARCHIVED'])
        .optional()
        .describe('Filter by report state'),
      employeeEmail: z.string().optional().describe('Filter by submitter email'),
      limit: z.number().int().min(1).max(100).optional().describe('Maximum reports to return'),
      format: z.enum(['json', 'markdown']).default('json'),
    },
    async ({ startDate, endDate, policyId, reportState, employeeEmail, limit, format }) => {
      try {
        const result = await client.exportReports({
          startDate,
          endDate,
          policyIDList: policyId ? [policyId] : undefined,
          reportState: reportState as ReportState | undefined,
          employeeEmail,
          limit,
        });
        return formatResponse(result.reports, format, 'reports');
      } catch (error) {
        return formatErrorResponse(error);
      }
    }
  );

  server.tool(
    'expensify_create_report',
    `Create a new expense report.

Args:
  - title: Report title
  - employeeEmail: Employee email who owns the report
  - policyId: Policy ID (optional)

Returns:
  The created report ID.`,
    {
      title: z.string().describe('Report title'),
      employeeEmail: z.string().describe('Employee email'),
      policyId: z.string().optional().describe('Policy ID'),
    },
    async ({ title, employeeEmail, policyId }) => {
      try {
        const result = await client.createReport({
          title,
          employeeEmail,
          policyID: policyId,
        });
        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify({ success: true, message: 'Report created', reportID: result.reportID }, null, 2),
            },
          ],
        };
      } catch (error) {
        return formatErrorResponse(error);
      }
    }
  );

  server.tool(
    'expensify_update_report_status',
    `Update the status of expense reports.

Can update by report ID or by date range filter.

Args:
  - reportId: Single report ID to update (or use date filters)
  - startDate: Filter by start date (YYYY-MM-DD)
  - endDate: Filter by end date (YYYY-MM-DD)
  - policyId: Filter by policy
  - status: New status (APPROVED or REIMBURSED)

Returns:
  Success confirmation.`,
    {
      reportId: z.string().optional().describe('Report ID to update'),
      startDate: z.string().optional().describe('Filter by start date'),
      endDate: z.string().optional().describe('Filter by end date'),
      policyId: z.string().optional().describe('Filter by policy'),
      status: z.enum(['APPROVED', 'REIMBURSED']).describe('New status'),
    },
    async ({ reportId, startDate, endDate, policyId, status }) => {
      try {
        if (reportId) {
          await client.updateReportStatus(reportId, status);
        } else if (startDate && endDate) {
          await client.updateReportStatus(
            { startDate, endDate, policyID: policyId },
            status
          );
        } else {
          return formatErrorResponse(new Error('Either reportId or date range (startDate/endDate) is required'));
        }
        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify({ success: true, message: `Report(s) marked as ${status}` }, null, 2),
            },
          ],
        };
      } catch (error) {
        return formatErrorResponse(error);
      }
    }
  );

  server.tool(
    'expensify_mark_exported',
    `Mark reports as exported with a label.

Used to track which reports have been exported to external systems.

Args:
  - reportIds: Comma-separated report IDs to mark
  - exportLabel: Label to apply

Returns:
  Success confirmation.`,
    {
      reportIds: z.string().describe('Comma-separated report IDs to mark'),
      exportLabel: z.string().describe('Export label to apply'),
    },
    async ({ reportIds, exportLabel }) => {
      try {
        const ids = reportIds.split(',').map((id) => id.trim());
        await client.markReportsAsExported(ids, exportLabel);
        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify({ success: true, message: 'Reports marked as exported' }, null, 2),
            },
          ],
        };
      } catch (error) {
        return formatErrorResponse(error);
      }
    }
  );

  server.tool(
    'expensify_download_report_pdf',
    `Download expense reports as PDF.

Returns base64-encoded PDF data for the specified reports.

Args:
  - reportIds: Comma-separated report IDs to download

Returns:
  Base64-encoded PDF data.`,
    {
      reportIds: z.string().describe('Comma-separated report IDs to download'),
    },
    async ({ reportIds }) => {
      try {
        const ids = reportIds.split(',').map((id) => id.trim());
        const result = await client.downloadReportPdf(ids);
        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify(
                { success: true, message: 'PDF generated', pdfDataLength: result.pdfData.length },
                null,
                2
              ),
            },
          ],
        };
      } catch (error) {
        return formatErrorResponse(error);
      }
    }
  );

  // ===========================================================================
  // Expense/Transaction Tools
  // ===========================================================================

  server.tool(
    'expensify_create_expense',
    `Create one or more expenses.

Expenses are created in the user's default unreported report or assigned policy.

Args:
  - employeeEmail: Employee email who owns the expenses
  - expensesJson: JSON array of expense objects with: merchant, amount, currency, created, category, tag, billable, reimbursable, comment, externalID
  - policyId: Policy ID to associate expenses with

Returns:
  Created transaction ID(s).`,
    {
      employeeEmail: z.string().describe('Employee email'),
      expensesJson: z.string().describe('JSON array of expense objects'),
      policyId: z.string().optional().describe('Policy ID'),
    },
    async ({ employeeEmail, expensesJson, policyId }) => {
      try {
        const expenses = JSON.parse(expensesJson) as Array<{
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
        }>;
        const result = await client.createExpense({
          employeeEmail,
          transactionList: expenses,
          policyID: policyId,
        });
        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify({ success: true, message: 'Expense(s) created', transactionID: result.transactionID }, null, 2),
            },
          ],
        };
      } catch (error) {
        return formatErrorResponse(error);
      }
    }
  );

  server.tool(
    'expensify_get_categories',
    `Get expense categories for a policy.

Returns all categories with their enabled status and GL codes.

Args:
  - policyId: Policy ID
  - format: Response format

Returns:
  List of categories.`,
    {
      policyId: z.string().describe('Policy ID'),
      format: z.enum(['json', 'markdown']).default('json'),
    },
    async ({ policyId, format }) => {
      try {
        const categories = await client.getCategories(policyId);
        return formatResponse(categories, format, 'categories');
      } catch (error) {
        return formatErrorResponse(error);
      }
    }
  );

  server.tool(
    'expensify_get_tags',
    `Get expense tags for a policy.

Returns all tags including multi-level tag hierarchies.

Args:
  - policyId: Policy ID
  - format: Response format

Returns:
  List of tags.`,
    {
      policyId: z.string().describe('Policy ID'),
      format: z.enum(['json', 'markdown']).default('json'),
    },
    async ({ policyId, format }) => {
      try {
        const tags = await client.getTags(policyId);
        return formatResponse(tags, format, 'tags');
      } catch (error) {
        return formatErrorResponse(error);
      }
    }
  );

  // ===========================================================================
  // Expense Rules Tools
  // ===========================================================================

  server.tool(
    'expensify_create_expense_rule',
    `Create an expense rule for automatic tag/billable assignment.

Args:
  - policyId: Policy ID
  - employeeEmail: Employee the rule applies to
  - tag: Tag to automatically apply
  - billable: Automatic billable status
  - applyWhen: When to apply the rule (tag, category, or merchant)
  - matchValue: Value to match for the rule

Returns:
  Success confirmation.`,
    {
      policyId: z.string().describe('Policy ID'),
      employeeEmail: z.string().describe('Employee email'),
      tag: z.string().optional().describe('Tag to apply'),
      billable: z.boolean().optional().describe('Billable status to set'),
      applyWhen: z.enum(['tag', 'category', 'merchant']).optional().describe('When to apply rule'),
      matchValue: z.string().optional().describe('Value to match'),
    },
    async ({ policyId, employeeEmail, tag, billable, applyWhen, matchValue }) => {
      try {
        await client.createExpenseRule(policyId, {
          employeeEmail,
          tag,
          billable,
          applyWhen,
          matchValue,
        });
        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify({ success: true, message: 'Expense rule created' }, null, 2),
            },
          ],
        };
      } catch (error) {
        return formatErrorResponse(error);
      }
    }
  );

  // ===========================================================================
  // Corporate Card Tools
  // ===========================================================================

  server.tool(
    'expensify_get_domain_cards',
    `Get corporate cards for a domain.

Returns list of corporate card assignments with card details and owners.

Args:
  - domain: Domain name
  - format: Response format

Returns:
  List of corporate cards.`,
    {
      domain: z.string().describe('Domain name'),
      format: z.enum(['json', 'markdown']).default('json'),
    },
    async ({ domain, format }) => {
      try {
        const cards = await client.getDomainCards(domain);
        return formatResponse(cards, format, 'cards');
      } catch (error) {
        return formatErrorResponse(error);
      }
    }
  );

  // ===========================================================================
  // Reconciliation Tools
  // ===========================================================================

  server.tool(
    'expensify_export_reconciliation',
    `Export card transaction reconciliation data.

Exports corporate card transaction data for reconciliation.

Args:
  - startDate: Start date (YYYY-MM-DD)
  - endDate: End date (YYYY-MM-DD)
  - domain: Domain to export
  - feed: Specific card feed name (or exports all)
  - reportedOnly: Only include reported transactions

Returns:
  Reconciliation data.`,
    {
      startDate: z.string().describe('Start date (YYYY-MM-DD)'),
      endDate: z.string().describe('End date (YYYY-MM-DD)'),
      domain: z.string().optional().describe('Domain name'),
      feed: z.string().optional().describe('Card feed name'),
      reportedOnly: z.boolean().optional().describe('Only reported transactions'),
    },
    async ({ startDate, endDate, domain, feed, reportedOnly }) => {
      try {
        const result = await client.exportReconciliation({
          startDate,
          endDate,
          domain,
          feed,
          reportedOnly,
        });
        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify({ success: true, data: result.reconciliationData }, null, 2),
            },
          ],
        };
      } catch (error) {
        return formatErrorResponse(error);
      }
    }
  );

  // ===========================================================================
  // Tag Approver Tools
  // ===========================================================================

  server.tool(
    'expensify_update_tag_approver',
    `Set or clear an approver for a specific tag.

Routes expenses with this tag to the specified approver.

Args:
  - policyId: Policy ID
  - tagName: Tag name
  - approverEmail: Approver email (empty string to clear)

Returns:
  Success confirmation.`,
    {
      policyId: z.string().describe('Policy ID'),
      tagName: z.string().describe('Tag name'),
      approverEmail: z.string().describe('Approver email (empty string to clear)'),
    },
    async ({ policyId, tagName, approverEmail }) => {
      try {
        await client.updateTagApprover(policyId, tagName, approverEmail || null);
        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify({ success: true, message: 'Tag approver updated' }, null, 2),
            },
          ],
        };
      } catch (error) {
        return formatErrorResponse(error);
      }
    }
  );
}
