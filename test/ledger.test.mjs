import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'
import { TokenLedger } from '../lib/ledger.js'

const at = iso => Date.parse(iso)
const NOW = at('2026-12-23T04:00:00Z') // 北京时间周三 12:00，空闲时段
const PEAK_TODAY = at('2026-12-23T02:00:00Z') // 周三 10:00
const OFFPEAK_TODAY = at('2026-12-23T04:00:00Z') // 周三 12:00
const PEAK_PREV_DAY = at('2026-12-22T02:00:00Z') // 周二 10:00
const PEAK_OLD = at('2026-12-01T02:00:00Z') // 12 月 1 日周二 10:00

function fixture(t) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-token-ledger-'))
  t.after(() => fs.rmSync(home, { recursive: true, force: true }))
  fs.mkdirSync(path.join(home, 'sessions'), { recursive: true })
  fs.mkdirSync(path.join(home, 'storages'), { recursive: true })
  return home
}

function header(id, cwd, extra = {}) {
  return {
    type: 'session', version: 4, id, createdAt: PEAK_OLD - 1000, cwd,
    isSeeded: false, delegationDepth: 0, agentPreset: 'standard', ...extra,
  }
}

function assistant(seq, time, usage, options = {}) {
  return {
    type: 'assistant/message', seq, time,
    data: {
      turn: 1, step: seq,
      message: {
        role: 'assistant', id: 'message-' + seq,
        source: {
          kind: 'model',
          provider: options.provider ?? 'deepseek-official',
          model: options.model ?? 'deepseek-flash',
        },
      },
      usage,
      stream: [],
    },
  }
}

function title(seq, time, text) {
  return { type: 'session/title', seq, time, data: { title: text, source: { kind: 'user' } } }
}

function compaction(seq, time, usage, options = {}) {
  return {
    type: 'compaction/summary', seq, time,
    data: {
      compactionId: 'compaction-' + seq,
      provider: options.provider ?? 'deepseek-official',
      model: options.model ?? 'deepseek-flash',
      usage,
    },
  }
}

function writeLog(home, workspaceFolder, sessionId, lines, options = {}) {
  const directory = path.join(home, 'sessions', workspaceFolder, sessionId)
  fs.mkdirSync(directory, { recursive: true })
  const filename = options.filename ?? 'session.v4.jsonl.zstd'
  const file = path.join(directory, filename)
  const plain = Buffer.from(lines.map(line => JSON.stringify(line)).join('\n') + '\n', 'utf8')
  const bytes = filename.endsWith('.zstd') ? zlib.zstdCompressSync(plain) : plain
  fs.writeFileSync(file, bytes)
  if (options.mtime) fs.utimesSync(file, options.mtime / 1000, options.mtime / 1000)
  return file
}

function writeRegistry(home, workspaces) {
  const environments = {}
  const table = {}
  for (const workspace of workspaces) {
    const environmentId = 'env-' + workspace.id
    const { path: directory, ...rest } = workspace
    environments[environmentId] = {
      resources: [{ kind: 'dir', path: directory }],
      createdAt: '2026-10-01T00:00:00Z',
      updatedAt: '2026-12-23T00:00:00Z',
    }
    table[workspace.id] = { ...rest, defaultEnvironmentId: environmentId }
  }
  fs.writeFileSync(path.join(home, 'storages', 'workspace.json'), JSON.stringify({
    unit: { name: 'workspace', version: 3 },
    global: {
      initialized: true,
      defaultWorkspaceId: workspaces[0]?.id,
      workspaceIds: workspaces.map(workspace => workspace.id),
      archivedSessionIds: ['session-2'],
      pinnedSessionIds: [],
    },
    tables: { workspaces: table, environments },
  }))
}

function writeLegacyRegistry(home, workspaces) {
  fs.writeFileSync(path.join(home, 'storages', 'workspace.json'), JSON.stringify({
    unit: { name: 'workspace', version: 2 },
    global: {
      initialized: true,
      defaultWorkspaceId: workspaces[0]?.id,
      workspaceIds: workspaces.map(workspace => workspace.id),
      archivedSessionIds: [],
      pinnedSessionIds: [],
    },
    tables: { workspaces: Object.fromEntries(workspaces.map(workspace => [workspace.id, workspace])) },
  }))
}

