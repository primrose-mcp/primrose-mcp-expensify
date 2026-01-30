# Expensify MCP Server

[![Primrose MCP](https://img.shields.io/badge/Primrose-MCP-blue)](https://primrose.dev/mcp/expensify)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

A Model Context Protocol (MCP) server for Expensify expense management. Manage expense policies, reports, employees, categories, and automate expense workflows through a standardized interface.

## Features

- **Policy Management** - Create and configure expense policies
- **Category Management** - Manage expense categories and GL codes
- **Tag Management** - Configure multi-level tag hierarchies
- **Report Field Customization** - Add custom fields to expense reports
- **Employee Management** - Add, update, and remove policy employees
- **Report Processing** - Export, create, and update expense reports
- **Expense Creation** - Create and categorize expenses
- **Expense Rules** - Automate expense categorization
- **Corporate Card Management** - Track corporate card assignments
- **Reconciliation** - Export card transaction data
- **Tag Approvers** - Configure tag-based approval routing

## Quick Start

The recommended way to use this MCP server is through the [Primrose SDK](https://www.npmjs.com/package/primrose-mcp):

```bash
npm install primrose-mcp
```

```typescript
import { PrimroseClient } from 'primrose-mcp';

const client = new PrimroseClient({
  service: 'expensify',
  headers: {
    'X-Expensify-Partner-User-ID': 'your-partner-user-id',
    'X-Expensify-Partner-User-Secret': 'your-partner-user-secret'
  }
});

// List policies
const policies = await client.call('expensify_get_policies', {
  adminOnly: false,
  format: 'json'
});
```

## Manual Installation

If you prefer to run the MCP server directly:

```bash
# Clone the repository
git clone https://github.com/primrose-ai/primrose-mcp-expensify.git
cd primrose-mcp-expensify

# Install dependencies
npm install

# Build the project
npm run build

# Start the server
npm start
```

## Configuration

### Required Headers

| Header | Description |
|--------|-------------|
| `X-Expensify-Partner-User-ID` | Your Expensify partner user ID |
| `X-Expensify-Partner-User-Secret` | Your Expensify partner user secret |

### Getting Your Partner Credentials

1. Contact Expensify to become an integration partner
2. Receive your Partner User ID and Secret
3. Use these credentials in the required headers

## Available Tools

### Policy Tools
- `expensify_get_policies` - List accessible policies
- `expensify_get_policy` - Get detailed policy information
- `expensify_create_policy` - Create a new expense policy
- `expensify_update_categories` - Update expense categories
- `expensify_update_tags` - Update expense tags
- `expensify_update_report_fields` - Update custom report fields

### Employee Tools
- `expensify_get_employees` - List policy employees
- `expensify_update_employee` - Update employee settings
- `expensify_add_employee` - Add employee to policy
- `expensify_remove_employee` - Remove employee from policy

### Report Tools
- `expensify_export_reports` - Export expense reports with transactions
- `expensify_create_report` - Create a new expense report
- `expensify_update_report_status` - Update report status (APPROVED/REIMBURSED)
- `expensify_mark_exported` - Mark reports as exported with label
- `expensify_download_report_pdf` - Download reports as PDF

### Expense Tools
- `expensify_create_expense` - Create one or more expenses
- `expensify_get_categories` - Get expense categories for a policy
- `expensify_get_tags` - Get expense tags for a policy

### Expense Rules Tools
- `expensify_create_expense_rule` - Create automatic categorization rule

### Corporate Card Tools
- `expensify_get_domain_cards` - Get corporate cards for a domain

### Reconciliation Tools
- `expensify_export_reconciliation` - Export card transaction reconciliation data

### Tag Approver Tools
- `expensify_update_tag_approver` - Set or clear approver for a tag

## Development

```bash
# Run in development mode with hot reload
npm run dev

# Run tests
npm test

# Lint code
npm run lint

# Type check
npm run typecheck
```

## Related Resources

- [Primrose SDK Documentation](https://primrose.dev/docs)
- [Expensify Integration Documentation](https://integrations.expensify.com/Integration-Server/doc/)
- [Model Context Protocol](https://modelcontextprotocol.io)
