export const retired = new Set([
  '@modelcontextprotocol/server-github',
  '@modelcontextprotocol/server-slack',
  '@modelcontextprotocol/server-postgres',
  '@modelcontextprotocol/server-puppeteer',
  '@stripe/mcp',
  'mcp-server-sqlite',
])
export const direct = new Set([
  '@modelcontextprotocol/server-github',
  '@modelcontextprotocol/server-slack',
  '@stripe/mcp',
  'mcp-remote',
  'supergateway',
  '@sentry/mcp-server',
  '@supabase/mcp-server-supabase',
])
export const known = new Set([
  ...retired,
  ...direct,
  '@notionhq/notion-mcp-server',
  '@modelcontextprotocol/server-filesystem',
  '@modelcontextprotocol/server-memory',
  'mcp-server-git',
  'mcp-server-fetch',
  '@playwright/mcp',
  'firecrawl-mcp',
  '@upstash/context7-mcp',
])
export const binaries = new Map([
  ['mcp-server-github', '@modelcontextprotocol/server-github'],
  ['mcp-server-slack', '@modelcontextprotocol/server-slack'],
  ['mcp-server-postgres', '@modelcontextprotocol/server-postgres'],
  ['mcp-server-puppeteer', '@modelcontextprotocol/server-puppeteer'],
  ['mcp-server-playwright', '@playwright/mcp'],
  ['notion-mcp-server', '@notionhq/notion-mcp-server'],
  ['mcp-server-filesystem', '@modelcontextprotocol/server-filesystem'],
  ['mcp-server-memory', '@modelcontextprotocol/server-memory'],
  ['mcp-server-supabase', '@supabase/mcp-server-supabase'],
  ['sentry-mcp', '@sentry/mcp-server'],
  ['context7-mcp', '@upstash/context7-mcp'],
])