function buildFixture(home) {
  writeRegistry(home, [
    {
      id: 'ws-1', path: 'E:\\Work\\Alpha', title: 'Alpha 工作区',
      sessionIds: ['session-1', 'session-missing'], createdAt: '2026-10-01T00:00:00Z', updatedAt: '2026-12-23T00:00:00Z',
    },
    {
      id: 'ws-2', path: 'E:\\Work\\Beta', title: 'Beta 工作区',
      sessionIds: ['session-2'], createdAt: '2026-10-01T00:00:00Z', updatedAt: '2026-12-23T00:00:00Z',
    },
  ])

  // session-1：今天的高峰、今天的空闲、昨天的峰值，以及一条没有 usage 的消息。
  writeLog(home, '--E-Work-Alpha--', 'session-1', [
    header('session-1', 'E:\\Work\\Alpha'),
    title(1, PEAK_OLD, '旧标题'),
    title(2, PEAK_OLD + 1, '最终标题'),
    assistant(3, PEAK_TODAY, {
      inputTokens: 1_000_000, outputTokens: 1_000_000, cacheReadTokens: 2_000_000,
      cacheWriteTokens: 0, totalTokens: 4_000_000,
    }),
    {
      type: 'assistant/message', seq: 4, time: PEAK_TODAY + 1,
      data: { turn: 1, step: 2, message: { role: 'assistant', source: { kind: 'model', provider: 'deepseek-official', model: 'deepseek-flash' } }, stream: [] },
    },
    compaction(5, OFFPEAK_TODAY, {
      inputTokens: 500_000, outputTokens: 250_000, cacheReadTokens: 1_000_000,
      cacheWriteTokens: 0, totalTokens: 1_750_000,
    }),
    assistant(6, PEAK_PREV_DAY, {
      inputTokens: 1_000, outputTokens: 100, cacheReadTokens: 10_000, cacheWriteTokens: 0, totalTokens: 11_100,
    }),
  ], { mtime: PEAK_TODAY + 1000 })

  // session-2：较早日期的用量；同时写到第二份副本，验证按 session ID 去重。
  const session2Lines = [
    header('session-2', 'E:\\Work\\Beta'),
    title(1, PEAK_OLD, '旧日对话'),
    assistant(2, PEAK_OLD, { inputTokens: 1_000_000, outputTokens: 0, cacheReadTokens: 0, totalTokens: 1_000_000 }),
  ]
  writeLog(home, '--E-Work-Beta--', 'session-2', session2Lines, { mtime: PEAK_OLD + 1000 })
  writeLog(home, '--E-Work-Beta-old--', 'session-2', session2Lines, { mtime: PEAK_OLD + 500 })

  // session-3：工作区未登记（历史目录）；包含未继承标记的 session/end-seed，不应跳过任何用量。
  writeLog(home, '--E-Old-Gamma--', 'session-3', [
    header('session-3', 'E:\\Old\\Gamma'),
    { type: 'session/end-seed', seq: 1, time: PEAK_OLD, data: {} },
    assistant(2, OFFPEAK_TODAY + 1000, { inputTokens: 1000, outputTokens: 500, cacheReadTokens: 0, totalTokens: 1500 }),
  ], { mtime: OFFPEAK_TODAY + 2000 })

  // session-fork：继承前缀里的父会话用量必须跳过，只算自己的那条用量。
  writeLog(home, '--E-Old-Gamma--', 'session-fork', [
    header('session-fork', 'E:\\Old\\Gamma', { isSeeded: true, parentSession: 'session-1', origin: 'side' }),
    assistant(1, PEAK_TODAY, { inputTokens: 9_000_000, outputTokens: 9_000_000, cacheReadTokens: 0, totalTokens: 18_000_000 }),
    { type: 'session/end-seed', seq: 2, time: PEAK_TODAY + 10, data: { inherited: true } },
    assistant(3, at('2026-12-23T03:00:00Z'), { inputTokens: 1_000_000, outputTokens: 0, cacheReadTokens: 0, totalTokens: 1_000_000 }),
  ], { mtime: PEAK_TODAY + 5000 })
}

function close(actual, expected, epsilon = 1e-9) {
  assert.ok(Math.abs(actual - expected) <= epsilon, `expected ${actual} to be within ${epsilon} of ${expected}`)
}

