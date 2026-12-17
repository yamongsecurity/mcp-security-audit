// Only loaded in the short-lived snapshot worker.
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import init, { type Database, type Sqlite3Static, type Sqlite3Result, type SqlValue } from '@sqlite.org/sqlite-wasm'
import binary from '@sqlite.org/sqlite-wasm/sqlite3.wasm'
import { inputError, MAX_BYTES } from './inputs'
import type { SnapshotClient } from './snapshot'
import { deepChatRegistry } from './deepchat'
import { chatWiseServer } from './chatwise'

async function loadSQLite() {
  // The Emscripten hook is intentionally absent from the wrapper's public
  // types. Supply the embedded bytes directly, with no file or URL lookup.
  const load: (options: object) => Promise<Sqlite3Static> = init
  return load({
    instantiateWasm(imports: WebAssembly.Imports, ready: (instance: WebAssembly.Instance, module: WebAssembly.Module) => void) {
      const module = new WebAssembly.Module(binary)
      const instance = new WebAssembly.Instance(module, imports)
      ready(instance, module)
      return instance.exports
    },
  })
}

function snapshotVfs(sqlite: Sqlite3Static, fd: number, size: number) {
  const { capi: c, wasm } = sqlite
  const vfs = new c.sqlite3_vfs()
  vfs.$iVersion = 1
  vfs.$szOsFile = c.sqlite3_file.prototype.structInfo.sizeof
  vfs.$mxPathname = 64
  // The wrapper types omit the $ prefix on this one field.
  const io = Object.assign(new c.sqlite3_io_methods(), { $iVersion: 1 })
  let remaining = MAX_BYTES
  sqlite.vfs.installVfs({
    vfs: {
      struct: vfs, name: 'snapshot',
      methods: {
        xFullPathname(_, name, length, out) {
          wasm.cstrncpy(out, name, length)
          return c.SQLITE_OK
        },
        xOpen(_, name, file, flags, out) {
          if (flags !== (c.SQLITE_OPEN_MAIN_DB | c.SQLITE_OPEN_READONLY) || wasm.cstrToJs(name) !== 'snapshot')
            return c.SQLITE_CANTOPEN
          const handle = new c.sqlite3_file(file)
          handle.$pMethods = io.pointer
          if (out) wasm.poke32(out, c.SQLITE_OPEN_READONLY)
          return c.SQLITE_OK
        },
        xAccess(_, _name, _flags, out) {
          wasm.poke32(out, 0)
          return c.SQLITE_OK
        },
        xDelete: () => c.SQLITE_READONLY,
      },
    },
    io: {
      struct: io,
      methods: {
        xClose: () => c.SQLITE_OK,
        xWrite: () => c.SQLITE_READONLY,
        xTruncate: () => c.SQLITE_READONLY,
        xSync: () => c.SQLITE_READONLY,
        xFileControl: () => c.SQLITE_NOTFOUND,
        xDeviceCharacteristics: () => c.SQLITE_IOCAP_IMMUTABLE as Sqlite3Result,
        xFileSize(_, out) {
          wasm.poke64(out, size)
          return c.SQLITE_OK
        },
        xRead(_, ptr, length, offset) {
          const start = Number(offset)
          remaining -= length
          if (remaining < 0 || !Number.isSafeInteger(start) || start < 0 || start + length > size)
            return c.SQLITE_IOERR
          try {
            if (fs.readSync(fd, wasm.heap8u(), ptr, length, start) === length) return c.SQLITE_OK
          } catch { /* Never propagate host exceptions through SQLite callbacks. */ }
          return c.SQLITE_IOERR
        },
      },
    },
  })
  return () => remaining < 0
}

// CherryHQ/cherry-studio c7f224673d6e9e1e56344232308daee827d8091b
// SHA-256 of the ordered JSON [created_at, hash] pairs from migrations/sqlite-drizzle.
// The restore verifier also recognizes two older revisions of migration 0042.
const histories = new Set([
  '42c69d65605ffd2de9ea8cc7c2ae1bcdb613d90fc9a3cfed7838acebe2a83602',
  'c7cd67cc6a21021db8a4e29713b4c445ad7ac986ba69f4a983d217427aff0f0a',
  '933bcc186253e68ff0f4b7c075755e7a3272a8e143142565ff66f5ea9d18378a',
])

