/**
 * Expensify MCP Server - Main Entry Point
 *
 * This file sets up the MCP server using Cloudflare's Agents SDK.
 *
 * MULTI-TENANT ARCHITECTURE:
 * Tenant credentials (partnerUserId, partnerUserSecret) are parsed from
 * request headers, allowing a single server deployment to serve multiple customers.
 *
 * Required Headers:
 * - X-Expensify-Partner-User-ID: Your Expensify partner user ID
 * - X-Expensify-Partner-User-Secret: Your Expensify partner user secret
 */

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { McpAgent } from 'agents/mcp';
import { createExpensifyClient } from './client.js';
import { registerExpensifyTools } from './tools/expensify.js';
import {
  type Env,
  type TenantCredentials,
  parseTenantCredentials,
  validateCredentials,
} from './types/env.js';

// =============================================================================
// MCP Server Configuration
// =============================================================================

const SERVER_NAME = 'primrose-mcp-expensify';
const SERVER_VERSION = '1.0.0';

// =============================================================================
// MCP Agent (Stateful - uses Durable Objects)
// =============================================================================

export class ExpensifyMcpAgent extends McpAgent<Env> {
  server = new McpServer({
    name: SERVER_NAME,
    version: SERVER_VERSION,
  });

  async init() {
    throw new Error(
      'Stateful mode (McpAgent) is not supported for multi-tenant deployments. ' +
        'Use the stateless /mcp endpoint with X-Expensify-Partner-User-ID and X-Expensify-Partner-User-Secret headers instead.'
    );
  }
}

// =============================================================================
// Stateless MCP Server (Recommended - no Durable Objects needed)
// =============================================================================

function createStatelessServer(credentials: TenantCredentials): McpServer {
  const server = new McpServer({
    name: SERVER_NAME,
    version: SERVER_VERSION,
  });

  const client = createExpensifyClient(credentials);

  // Register all Expensify tools
  registerExpensifyTools(server, client);

  // Test connection tool
  server.tool(
    'expensify_test_connection',
    'Test the connection to the Expensify API',
    {},
    async () => {
      try {
        const result = await client.testConnection();
        return {
          content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
        };
      } catch (error) {
        return {
          content: [
            {
              type: 'text',
              text: `Connection failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
            },
          ],
          isError: true,
        };
      }
    }
  );

  return server;
}

// =============================================================================
// Worker Export
// =============================================================================

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    // Health check endpoint
    if (url.pathname === '/health') {
      return new Response(JSON.stringify({ status: 'ok', server: SERVER_NAME }), {
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Stateless MCP with Streamable HTTP
    if (url.pathname === '/mcp' && request.method === 'POST') {
      const credentials = parseTenantCredentials(request);

      try {
        validateCredentials(credentials);
      } catch (error) {
        return new Response(
          JSON.stringify({
            error: 'Unauthorized',
            message: error instanceof Error ? error.message : 'Invalid credentials',
            required_headers: [
              'X-Expensify-Partner-User-ID',
              'X-Expensify-Partner-User-Secret',
            ],
          }),
          {
            status: 401,
            headers: { 'Content-Type': 'application/json' },
          }
        );
      }

      const server = createStatelessServer(credentials);

      const { createMcpHandler } = await import('agents/mcp');
      const handler = createMcpHandler(server);
      return handler(request, env, ctx);
    }

    // SSE endpoint (requires Durable Objects)
    if (url.pathname === '/sse') {
      return new Response('SSE endpoint requires Durable Objects. Enable in wrangler.jsonc.', {
        status: 501,
      });
    }

    // Default response
    return new Response(
      JSON.stringify({
        name: SERVER_NAME,
        version: SERVER_VERSION,
        description: 'Expensify MCP Server for expense management',
        endpoints: {
          mcp: '/mcp (POST) - Streamable HTTP MCP endpoint',
          health: '/health - Health check',
        },
        authentication: {
          description: 'Pass Expensify credentials via request headers',
          required_headers: {
            'X-Expensify-Partner-User-ID': 'Your Expensify partner user ID',
            'X-Expensify-Partner-User-Secret': 'Your Expensify partner user secret',
          },
        },
        tools: [
          'expensify_test_connection',
          'expensify_get_policies',
          'expensify_get_policy',
          'expensify_create_policy',
          'expensify_update_categories',
          'expensify_update_tags',
          'expensify_update_report_fields',
          'expensify_get_employees',
          'expensify_update_employee',
          'expensify_add_employee',
          'expensify_remove_employee',
          'expensify_export_reports',
          'expensify_create_report',
          'expensify_update_report_status',
          'expensify_mark_exported',
          'expensify_download_report_pdf',
          'expensify_create_expense',
          'expensify_get_categories',
          'expensify_get_tags',
          'expensify_create_expense_rule',
          'expensify_get_domain_cards',
          'expensify_export_reconciliation',
          'expensify_update_tag_approver',
        ],
      }),
      {
        headers: { 'Content-Type': 'application/json' },
      }
    );
  },
};