test('全部范围：Token/费用分类、缓存与空闲节省、工作区归属、去重和继承前缀', t => {
  const home = fixture(t)
  buildFixture(home)
  const snapshot = new TokenLedger({ home, now: () => NOW }).snapshot({ range: 'all' })

  assert.equal(snapshot.range, 'all')
  assert.deepEqual(snapshot.totals.tokens, {
    inputMiss: 3_502_000,
    inputHit: 3_010_000,
    output: 1_250_600,
    total: 4_000_000 + 1_750_000 + 11_100 + 1_000_000 + 1_500 + 1_000_000,
  })
  assert.equal(snapshot.totals.calls, 6)
  assert.equal(snapshot.totals.workspaces, 3)
  assert.equal(snapshot.totals.sessions, 4)
  close(snapshot.totals.cost.total, 15.6062, 1e-6)
  close(snapshot.totals.cost.inputMiss, 2.5 + 0.002 + 2 + 0.001 + 2, 1e-6)
  close(snapshot.totals.cost.inputHit, 0.1004, 1e-6)
  close(snapshot.totals.cost.output, 9.0028, 1e-6)
  close(snapshot.totals.cost.cacheSaved, 4.9196, 1e-6)
  close(snapshot.totals.cost.offPeakSaved, 1.523, 1e-6)
  assert.deepEqual(snapshot.totals.unpriced, { tokens: 0, calls: 0, models: [] })

  assert.equal(snapshot.diagnostics.scannedFiles, 5)
  assert.equal(snapshot.diagnostics.sessionsOnDisk, 4)
  assert.equal(snapshot.diagnostics.skippedInheritedRecords, 1)
  assert.deepEqual(snapshot.diagnostics.warnings, [])

  assert.deepEqual(snapshot.workspaces.map(workspace => workspace.title), ['Alpha 工作区', 'Gamma', 'Beta 工作区'])
  const alpha = snapshot.workspaces[0]
  assert.equal(alpha.registered, true)
  assert.equal(alpha.sessions.length, 1)
  assert.equal(alpha.sessions[0].title, '最终标题')
  assert.equal(alpha.sessions[0].calls, 3)
  assert.equal(alpha.sessions[0].sessionCount, undefined)

  const gamma = snapshot.workspaces[1]
  assert.equal(gamma.registered, false)
  assert.equal(gamma.path, 'E:\\Old\\Gamma')
  assert.equal(gamma.sessions.length, 2)
  const fork = gamma.sessions.find(session => session.id === 'session-fork')
  assert.equal(fork.title, null)
  assert.equal(fork.parentSession, 'session-1')
  assert.equal(fork.origin, 'side')
  assert.equal(fork.calls, 1)
  close(fork.cost.total, 2, 1e-6)

  const beta = snapshot.workspaces[2]
  assert.equal(beta.sessions.length, 1)
  assert.equal(beta.sessions[0].archived, true)
  close(beta.cost.total, 2, 1e-6)

  assert.equal(snapshot.byModel.length, 1)
  assert.equal(snapshot.byModel[0].id, 'deepseek-flash')
  assert.equal(snapshot.byModel[0].calls, 6)
  assert.equal(snapshot.byModel[0].label, 'DeepSeek-V4.1-Flash')
})

test('时间范围按北京时间自然日截断，趋势固定展示截至今天的 14 天', t => {
  const home = fixture(t)
  buildFixture(home)
  const ledger = new TokenLedger({ home, now: () => NOW })

  const today = ledger.snapshot({ range: 'today' })
  assert.equal(today.totals.calls, 4)
  assert.equal(today.totals.workspaces, 2)
  assert.equal(today.totals.sessions, 3)
  close(today.totals.cost.total, 10.08 + 1.52 + 0.003 + 2, 1e-6)
  close(today.totals.cost.offPeakSaved, 1.523, 1e-6)

  const seven = ledger.snapshot({ range: '7d' })
  assert.equal(seven.totals.calls, 5)
  assert.equal(seven.totals.workspaces, 2)
  close(seven.totals.cost.total, 13.6062, 1e-6)
  close(seven.totals.cost.offPeakSaved, 1.523, 1e-6)

  const thirty = ledger.snapshot({ range: '30d' })
  assert.equal(thirty.totals.calls, 6)
  assert.equal(thirty.totals.workspaces, 3)

  const emptyRange = ledger.snapshot({ range: 'not-a-range' })
  assert.equal(emptyRange.range, 'all')
  assert.equal(emptyRange.totals.calls, 6)

  assert.equal(today.trend.length, 14)
  assert.equal(today.trend[0].date, '2026-12-10')
  assert.equal(today.trend.at(-1).date, '2026-12-23')
  close(today.trend.at(-1).cost, 13.603, 1e-6)
  assert.equal(today.trend.at(-1).calls, 4)
  close(today.trend.find(day => day.date === '2026-12-22').cost, 0.0032, 1e-8)
})

