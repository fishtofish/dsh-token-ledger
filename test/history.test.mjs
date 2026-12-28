import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'
import { TokenLedger } from '../lib/ledger.js'

const at = iso => Date.parse(iso)
const NOW = at('2026-12-23T04:00:00Z') // 北京时间周三 12:00，空闲时段
const PEAK_TODAY = at('2026-12-23T02:00:00Z')
const PEAK_OLD = at('2026-12-01T02:00:00Z')

function fixture(t) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-token-ledger-history-'))
  t.after(() => fs.rmSync(home, { recursive: true, force: true }))
  fs.mkdirSync(path.join(home, 'sessions'), { recursive: true })
  fs.mkdirSync(path.join(home, 'storages'), { recursive: true })
  return home
}

function header(id, cwd) {
  return {
    type: 'session', version: 4, id, createdAt: PEAK_OLD - 1000, cwd,
    isSeeded: false, delegationDepth: 0, agentPreset: 'standard',
  }
}

function assistant(seq, time, usage) {
  return {
    type: 'assistant/message', seq, time,
    data: {
      turn: 1, step: seq,
      message: {
        role: 'assistant', id: 'message-' + seq,
        source: { kind: 'model', provider: 'deepseek-official', model: 'deepseek-flash' },
      },
      usage,
      stream: [],
    },
  }
}

function title(seq, time, text) {
  return { type: 'session/title', seq, time, data: { title: text, source: { kind: 'user' } } }
}

function writeLog(home, folder, sessionId, lines, options = {}) {
  const directory = path.join(home, 'sessions', folder, sessionId)
  fs.mkdirSync(directory, { recursive: true })
  const filename = options.filename ?? 'session.v4.jsonl'
  const file = path.join(directory, filename)
  const plain = Buffer.from(lines.map(line => JSON.stringify(line)).join('\n') + '\n', 'utf8')
  fs.writeFileSync(file, filename.endsWith('.zstd') ? zlib.zstdCompressSync(plain) : plain)
  if (options.mtime) fs.utimesSync(file, options.mtime / 1000, options.mtime / 1000)
  return file
}

