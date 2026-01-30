/**
 * Response Formatting Utilities for Expensify MCP Server
 */

import type {
  DomainCard,
  Employee,
  Policy,
  Report,
  ResponseFormat,
  Transaction,
} from '../types/entities.js';
import { ApiError, formatErrorForLogging } from './errors.js';

/**
 * MCP tool response type
 */
export interface ToolResponse {
  [key: string]: unknown;
  content: Array<{ type: 'text'; text: string }>;
  isError?: boolean;
}

/**
 * Format a successful response
 */
export function formatResponse(
  data: unknown,
  format: ResponseFormat,
  entityType: string
): ToolResponse {
  if (format === 'markdown') {
    return {
      content: [{ type: 'text', text: formatAsMarkdown(data, entityType) }],
    };
  }
  return {
    content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
  };
}

/**
 * Format an error response
 */
export function formatErrorResponse(error: unknown): ToolResponse {
  const errorInfo = formatErrorForLogging(error);

  let message: string;
  if (error instanceof ApiError) {
    message = `Error: ${error.message}`;
    if (error.retryable) {
      message += ' (retryable)';
    }
  } else if (error instanceof Error) {
    message = `Error: ${error.message}`;
  } else {
    message = `Error: ${String(error)}`;
  }

  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify({ error: message, details: errorInfo }, null, 2),
      },
    ],
    isError: true,
  };
}

/**
 * Format data as Markdown
 */
function formatAsMarkdown(data: unknown, entityType: string): string {
  if (Array.isArray(data)) {
    return formatArrayAsMarkdown(data, entityType);
  }

  if (typeof data === 'object' && data !== null) {
    return formatObjectAsMarkdown(data as Record<string, unknown>, entityType);
  }

  return String(data);
}

/**
 * Format an array as Markdown
 */
function formatArrayAsMarkdown(data: unknown[], entityType: string): string {
  if (data.length === 0) {
    return `## ${capitalize(entityType)}\n\n_No items found._`;
  }

  const lines: string[] = [];
  lines.push(`## ${capitalize(entityType)}`);
  lines.push('');
  lines.push(`**Count:** ${data.length}`);
  lines.push('');

  switch (entityType) {
    case 'policies':
      lines.push(formatPoliciesTable(data as Policy[]));
      break;
    case 'reports':
      lines.push(formatReportsTable(data as Report[]));
      break;
    case 'transactions':
    case 'expenses':
      lines.push(formatTransactionsTable(data as Transaction[]));
      break;
    case 'employees':
      lines.push(formatEmployeesTable(data as Employee[]));
      break;
    case 'cards':
      lines.push(formatCardsTable(data as DomainCard[]));
      break;
    default:
      lines.push(formatGenericTable(data));
  }

  return lines.join('\n');
}

/**
 * Format policies as Markdown table
 */
function formatPoliciesTable(policies: Policy[]): string {
  const lines: string[] = [];
  lines.push('| ID | Name | Type | Owner |');
  lines.push('|---|---|---|---|');

  for (const policy of policies) {
    lines.push(`| ${policy.id} | ${policy.name} | ${policy.type} | ${policy.owner} |`);
  }

  return lines.join('\n');
}

/**
 * Format reports as Markdown table
 */
function formatReportsTable(reports: Report[]): string {
  const lines: string[] = [];
  lines.push('| Report ID | Name | Status | Total | Submitter |');
  lines.push('|---|---|---|---|---|');

  for (const report of reports) {
    const total = `${report.currency} ${(report.total / 100).toFixed(2)}`;
    lines.push(
      `| ${report.reportID} | ${report.reportName} | ${report.status} | ${total} | ${report.submitterEmail || '-'} |`
    );
  }

  return lines.join('\n');
}

/**
 * Format transactions/expenses as Markdown table
 */
function formatTransactionsTable(transactions: Transaction[]): string {
  const lines: string[] = [];
  lines.push('| ID | Merchant | Amount | Category | Date |');
  lines.push('|---|---|---|---|---|');

  for (const tx of transactions) {
    const amount = `${tx.currency} ${(tx.amount / 100).toFixed(2)}`;
    lines.push(
      `| ${tx.transactionID} | ${tx.merchant} | ${amount} | ${tx.category || '-'} | ${tx.created} |`
    );
  }

  return lines.join('\n');
}

/**
 * Format employees as Markdown table
 */
function formatEmployeesTable(employees: Employee[]): string {
  const lines: string[] = [];
  lines.push('| Email | Role | Submits To | Approves To |');
  lines.push('|---|---|---|---|');

  for (const emp of employees) {
    lines.push(
      `| ${emp.email} | ${emp.role || '-'} | ${emp.submitsTo || '-'} | ${emp.approvesTo || '-'} |`
    );
  }

  return lines.join('\n');
}

/**
 * Format corporate cards as Markdown table
 */
function formatCardsTable(cards: DomainCard[]): string {
  const lines: string[] = [];
  lines.push('| Card ID | Bank | Card Number | Owner |');
  lines.push('|---|---|---|---|');

  for (const card of cards) {
    lines.push(`| ${card.cardID} | ${card.bank} | ${card.cardNumber} | ${card.owner} |`);
  }

  return lines.join('\n');
}

/**
 * Format a generic array as Markdown table
 */
function formatGenericTable(items: unknown[]): string {
  if (items.length === 0) return '_No items_';

  const first = items[0] as Record<string, unknown>;
  const keys = Object.keys(first).slice(0, 5);

  const lines: string[] = [];
  lines.push(`| ${keys.join(' | ')} |`);
  lines.push(`|${keys.map(() => '---').join('|')}|`);

  for (const item of items) {
    const record = item as Record<string, unknown>;
    const values = keys.map((k) => String(record[k] ?? '-'));
    lines.push(`| ${values.join(' | ')} |`);
  }

  return lines.join('\n');
}

/**
 * Format a single object as Markdown
 */
function formatObjectAsMarkdown(data: Record<string, unknown>, entityType: string): string {
  const lines: string[] = [];
  lines.push(`## ${capitalize(entityType.replace(/s$/, ''))}`);
  lines.push('');

  for (const [key, value] of Object.entries(data)) {
    if (value === null || value === undefined) continue;

    if (typeof value === 'object') {
      lines.push(`**${formatKey(key)}:**`);
      lines.push('```json');
      lines.push(JSON.stringify(value, null, 2));
      lines.push('```');
    } else {
      lines.push(`**${formatKey(key)}:** ${value}`);
    }
  }

  return lines.join('\n');
}

/**
 * Capitalize first letter
 */
function capitalize(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

/**
 * Format a key for display (camelCase to Title Case)
 */
function formatKey(key: string): string {
  return key
    .replace(/([A-Z])/g, ' $1')
    .replace(/^./, (str) => str.toUpperCase())
    .trim();
}