test('未知 provider/模型只累计未计价 Token；真实日志变化后缓存刷新', t => {
  const home = fixture(t)
  writeRegistry(home, [])
  const file = writeLog(home, '--E-Work-Alpha--', 'session-1', [
    header('session-1', 'E:\\Work\\Alpha'),
    assistant(1, PEAK_TODAY, { inputTokens: 1000, outputTokens: 100, cacheReadTokens: 0, totalTokens: 1100 }, { provider: 'some-local-route', model: 'local-model' }),
    assistant(2, PEAK_TODAY + 1, { inputTokens: 200, outputTokens: 20, cacheReadTokens: 0, totalTokens: 220 }, { provider: 'deepseek-official', model: 'deepseek-future' }),
  ])
  const ledger = new TokenLedger({ home, now: () => NOW })
  const first = ledger.snapshot()
  assert.equal(first.totals.cost.total, 0)
  assert.equal(first.totals.tokens.total, 1320)
  assert.equal(first.totals.calls, 2)
  assert.deepEqual(first.totals.unpriced, {
    tokens: 1320, calls: 2, models: ['deepseek-official/deepseek-future', 'some-local-route/local-model'],
  })
  assert.equal(first.workspaces[0].registered, false)
  assert.equal(first.workspaces[0].title, 'Alpha')
  assert.equal(first.byModel.every(model => model.priced === false), true)

  // 用同一个路径写入新增的内容，size 变化使缓存失效。
  writeLog(home, '--E-Work-Alpha--', 'session-1', [
    header('session-1', 'E:\\Work\\Alpha'),
    assistant(1, PEAK_TODAY, { inputTokens: 1000, outputTokens: 100, cacheReadTokens: 0, totalTokens: 1100 }, { provider: 'some-local-route', model: 'local-model' }),
    assistant(2, PEAK_TODAY + 1, { inputTokens: 200, outputTokens: 20, cacheReadTokens: 0, totalTokens: 220 }, { provider: 'deepseek-official', model: 'deepseek-future' }),
    assistant(3, PEAK_TODAY + 2, { inputTokens: 1_000_000, outputTokens: 0, cacheReadTokens: 0, totalTokens: 1_000_000 }),
  ], { mtime: PEAK_TODAY + 5000 })
  const second = ledger.snapshot()
  assert.equal(second.totals.tokens.total, 1_001_320)
  assert.equal(second.totals.calls, 3)
  assert.equal(second.totals.cost.total, 2)
  assert.equal(second.totals.unpriced.tokens, 1320)
  assert.equal(second.byModel.length, 3)
  assert.ok(fs.existsSync(file))
})

test('损坏日志被隔离并给出诊断，不影响其他日志统计', t => {
  const home = fixture(t)
  buildFixture(home)
  const ledger = new TokenLedger({ home, now: () => NOW })
  const before = ledger.snapshot()
  assert.equal(before.totals.calls, 6)

  const brokenDir = path.join(home, 'sessions', '--E-Broken--', 'session-broken')
  fs.mkdirSync(brokenDir, { recursive: true })
  fs.writeFileSync(path.join(brokenDir, 'session.v4.jsonl.zstd'), Buffer.from('not zstd data'))
  const after = ledger.snapshot()
  assert.equal(after.totals.calls, 6)
  close(after.totals.cost.total, before.totals.cost.total, 1e-9)
  assert.equal(after.diagnostics.scannedFiles, 6)
  assert.equal(after.diagnostics.sessionsOnDisk, 4)
  assert.equal(after.diagnostics.warnings.length, 1)
  assert.equal(after.diagnostics.warnings[0].code, 'FILE_UNREADABLE')
  assert.equal(after.diagnostics.warnings[0].file, 'session.v4.jsonl.zstd')

  // 第二次读取命中失败缓存，不重复解压，也仍能看到提示。
  const cached = ledger.snapshot()
  assert.equal(cached.diagnostics.warnings.length, 1)
})