function writeRegistry(home, workspaces) {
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

function workspace(id, title, directory, sessionIds) {
  return {
    id, title, path: directory, sessionIds,
    createdAt: '2026-10-01T00:00:00Z', updatedAt: '2026-12-23T00:00:00Z',
  }
}

const HISTORY_USAGE = {
  inputTokens: 1_000_000, outputTokens: 100_000, cacheReadTokens: 200_000,
  cacheWriteTokens: 0, totalTokens: 1_300_000,
}

function buildTwoSessions(home) {
  writeRegistry(home, [
    workspace('ws-alpha', 'Alpha 工作区', 'E:\\Work\\Alpha', ['session-one']),
    workspace('ws-beta', 'Beta 工作区', 'E:\\Work\\Beta', ['session-two']),
  ])
  writeLog(home, '--E-Work-Alpha--', 'session-one', [
    header('session-one', 'E:\\Work\\Alpha'),
    title(1, PEAK_TODAY - 10, '修复登录流程'),
    assistant(2, PEAK_TODAY, HISTORY_USAGE),
  ], { mtime: PEAK_TODAY + 1000 })
  writeLog(home, '--E-Work-Beta--', 'session-two', [
    header('session-two', 'E:\\Work\\Beta'),
    title(1, PEAK_OLD, '旧日对话'),
    assistant(2, PEAK_OLD, {
      inputTokens: 1_000_000, outputTokens: 0, cacheReadTokens: 0,
      cacheWriteTokens: 0, totalTokens: 1_000_000,
    }),
  ], { mtime: PEAK_OLD + 1000 })
}

function historyFile(home) {
  return path.join(home, 'token-ledger', 'history.json')
}

function readHistory(home) {
  return JSON.parse(fs.readFileSync(historyFile(home), 'utf8'))
}

function allSessions(snapshot) {
  return snapshot.workspaces.flatMap(entry => entry.sessions.map(session => ({ workspace: entry, session })))
}

function close(actual, expected, epsilon = 1e-9) {
  assert.ok(Math.abs(actual - expected) <= epsilon, `expected ${actual} to be within ${epsilon} of ${expected}`)
}

test('首次同步写入独立历史账本，保存会话名、工作区名与完整用量', t => {
  const home = fixture(t)
  buildTwoSessions(home)
  const ledger = new TokenLedger({ home, now: () => NOW })
  const snapshot = ledger.snapshot({ range: 'all' })

  assert.equal(snapshot.totals.calls, 2)
  assert.equal(snapshot.diagnostics.historySessions, 2)
  assert.equal(snapshot.diagnostics.sourceDeletedSessions, 0)
  assert.equal(snapshot.diagnostics.tombstones, 0)

  const book = readHistory(home)
  assert.equal(book.version, 1)
  assert.deepEqual(Object.keys(book.records).sort(), ['session-one', 'session-two'])
  assert.deepEqual(book.tombstones, {})

  const one = book.records['session-one']
  assert.equal(one.title, '修复登录流程')
  assert.equal(one.workspaceKey, 'workspace:ws-alpha')
  assert.equal(one.workspaceTitle, 'Alpha 工作区')
  assert.equal(one.workspacePath, 'E:\\Work\\Alpha')
  assert.equal(one.sourcePresent, true)
  assert.equal(one.sourceDeletedAt, null)
  assert.deepEqual(one.usage, [{
    time: PEAK_TODAY,
    provider: 'deepseek-official',
    model: 'deepseek-flash',
    usage: {
      inputTokens: 1_000_000,
      outputTokens: 100_000,
      cacheReadTokens: 200_000,
      cacheWriteTokens: 0,
    },
  }])

  const before = fs.statSync(historyFile(home)).mtimeMs
  const raw = fs.readFileSync(historyFile(home), 'utf8')
  const second = ledger.snapshot({ range: 'all' })
  assert.equal(second.totals.calls, 2)
  assert.equal(fs.statSync(historyFile(home)).mtimeMs, before, '无变化时不应反复重写历史文件')
  assert.equal(fs.readFileSync(historyFile(home), 'utf8'), raw)
})

test('会话改名与工作区改名会同步更新到历史记录', t => {
  const home = fixture(t)
  buildTwoSessions(home)
  const ledger = new TokenLedger({ home, now: () => NOW })
  ledger.snapshot({ range: 'all' })
  assert.equal(readHistory(home).records['session-one'].title, '修复登录流程')

  writeRegistry(home, [
    workspace('ws-alpha', 'Alpha 新名称', 'E:\\Work\\Alpha', ['session-one']),
  ])
  writeLog(home, '--E-Work-Alpha--', 'session-one', [
    header('session-one', 'E:\\Work\\Alpha'),
    title(1, PEAK_TODAY - 10, '新的会话名称'),
    assistant(2, PEAK_TODAY, HISTORY_USAGE),
  ], { mtime: PEAK_TODAY + 5000 })
  ledger.snapshot({ range: 'all' })

  const one = readHistory(home).records['session-one']
  assert.equal(one.title, '新的会话名称')
  assert.equal(one.workspaceTitle, 'Alpha 新名称')
})

test('DSH 删除会话后保留总数据、今日数据、趋势、会话名和工作区名', t => {
  const home = fixture(t)
  buildTwoSessions(home)
  const ledger = new TokenLedger({ home, now: () => NOW })
  const before = ledger.snapshot({ range: 'all' })
  const beforeToday = ledger.snapshot({ range: 'today' })

  fs.rmSync(path.join(home, 'sessions', '--E-Work-Alpha--'), { recursive: true, force: true })
  // 连工作区注册表也清空，验证历史分组和名称不依赖当前 DSH 索引。
  writeRegistry(home, [])

  const after = ledger.snapshot({ range: 'all' })
  const afterToday = ledger.snapshot({ range: 'today' })
  assert.deepEqual(after.totals, before.totals)
  assert.deepEqual(afterToday.totals, beforeToday.totals)
  assert.deepEqual(after.trend, before.trend)
  assert.equal(after.diagnostics.scannedFiles, 1)
  assert.equal(after.diagnostics.sessionsOnDisk, 1)
  assert.equal(after.diagnostics.historySessions, 2)
  assert.equal(after.diagnostics.sourceDeletedSessions, 1)
  assert.equal(after.diagnostics.tombstones, 0)

  const alpha = after.workspaces.find(entry => entry.title === 'Alpha 工作区')
  const beta = after.workspaces.find(entry => entry.title === 'Beta 工作区')
  assert.ok(alpha, '已删除来源的工作区名必须继续显示')
  assert.ok(beta)
  assert.equal(alpha.registered, false)
  assert.equal(beta.registered, false)
  const one = alpha.sessions.find(session => session.id === 'session-one')
  const two = beta.sessions.find(session => session.id === 'session-two')
  assert.ok(one)
  assert.equal(one.title, '修复登录流程')
  assert.equal(one.workspaceTitle, 'Alpha 工作区')
  assert.equal(one.workspacePath, 'E:\\Work\\Alpha')
  assert.equal(one.sourcePresent, false)
  assert.equal(one.sourceDeletedAt, NOW)
  assert.equal(one.calls, 1)
  assert.equal(two.sourcePresent, true)

  const book = readHistory(home)
  assert.equal(book.records['session-one'].sourcePresent, false)
  assert.equal(book.records['session-one'].sourceDeletedAt, NOW)
  assert.equal(book.records['session-one'].title, '修复登录流程')
  assert.equal(book.records['session-one'].workspaceTitle, 'Alpha 工作区')

  // 重启插件实例（新的 TokenLedger）后仍从磁盘历史账本汇总。
  const reloaded = new TokenLedger({ home, now: () => NOW + 60_000 })
  const persisted = reloaded.snapshot({ range: 'all' })
  assert.deepEqual(persisted.totals, before.totals)
  const persistedOne = allSessions(persisted)
    .find(item => item.session.id === 'session-one')
  assert.equal(persistedOne.session.sourcePresent, false)
  assert.equal(persistedOne.session.title, '修复登录流程')
  assert.equal(persistedOne.workspace.title, 'Alpha 工作区')
  assert.equal(persisted.diagnostics.sourceDeletedSessions, 1)
})

test('插件内删除记录才扣减总数据，tombstone 阻止日志自动恢复', t => {
  const home = fixture(t)
  writeRegistry(home, [
    workspace('ws-alpha', 'Alpha 工作区', 'E:\\Work\\Alpha', ['session-one', 'session-two']),
  ])
  writeLog(home, '--E-Work-Alpha--', 'session-one', [
    header('session-one', 'E:\\Work\\Alpha'),
    title(1, PEAK_TODAY - 10, '待删除对话'),
    assistant(2, PEAK_TODAY, HISTORY_USAGE),
    assistant(3, PEAK_TODAY + 1000, HISTORY_USAGE),
  ], { mtime: PEAK_TODAY + 2000 })
  writeLog(home, '--E-Work-Alpha--', 'session-two', [
    header('session-two', 'E:\\Work\\Alpha'),
    title(1, PEAK_TODAY - 10, '保留对话'),
    assistant(2, PEAK_TODAY + 2000, {
      inputTokens: 1_000_000, outputTokens: 0, cacheReadTokens: 0,
      cacheWriteTokens: 0, totalTokens: 1_000_000,
    }),
  ], { mtime: PEAK_TODAY + 3000 })
  const ledger = new TokenLedger({ home, now: () => NOW })
  const before = ledger.snapshot({ range: 'today' })
  const one = allSessions(before).find(item => item.session.id === 'session-one').session
  const two = allSessions(before).find(item => item.session.id === 'session-two').session
  assert.equal(one.calls, 2)
  assert.equal(before.totals.calls, 3)

  assert.equal(ledger.deleteHistoryRecord('session-one'), true)
  let book = readHistory(home)
  assert.equal(Object.hasOwn(book.records, 'session-one'), false)
  assert.equal(book.tombstones['session-one'], NOW)
  assert.equal(Object.hasOwn(book.records, 'session-two'), true)

  const after = ledger.snapshot({ range: 'today' })
  assert.equal(after.totals.calls, 1)
  assert.equal(after.totals.sessions, 1)
  assert.deepEqual(after.totals.tokens, two.tokens)
  close(after.totals.cost.total, two.cost.total, 1e-6)
  assert.equal(after.trend.at(-1).calls, 1)
  assert.equal(after.totals.calls, before.totals.calls - one.calls)
  close(after.totals.cost.total, before.totals.cost.total - one.cost.total, 1e-6)
  assert.equal(after.diagnostics.sessionsOnDisk, 2)
  assert.equal(after.diagnostics.historySessions, 1)
  assert.equal(after.diagnostics.sourceDeletedSessions, 0)
  assert.equal(after.diagnostics.tombstones, 1)
  assert.deepEqual(allSessions(after).map(item => item.session.id), ['session-two'])

  assert.equal(ledger.deleteHistoryRecord('session-one'), false)
  assert.equal(ledger.deleteHistoryRecord('not-exist'), false)

  // DSH 日志仍在时重启插件，也不会把已删除记录重新导入。
  const reloaded = new TokenLedger({ home, now: () => NOW + 120_000 })
  const stillGone = reloaded.snapshot({ range: 'today' })
  assert.equal(stillGone.totals.calls, 1)
  assert.equal(stillGone.diagnostics.tombstones, 1)
  assert.deepEqual(allSessions(stillGone).map(item => item.session.id), ['session-two'])

  // 日志即使被删除后又重新出现，tombstone 仍生效。
  fs.rmSync(path.join(home, 'sessions', '--E-Work-Alpha--', 'session-one'), { recursive: true, force: true })
  writeLog(home, '--E-Work-Alpha--', 'session-one', [
    header('session-one', 'E:\\Work\\Alpha'),
    title(1, PEAK_TODAY, '重新出现的日志'),
    assistant(2, PEAK_TODAY + 4000, HISTORY_USAGE),
  ], { mtime: PEAK_TODAY + 5000 })
  const reappeared = new TokenLedger({ home, now: () => NOW + 180_000 }).snapshot({ range: 'today' })
  assert.equal(reappeared.totals.calls, 1)
  assert.equal(reappeared.diagnostics.sessionsOnDisk, 2)
  assert.equal(reappeared.diagnostics.historySessions, 1)
  assert.equal(reappeared.diagnostics.tombstones, 1)

  // 再在插件里删除剩余一条后，账单归零，历史为空，两个 tombstone 持久化。
  assert.equal(reloaded.deleteHistoryRecord('session-two'), true)
  const empty = reloaded.snapshot({ range: 'today' })
  assert.equal(empty.totals.calls, 0)
  assert.equal(empty.totals.cost.total, 0)
  assert.equal(empty.totals.sessions, 0)
  assert.equal(empty.diagnostics.historySessions, 0)
  assert.equal(empty.diagnostics.tombstones, 2)
  book = readHistory(home)
  assert.deepEqual(book.records, {})
  assert.deepEqual(Object.keys(book.tombstones).sort(), ['session-one', 'session-two'])

  const afterRestart = new TokenLedger({ home, now: () => NOW + 240_000 }).snapshot({ range: 'all' })
  assert.equal(afterRestart.totals.calls, 0)
  assert.equal(afterRestart.diagnostics.historySessions, 0)
  assert.equal(afterRestart.diagnostics.tombstones, 2)
})

test('损坏的历史账本先备份再重建，不丢失可读日志', t => {
  const home = fixture(t)
  buildTwoSessions(home)
  const file = historyFile(home)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, '{ broken history')

  const ledger = new TokenLedger({ home, now: () => NOW })
  const snapshot = ledger.snapshot({ range: 'all' })
  const warning = snapshot.diagnostics.warnings.find(item => item.code === 'HISTORY_CORRUPT')
  assert.ok(warning)
  assert.equal(warning.file, `history.json.corrupt-${NOW}`)
  const backup = `${file}.corrupt-${NOW}`
  assert.equal(fs.readFileSync(backup, 'utf8'), '{ broken history')
  assert.equal(snapshot.totals.calls, 2)
  assert.equal(snapshot.diagnostics.historySessions, 2)
  assert.equal(readHistory(home).version, 1)
  assert.equal(readHistory(home).records['session-one'].title, '修复登录流程')

  const next = ledger.snapshot({ range: 'all' })
  assert.equal(next.totals.calls, 2)
  assert.equal(next.diagnostics.warnings.some(item => item.code === 'HISTORY_CORRUPT'), false)
  assert.equal(fs.existsSync(backup), true)
})

