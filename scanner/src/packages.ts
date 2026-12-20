const retiredNpm = [
  '@modelcontextprotocol/server-github',
  '@modelcontextprotocol/server-slack',
  '@modelcontextprotocol/server-postgres',
  '@modelcontextprotocol/server-puppeteer',
  '@stripe/mcp',
]
const retiredPyPI = ['mcp-server-sqlite']
export const retired = new Set([...retiredNpm, ...retiredPyPI])
export const direct = new Set([
  '@modelcontextprotocol/server-github',
  '@modelcontextprotocol/server-slack',
  '@stripe/mcp',
  'mcp-remote',
  'supergateway',
  '@sentry/mcp-server',
  '@supabase/mcp-server-supabase',
])
export const notionServer = '@notionhq/notion-mcp-server'
export const notionHeaders = 'OPENAPI_MCP_HEADERS'

const npmPackages = [
  ...retiredNpm,
  ...direct,
  notionServer,
  '@modelcontextprotocol/server-filesystem',
  '@modelcontextprotocol/server-memory',
  '@playwright/mcp',
  'firecrawl-mcp',
  '@upstash/context7-mcp',
]
const pythonPackages = [...retiredPyPI, 'mcp-server-git', 'mcp-server-fetch']

// Public names can be reported across registries. Server-specific rules
// belong to the distribution for which the scanner knows the behavior.
export const known = new Map([
  ...npmPackages.map(name => [name, 'npm'] as const),
  ...pythonPackages.map(name => [name, 'PyPI'] as const),
])

export const binaries = new Map([
  ['mcp-server-github', '@modelcontextprotocol/server-github'],
  ['mcp-server-slack', '@modelcontextprotocol/server-slack'],
  ['mcp-server-postgres', '@modelcontextprotocol/server-postgres'],
  ['mcp-server-puppeteer', '@modelcontextprotocol/server-puppeteer'],
  ['mcp-server-playwright', '@playwright/mcp'],
  ['notion-mcp-server', notionServer],
  ['mcp-server-filesystem', '@modelcontextprotocol/server-filesystem'],
  ['mcp-server-memory', '@modelcontextprotocol/server-memory'],
  ['mcp-server-supabase', '@supabase/mcp-server-supabase'],
  ['sentry-mcp', '@sentry/mcp-server'],
  ['context7-mcp', '@upstash/context7-mcp'],
])