test('已缓存日志重读失败时沿用上次结果并标记 FILE_STALE，恢复后自动清除', t => {
  const home = fixture(t)
  writeRegistry(home, [])
  const folder = '--E-Work-Alpha--'
  const id = 'session-stale'
  const makeLines = input => [
    header(id, 'E:\\Work\\Alpha'),
    assistant(1, PEAK_TODAY, { inputTokens: input, outputTokens: 0, cacheReadTokens: 0, totalTokens: input }),
  ]
  const file = writeLog(home, folder, id, makeLines(1_000_000))
  const ledger = new TokenLedger({ home, now: () => NOW })
  const first = ledger.snapshot()
  assert.equal(first.totals.cost.total, 2)
  assert.deepEqual(first.diagnostics.warnings, [])

  // 活跃日志被替换成暂时不可解压的内容：保留上次价格，而不是静默少算或把总数变成 0。
  fs.writeFileSync(file, Buffer.from('temporarily unreadable compressed data'))
  const stale = ledger.snapshot()
  assert.equal(stale.totals.cost.total, 2)
  assert.equal(stale.totals.calls, 1)
  assert.equal(stale.diagnostics.warnings.length, 1)
  assert.equal(stale.diagnostics.warnings[0].code, 'FILE_STALE')
  assert.equal(stale.diagnostics.warnings[0].file, 'session.v4.jsonl.zstd')
  assert.equal(stale.diagnostics.warnings[0].detail.length > 0, true)

  // 下一轮仍然重试，不会把 stale 错误永久缓存。
  const stillStale = ledger.snapshot()
  assert.equal(stillStale.diagnostics.warnings[0].code, 'FILE_STALE')

  writeLog(home, folder, id, makeLines(2_000_000), { mtime: PEAK_TODAY + 10_000 })
  const recovered = ledger.snapshot()
  assert.equal(recovered.totals.cost.total, 4)
  assert.deepEqual(recovered.diagnostics.warnings, [])
})

test('工作区索引重读失败或消失时沿用上次映射并标记 REGISTRY_UNREADABLE', t => {
  const home = fixture(t)
  const workspace = {
    id: 'ws-1', path: 'E:\\Work\\Alpha', title: '旧的工作区',
    sessionIds: ['session-reg'], createdAt: '2026-10-01T00:00:00Z', updatedAt: '2026-12-23T00:00:00Z',
  }
  writeRegistry(home, [workspace])
  writeLog(home, '--E-Work-Alpha--', 'session-reg', [
    header('session-reg', 'E:\\Work\\Alpha'),
    assistant(1, PEAK_TODAY, { inputTokens: 1_000_000, outputTokens: 0, cacheReadTokens: 0, totalTokens: 1_000_000 }),
  ])
  const ledger = new TokenLedger({ home, now: () => NOW })
  const first = ledger.snapshot()
  assert.equal(first.workspaces[0].title, '旧的工作区')
  assert.equal(first.totals.cost.total, 2)
  assert.deepEqual(first.diagnostics.warnings, [])

  fs.writeFileSync(path.join(home, 'storages', 'workspace.json'), '{ not valid json')
  const broken = ledger.snapshot()
  assert.equal(broken.workspaces[0].title, '旧的工作区')
  assert.equal(broken.totals.cost.total, 2)
  assert.equal(broken.diagnostics.warnings.length, 1)
  assert.equal(broken.diagnostics.warnings[0].code, 'REGISTRY_UNREADABLE')

  fs.unlinkSync(path.join(home, 'storages', 'workspace.json'))
  const missing = ledger.snapshot()
  assert.equal(missing.workspaces[0].title, '旧的工作区')
  assert.equal(missing.diagnostics.warnings[0].code, 'REGISTRY_UNREADABLE')
  assert.match(missing.diagnostics.warnings[0].detail, /missing/)

  writeRegistry(home, [{ ...workspace, title: '新的工作区' }])
  const recovered = ledger.snapshot()
  assert.equal(recovered.workspaces[0].title, '新的工作区')
  assert.deepEqual(recovered.diagnostics.warnings, [])
})

