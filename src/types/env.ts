/**
 * Environment Bindings for Expensify MCP Server
 *
 * MULTI-TENANT ARCHITECTURE:
 * Tenant credentials are passed via request headers:
 * - X-Expensify-Partner-User-ID: Partner user ID
 * - X-Expensify-Partner-User-Secret: Partner user secret
 */

// =============================================================================
// Tenant Credentials (parsed from request headers)
// =============================================================================

export interface TenantCredentials {
  /** Expensify Partner User ID */
  partnerUserId: string;

  /** Expensify Partner User Secret */
  partnerUserSecret: string;
}

/**
 * Parse tenant credentials from request headers
 */
export function parseTenantCredentials(request: Request): TenantCredentials {
  const headers = request.headers;

  return {
    partnerUserId: headers.get('X-Expensify-Partner-User-ID') || '',
    partnerUserSecret: headers.get('X-Expensify-Partner-User-Secret') || '',
  };
}

/**
 * Validate that required credentials are present
 */
export function validateCredentials(credentials: TenantCredentials): void {
  if (!credentials.partnerUserId || !credentials.partnerUserSecret) {
    throw new Error(
      'Missing Expensify credentials. Provide both X-Expensify-Partner-User-ID and X-Expensify-Partner-User-Secret headers.'
    );
  }
}

// =============================================================================
// Environment Configuration (from wrangler.jsonc vars and bindings)
// =============================================================================

export interface Env {
  /** Maximum character limit for responses */
  CHARACTER_LIMIT: string;

  /** Default page size for list operations */
  DEFAULT_PAGE_SIZE: string;

  /** Maximum page size allowed */
  MAX_PAGE_SIZE: string;

  /** KV namespace for caching (optional) */
  CACHE_KV?: KVNamespace;

  /** Durable Object namespace for MCP sessions */
  MCP_SESSIONS?: DurableObjectNamespace;
}

/**
 * Get a numeric environment value with a default
 */
export function getEnvNumber(env: Env, key: keyof Env, defaultValue: number): number {
  const value = env[key];
  if (typeof value === 'string') {
    const parsed = Number.parseInt(value, 10);
    return Number.isNaN(parsed) ? defaultValue : parsed;
  }
  return defaultValue;
}
