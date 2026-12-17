import fs from 'node:fs'
import path from 'node:path'
import { Worker } from 'node:worker_threads'
import { inputError, openLocal } from './inputs'

export const snapshotWorker = 'mcp-security-audit/sqlite-snapshot'
export type SnapshotClient = 'cherry-studio' | 'deepchat' | 'chatwise'
export const snapshotClients: ReadonlyMap<string, SnapshotClient> = new Map([
  ['--cherry-snapshot', 'cherry-studio'],
  ['--deepchat-snapshot', 'deepchat'],
  ['--chatwise-snapshot', 'chatwise'],
])

async function extract(fd: number, size: number, client: SnapshotClient): Promise<unknown> {
  // Keep SQLite, its heap and diagnostics out of normal scans. The worker
  // receives only the already-open descriptor, never a user-controlled path.
  const worker = new Worker(new URL(import.meta.url), {
    workerData: { kind: snapshotWorker, fd, size, client },
    env: {}, execArgv: [], stdout: true, stderr: true,
    resourceLimits: { maxOldGenerationSizeMb: 64 },
  })
  try {
    const result = await new Promise<{ doc?: unknown, error?: string }>(resolve => {
      const timeout = setTimeout(() => resolve({ error: 'SNAPSHOT_LIMIT' }), 5000)
      worker.once('message', resolve)
      worker.once('error', () => resolve({}))
      worker.once('exit', () => {
        clearTimeout(timeout)
        resolve({})
      })
    })
    if (result.error === 'SNAPSHOT_LIMIT' || result.error === 'SNAPSHOT_SCHEMA') inputError(result.error)
    if (!result.doc) inputError('SNAPSHOT_UNREADABLE')
    return result.doc
  } finally {
    await worker.terminate()
  }
}

function identity(stat: fs.BigIntStats) {
  return [stat.dev, stat.ino, stat.size, stat.mtimeNs, stat.ctimeNs, stat.nlink].join('/')
}

function checkDetached(full: string, expected: string) {
  if (identity(fs.lstatSync(full, { bigint: true })) !== expected) inputError('SNAPSHOT_CHANGED')
  for (const suffix of ['-journal', '-wal', '-shm']) {
    if (fs.lstatSync(full + suffix, { throwIfNoEntry: false })) inputError('SNAPSHOT_REQUIRED')
  }
}

export async function readSnapshot(full: string, client: SnapshotClient) {
  if (['cherrystudio.sqlite', 'agent.db', 'app.db'].includes(path.basename(full).toLowerCase())) inputError('SNAPSHOT_REQUIRED')
  const fd = openLocal(full)
  try {
    const st = fs.fstatSync(fd, { bigint: true })
    if (!st.isFile() || st.nlink !== 1n) inputError('SNAPSHOT_REQUIRED')
    const expected = identity(st)
    checkDetached(full, expected)
    const header = Buffer.alloc(100)
    if (fs.readSync(fd, header, 0, header.length, 0) !== header.length ||
      header.toString('latin1', 0, 16) !== 'SQLite format 3\0') inputError('SNAPSHOT_UNREADABLE')
    // VACUUM INTO creates a self-contained rollback-mode file. Even a WAL
    // database copied without its sidecars must never look like a snapshot.
    if (header[18] !== 1 || header[19] !== 1) inputError('SNAPSHOT_REQUIRED')
    const pageSize = header.readUInt16BE(16) === 1 ? 65536 : header.readUInt16BE(16)
    if (pageSize < 512 || (pageSize & (pageSize - 1)) !== 0 ||
      header.readUInt32BE(24) !== header.readUInt32BE(92) ||
      header.readUInt32BE(28) * pageSize !== Number(st.size)) inputError('SNAPSHOT_UNREADABLE')
    const doc = await extract(fd, Number(st.size), client)
    if (identity(fs.fstatSync(fd, { bigint: true })) !== expected) inputError('SNAPSHOT_CHANGED')
    checkDetached(full, expected)
    return doc
  } finally {
    fs.closeSync(fd)
  }
}