// Only pass names from the scanner's fixed schema descriptions to PRAGMA.
function validateTables(db: Database, tables: Record<string, Record<string, string>>) {
  for (const [name, columns] of Object.entries(tables)) {
    const sql = db.selectValue("SELECT sql FROM main.sqlite_schema WHERE type='table' AND name=?", [name])
    if (typeof sql !== 'string' || !/^CREATE TABLE /i.test(sql)) inputError('SNAPSHOT_SCHEMA')
    const fields = db.selectObjects('PRAGMA main.table_xinfo(' + name + ')')
    for (const [column, type] of Object.entries(columns)) {
      const field = fields.find(f => f.name === column)
      if (!field || field.hidden !== 0 || String(field.type).toLowerCase() !== type)
        inputError('SNAPSHOT_SCHEMA')
    }
    // A whole-database check would read unrelated conversations.
    if (db.selectValue('PRAGMA main.quick_check(' + name + ')') !== 'ok') inputError('SNAPSHOT_UNREADABLE')
  }
}

function cherryStudio(db: Database) {
  validateTables(db, {
    __drizzle_migrations: { hash: 'text', created_at: 'numeric' },
    mcp_server: { type: 'text', base_url: 'text', command: 'text', args: 'text',
      env: 'text', headers: 'text', is_active: 'integer' },
  })
  const rows = db.selectArrays('SELECT created_at, hash FROM main.__drizzle_migrations NOT INDEXED ORDER BY created_at LIMIT 53')
  if (rows.length !== 52 || !rows.every(([time, hash]) => Number.isSafeInteger(time) && typeof hash === 'string') ||
    !histories.has(createHash('sha256').update(JSON.stringify(rows)).digest('hex')))
    inputError('SNAPSHOT_SCHEMA')
  const mcpServers: Record<string, unknown> = {}
  readRows(db, 'SELECT type, base_url, command, args, env, headers, is_active FROM main.mcp_server NOT INDEXED',
    (row, index) => {
      if (row.type !== 'inMemory') mcpServers[index] = cherryServer(row)
    })
  return { mcpServers }
}

function jsonField(value: SqlValue) {
  if (value === null) return undefined
  if (typeof value !== 'string') return null
  try { return JSON.parse(value) as unknown } catch { return null }
}

function cherryServer(row: Record<string, SqlValue>) {
  const { type, command, base_url: url, is_active: active } = row
  if (active !== 0 && active !== 1) return null
  if (type === 'stdio') {
    if (typeof command !== 'string' || url) return null
  } else if (type === 'sse' || type === 'streamableHttp') {
    if (typeof url !== 'string' || command) return null
  } else return null
  return {
    type, command: command ?? undefined, url: url ?? undefined,
    args: jsonField(row.args), headers: jsonField(row.headers), env: jsonField(row.env), enabled: active === 1,
  }
}

function readRows(db: Database, sql: string, visit: (row: Record<string, SqlValue>, index: number) => void) {
  let rows = 0
  let bytes = 0
  db.exec(sql + ' LIMIT 257', {
    rowMode: 'object',
    callback(row) {
      for (const v of Object.values(row)) if (typeof v === 'string') bytes += Buffer.byteLength(v)
      if (++rows > 256 || bytes > 2 * 1024 * 1024) inputError('SNAPSHOT_LIMIT')
      visit(row, rows)
    },
  })
}