test('空目录、缺失工作区索引和纯文本 JSONL 均可读取', t => {
  const emptyHome = fixture(t)
  const empty = new TokenLedger({ home: emptyHome, now: () => NOW }).snapshot()
  assert.equal(empty.totals.calls, 0)
  assert.equal(empty.totals.tokens.total, 0)
  assert.equal(empty.workspaces.length, 0)
  assert.equal(empty.trend.length, 14)
  assert.ok(empty.trend.every(day => day.cost === 0))

  const plainHome = fixture(t)
  writeLog(plainHome, '--E-Plain--', 'session-plain', [
    header('session-plain', 'E:\\Plain'),
    title(1, PEAK_TODAY, '明文日志'),
    assistant(2, PEAK_TODAY, { inputTokens: 1_000_000, outputTokens: 0, cacheReadTokens: 0, totalTokens: 1_000_000 }),
  ], { filename: 'session.v4.jsonl' })
  const plain = new TokenLedger({ home: plainHome, now: () => NOW }).snapshot()
  assert.equal(plain.totals.calls, 1)
  assert.equal(plain.totals.cost.total, 2)
  assert.equal(plain.workspaces[0].title, 'Plain')
  assert.equal(plain.workspaces[0].sessions[0].title, '明文日志')
})

test('DSH 0.4 的 v3 工作区存储从默认环境的主目录读取路径', t => {
  const home = fixture(t)
  const environmentId = 'env-alpha'
  fs.writeFileSync(path.join(home, 'storages', 'workspace.json'), JSON.stringify({
    unit: { name: 'workspace', version: 3 },
    global: {
      initialized: true,
      defaultWorkspaceId: 'ws-v3',
      workspaceIds: ['ws-v3'],
      archivedSessionIds: [],
      pinnedSessionIds: [],
    },
    tables: {
      workspaces: {
        'ws-v3': {
          title: 'V3 工作区',
          defaultEnvironmentId: environmentId,
          sessionIds: ['session-v3'],
          createdAt: '2026-12-01T00:00:00Z',
          updatedAt: '2026-12-23T00:00:00Z',
        },
      },
      environments: {
        [environmentId]: {
          resources: [
            { kind: 'dir', path: 'E:\\Work\\Alpha' },
            { kind: 'dir', path: 'E:\\Work\\Extra' },
          ],
          createdAt: '2026-12-01T00:00:00Z',
          updatedAt: '2026-12-23T00:00:00Z',
        },
      },
    },
  }))
  writeLog(home, '--E-Work-Alpha--', 'session-v3', [
    header('session-v3', 'E:\\Work\\Extra'),
    title(1, PEAK_TODAY, 'V3 对话'),
    assistant(2, PEAK_TODAY, { inputTokens: 1_000_000, outputTokens: 0, cacheReadTokens: 0, totalTokens: 1_000_000 }),
  ])
  const snapshot = new TokenLedger({ home, now: () => NOW }).snapshot()
  assert.equal(snapshot.diagnostics.warnings.length, 0)
  assert.equal(snapshot.workspaces.length, 1)
  assert.equal(snapshot.workspaces[0].registered, true)
  assert.equal(snapshot.workspaces[0].title, 'V3 工作区')
  assert.equal(snapshot.workspaces[0].path, 'E:\\Work\\Alpha')
  assert.equal(snapshot.workspaces[0].sessions[0].id, 'session-v3')
  assert.equal(snapshot.totals.cost.total, 2)
})

test('旧版 v2 工作区存储继续按 path 归属和命名', t => {
  const home = fixture(t)
  writeLegacyRegistry(home, [{
    id: 'ws-legacy', path: 'E:\\Work\\Legacy', title: '旧版工作区',
    sessionIds: ['session-legacy'], createdAt: '2026-10-01T00:00:00Z', updatedAt: '2026-12-23T00:00:00Z',
  }])
  writeLog(home, '--E-Work-Legacy--', 'session-legacy', [
    header('session-legacy', 'E:\\Work\\Legacy'),
    assistant(1, PEAK_TODAY, { inputTokens: 1_000_000, outputTokens: 0, cacheReadTokens: 0, totalTokens: 1_000_000 }),
  ])
  const snapshot = new TokenLedger({ home, now: () => NOW }).snapshot()
  assert.equal(snapshot.diagnostics.warnings.length, 0)
  assert.equal(snapshot.workspaces.length, 1)
  assert.equal(snapshot.workspaces[0].registered, true)
  assert.equal(snapshot.workspaces[0].title, '旧版工作区')
  assert.equal(snapshot.workspaces[0].path, 'E:\\Work\\Legacy')
  assert.equal(snapshot.workspaces[0].sessions[0].id, 'session-legacy')
})