test('日志暂时读不出时保留历史且不误标来源已删除，恢复后更新标题', t => {
  const home = fixture(t)
  writeRegistry(home, [
    workspace('ws-alpha', 'Alpha 工作区', 'E:\\Work\\Alpha', ['session-one']),
  ])
  const file = writeLog(home, '--E-Work-Alpha--', 'session-one', [
    header('session-one', 'E:\\Work\\Alpha'),
    title(1, PEAK_TODAY - 10, '原始标题'),
    assistant(2, PEAK_TODAY, HISTORY_USAGE),
  ], { filename: 'session.v4.jsonl.zstd', mtime: PEAK_TODAY + 1000 })
  const ledger = new TokenLedger({ home, now: () => NOW })
  const first = ledger.snapshot({ range: 'all' })
  assert.equal(first.totals.calls, 1)

  fs.writeFileSync(file, Buffer.from('temporarily unreadable compressed data'))
  const stale = ledger.snapshot({ range: 'all' })
  assert.equal(stale.diagnostics.warnings[0].code, 'FILE_STALE')
  assert.equal(stale.totals.calls, 1)
  assert.equal(stale.diagnostics.sourceDeletedSessions, 0)
  const staleOne = allSessions(stale).find(item => item.session.id === 'session-one').session
  assert.equal(staleOne.sourcePresent, true)
  assert.equal(staleOne.title, '原始标题')

  writeLog(home, '--E-Work-Alpha--', 'session-one', [
    header('session-one', 'E:\\Work\\Alpha'),
    title(1, PEAK_TODAY - 10, '恢复后的标题'),
    assistant(2, PEAK_TODAY, HISTORY_USAGE),
  ], { filename: 'session.v4.jsonl.zstd', mtime: PEAK_TODAY + 9000 })
  const recovered = ledger.snapshot({ range: 'all' })
  assert.deepEqual(recovered.diagnostics.warnings, [])
  assert.equal(recovered.diagnostics.sourceDeletedSessions, 0)
  const recoveredOne = allSessions(recovered).find(item => item.session.id === 'session-one').session
  assert.equal(recoveredOne.sourcePresent, true)
  assert.equal(recoveredOne.title, '恢复后的标题')
  assert.equal(readHistory(home).records['session-one'].title, '恢复后的标题')
})