function deepChat(db: Database) {
  validateTables(db, {
    schema_versions: { version: 'integer', applied_at: 'integer' },
    config_migrations: { id: 'text', applied_at: 'integer' },
    mcp_settings: { key: 'text', value_json: 'text' },
    mcp_servers: { name: 'text', config_json: 'text', sort_order: 'integer' },
  })
  // DeepChat v1.1.5 MainDatabase records only the latest version on a new
  // install. Older databases can also contain the preceding upgrade steps.
  const migrations = ['app-startup-state-v1', 'config-presenter-sqlite-v1', 'portable-sync-settings-v1',
    'raw-provider-model-facts-v1', 'sensitive-config-sqlite-v1', 'user-model-config-only-v1']
  const ids = db.selectArrays('SELECT id FROM main.config_migrations NOT INDEXED ORDER BY id COLLATE BINARY LIMIT 7')
  if (db.selectValue('SELECT MAX(version) FROM main.schema_versions NOT INDEXED') !== 70 ||
    ids.length !== migrations.length || !ids.every(([id], i) => id === migrations[i])) inputError('SNAPSHOT_SCHEMA')
  const settings = db.selectArrays("SELECT value_json FROM main.mcp_settings NOT INDEXED WHERE key='mcpEnabled' LIMIT 2")
  const enabled = settings.length ? jsonField(settings[0][0]) : undefined
  if (settings.length > 1 || (settings.length && typeof enabled !== 'boolean')) inputError('SNAPSHOT_SCHEMA')
  const registry = deepChatRegistry(enabled)
  readRows(db, 'SELECT name, config_json FROM main.mcp_servers NOT INDEXED', row => {
    registry.add(row.name, jsonField(row.config_json))
  })
  return registry.doc
}

// ChatWise 26.9.1 Linux x64. Pin the successful SQLx migrations through
// 20260226090029. Installation times vary between profiles.
function chatWise(db: Database) {
  validateTables(db, {
    _sqlx_migrations: { version: 'bigint', success: 'boolean', checksum: 'blob' },
    tool: { config: 'text', enabled: 'integer', displayId: 'text', autoRun: 'integer', excludedTools: 'text' },
  })
  const rows = db.selectArrays(`SELECT version, success,
    CASE WHEN typeof(checksum)='blob' AND length(checksum)=48 THEN hex(checksum) END
    FROM main._sqlx_migrations NOT INDEXED ORDER BY version LIMIT 37`)
  if (rows.length !== 36 || createHash('sha256').update(JSON.stringify(rows)).digest('hex') !==
    '6ea3eb419b25aa8970423f40b568a64eb7166daa1cca9b06d4ae08b7448963e6') inputError('SNAPSHOT_SCHEMA')
  const mcpServers: Record<string, unknown> = {}
  // OAuth state, tool descriptions and display names are not scan inputs.
  readRows(db, 'SELECT config, enabled, autoRun FROM main.tool NOT INDEXED', (row, index) => {
    mcpServers[index] = chatWiseServer(jsonField(row.config), row.enabled, row.autoRun)
  })
  return { mcpServers }
}

export async function extractSnapshot(fd: number, size: number, client: SnapshotClient) {
  const sqlite = await loadSQLite()
  const c = sqlite.capi
  const exceeded = snapshotVfs(sqlite, fd, size)
  const db = new sqlite.oo1.DB('snapshot', 'r', 'snapshot')
  try {
    if (c.sqlite3_db_config(db, c.SQLITE_DBCONFIG_DEFENSIVE, 1, 0) !== c.SQLITE_OK)
      inputError('SNAPSHOT_UNREADABLE')
    c.sqlite3_limit(db, c.SQLITE_LIMIT_LENGTH, 512 * 1024)
    c.sqlite3_limit(db, c.SQLITE_LIMIT_ATTACHED, 0)
    db.exec('PRAGMA hard_heap_limit=16777216; PRAGMA temp_store=MEMORY; PRAGMA trusted_schema=OFF; PRAGMA query_only=ON;')
    if (client === 'cherry-studio') return cherryStudio(db)
    if (client === 'deepchat') return deepChat(db)
    if (client === 'chatwise') return chatWise(db)
    inputError('SNAPSHOT_SCHEMA')
  } catch (error) {
    if (exceeded() || (error instanceof sqlite.SQLite3Error &&
      (error.resultCode === c.SQLITE_TOOBIG || error.resultCode === c.SQLITE_NOMEM))) inputError('SNAPSHOT_LIMIT')
    throw error
  } finally {
    db.close()
  }
}
