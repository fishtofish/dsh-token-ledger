/**
 * 会话用量账本。
 *
 * 读取 <DSH_HOME>/sessions 下的持久化会话日志，只提取事件类型、时间、标题、模型与
 * TokenUsage，不读取消息正文、不修改任何会话文件。同步结果写入插件自己的历史账本
 * <DSH_HOME>/token-ledger/history.json：删除 DSH 会话不会让历史用量消失，只有在
 * 插件里删除记录才会从总数据中扣除。
 */
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import {
  chinaDayStart,
  chinaParts,
  getPricingInfo,
  priceUsage,
} from './pricing.js'
import { HistoryBook } from './history.js'

const DAY_MS = 86_400_000
const RANGE_DAYS = { '7d': 7, '30d': 30 }
const RANGE_NAMES = new Set(['all', 'today', '7d', '30d'])
const LOG_FILE_RE = /^session(?:\.v\d+)?\.jsonl(?:\.zstd|\.zst)?$/

function emptyTokens() {
  return { inputMiss: 0, inputHit: 0, output: 0, total: 0 }
}

function emptyCost() {
  return {
    total: 0,
    inputMiss: 0,
    inputHit: 0,
    output: 0,
    cacheSaved: 0,
    offPeakSaved: 0,
  }
}

function emptyAggregate() {
  return {
    tokens: emptyTokens(),
    cost: emptyCost(),
    calls: 0,
    unpriced: { tokens: 0, calls: 0, models: new Set() },
  }
}

function addTokens(target, tokens) {
  target.inputMiss += tokens.inputMiss
  target.inputHit += tokens.inputHit
  target.output += tokens.output
  target.total += tokens.total
}

function addCost(target, cost) {
  target.total += cost.total
  target.inputMiss += cost.inputMiss
  target.inputHit += cost.inputHit
  target.output += cost.output
  target.cacheSaved += cost.cacheSaved
  target.offPeakSaved += cost.offPeakSaved
}

function addRecord(aggregate, record) {
  aggregate.calls += 1
  addTokens(aggregate.tokens, record.tokens)
  if (record.price.priced) {
    addCost(aggregate.cost, record.price.cost)
  } else {
    aggregate.unpriced.tokens += record.tokens.total
    aggregate.unpriced.calls += 1
    aggregate.unpriced.models.add(record.price.provider + '/' + record.price.model)
  }
}

function mergeAggregate(target, source) {
  target.calls += source.calls
  addTokens(target.tokens, source.tokens)
  addCost(target.cost, source.cost)
  target.unpriced.tokens += source.unpriced.tokens
  target.unpriced.calls += source.unpriced.calls
  for (const model of source.unpriced.models) target.unpriced.models.add(model)
  return target
}

function roundedCost(cost) {
  const round = value => Math.round((value + Number.EPSILON) * 1e6) / 1e6
  return {
    total: round(cost.total),
    inputMiss: round(cost.inputMiss),
    inputHit: round(cost.inputHit),
    output: round(cost.output),
    cacheSaved: round(cost.cacheSaved),
    offPeakSaved: round(cost.offPeakSaved),
  }
}

function publicAggregate(aggregate) {
  return {
    tokens: { ...aggregate.tokens },
    cost: roundedCost(aggregate.cost),
    calls: aggregate.calls,
    unpriced: {
      tokens: aggregate.unpriced.tokens,
      calls: aggregate.unpriced.calls,
      models: [...aggregate.unpriced.models].sort(),
    },
  }
}

function normalizeCwd(value) {
  if (typeof value !== 'string' || !value.trim()) return ''
  let resolved
  try {
    resolved = path.resolve(value)
  } catch {
    resolved = value
  }
  const normalized = resolved.replace(/\\/g, '/').replace(/\/+$/, '')
  return process.platform === 'win32' ? normalized.toLowerCase() : normalized
}

function titleFromCwd(cwd) {
  if (typeof cwd !== 'string' || !cwd.trim()) return '未知工作区'
  const trimmed = cwd.replace(/[\\/]+$/, '')
  return trimmed.split(/[\\/]/).filter(Boolean).at(-1) || trimmed || '未知工作区'
}

function pathLookupKeys(value) {
  const out = new Set()
  if (typeof value !== 'string' || !value.trim()) return out
  const raw = value.replace(/\\/g, '/').replace(/\/+$/, '')
  out.add((process.platform === 'win32' ? raw.toLowerCase() : raw))
  out.add(normalizeCwd(value))
  return out
}

function numberOrZero(value) {
  return Number.isFinite(value) && value > 0 ? value : 0
}

function timestampOrNull(value) {
  return Number.isFinite(value) && value > 0 ? value : null
}

function decodeLog(file, buffer) {
  if (/\.(?:zstd|zst)$/i.test(file)) {
    if (typeof zlib.zstdDecompressSync !== 'function') {
      throw new Error('当前 Node 运行时不支持 zstd 解压')
    }
    return zlib.zstdDecompressSync(buffer).toString('utf8')
  }
  return buffer.toString('utf8')
}

/**
 * 解析单个持久化会话文件。导出的纯函数便于用合成日志做计价测试。
 *
 * 分叉会话的日志可能带有继承的事件前缀；`session/end-seed {inherited:true}`
 * 标记了继承切点，切点之前的父会话用量不重复计入子会话。
 */
export function parseSessionLog(file) {
  const buffer = fs.readFileSync(file)
  const text = decodeLog(file, buffer)
  let header = null
  let title = null
  let parseErrors = 0
  let lastEventTime = 0
  let latestSeq = -1
  let inheritedCut = null
  const rawUsage = []

  for (const rawLine of text.split('\n')) {
    const line = rawLine.trim()
    if (!line) continue
    let event
    try {
      event = JSON.parse(line)
    } catch {
      parseErrors += 1
      continue
    }
    if (!event || typeof event !== 'object' || typeof event.type !== 'string') continue

    if (event.type === 'session' && event.version !== undefined) {
      if (!header) header = event
      continue
    }
    if (Number.isFinite(event.seq) && event.seq > latestSeq) latestSeq = event.seq
    if (Number.isFinite(event.time) && event.time > lastEventTime) lastEventTime = event.time

    if (event.type === 'session/title') {
      const next = typeof event.data?.title === 'string' ? event.data.title.trim() : ''
      if (next) title = next.slice(0, 160)
      continue
    }
    if (event.type === 'session/end-seed' && event.data?.inherited === true) {
      inheritedCut = Number.isFinite(event.seq) ? event.seq : inheritedCut
      continue
    }
    if (event.type === 'assistant/message') {
      const time = timestampOrNull(event.time)
      if (time === null || !event.data?.usage) continue
      rawUsage.push({
        seq: Number.isFinite(event.seq) ? event.seq : null,
        kind: 'assistant',
        time,
        provider: event.data.message?.source?.provider,
        model: event.data.message?.source?.model,
        usage: event.data.usage,
      })
      continue
    }
    if (event.type === 'compaction/summary') {
      const time = timestampOrNull(event.time)
      if (time === null || !event.data?.usage) continue
      rawUsage.push({
        seq: Number.isFinite(event.seq) ? event.seq : null,
        kind: 'compaction',
        time,
        provider: event.data.provider,
        model: event.data.model,
        usage: event.data.usage,
      })
    }
  }

  const directoryId = path.basename(path.dirname(file))
  const sessionId = typeof header?.id === 'string' && header.id
    ? header.id
    : directoryId.startsWith('session-') ? directoryId : directoryId
  const createdAt = timestampOrNull(header?.createdAt) ?? timestampOrNull(lastEventTime)
  const records = []
  let skippedInherited = 0
  for (const item of rawUsage) {
    if (inheritedCut !== null && item.seq !== null && item.seq < inheritedCut) {
      skippedInherited += 1
      continue
    }
    const price = priceUsage({
      provider: item.provider,
      model: item.model,
      time: item.time,
      usage: item.usage,
    })
    if (price.tokens.total <= 0) continue
    records.push({
      seq: item.seq,
      kind: item.kind,
      time: item.time,
      tokens: price.tokens,
      price,
    })
  }

  return {
    file,
    sessionId,
    createdAt,
    updatedAt: timestampOrNull(lastEventTime) ?? createdAt ?? Date.now(),
    title: title || null,
    cwd: typeof header?.cwd === 'string' ? header.cwd : '',
    parentSession: typeof header?.parentSession === 'string' ? header.parentSession : null,
    origin: typeof header?.origin === 'string' ? header.origin : null,
    delegationDepth: Number.isFinite(header?.delegationDepth) ? header.delegationDepth : 0,
    isSeeded: header?.isSeeded === true,
    inheritedCut,
    skippedInherited,
    parseErrors,
    latestSeq,
    records,
  }
}

function listLogFiles(root) {
  const files = []
  const visit = directory => {
    let entries
    try {
      entries = fs.readdirSync(directory, { withFileTypes: true })
    } catch {
      return
    }
    for (const entry of entries) {
      const target = path.join(directory, entry.name)
      if (entry.isDirectory()) visit(target)
      else if (entry.isFile() && LOG_FILE_RE.test(entry.name)) files.push(target)
    }
  }
  visit(root)
  files.sort()
  return files
}

/** 日志读取失败时，用目录名（DSH 用 session-<id> 作目录名）或文件名推断会话 ID。 */
function sessionIdFromLogFile(file) {
  const directory = path.basename(path.dirname(file))
  if (/^session-[0-9a-z-]+$/i.test(directory)) return directory
  return path.basename(file).replace(/\.jsonl(?:\.zstd|\.zst)?$/i, '')
}

function safeReadRegistry(file) {
  let stat
  try {
    stat = fs.statSync(file)
  } catch (error) {
    if (error?.code === 'ENOENT') return { list: [], archivedIds: new Set(), stat: null, error: null }
    return { list: [], archivedIds: new Set(), stat: null, error: error?.message || String(error) }
  }
  try {
    const data = JSON.parse(fs.readFileSync(file, 'utf8'))
    const table = data?.tables?.workspaces && typeof data.tables.workspaces === 'object'
      ? data.tables.workspaces
      : {}
    const environments = data?.tables?.environments && typeof data.tables.environments === 'object'
      ? data.tables.environments
      : {}
    const preferredOrder = Array.isArray(data?.global?.workspaceIds) ? data.global.workspaceIds : []
    const ids = [...new Set([...preferredOrder, ...Object.keys(table)])]
    const list = []
    for (const id of ids) {
      const item = table[id]
      if (!item || typeof item !== 'object') continue
      // DSH 0.4 起 workspace 存储域升为 v3：工作区记录不再带 path，主目录位于
      // defaultEnvironmentId 指向的 environment.resources 中。保留 v2 的 item.path 读取以兼容旧文件。
      const environment = typeof item.defaultEnvironmentId === 'string'
        ? environments[item.defaultEnvironmentId]
        : undefined
      const primaryResource = Array.isArray(environment?.resources)
        ? environment.resources.find(resource => resource?.kind === 'dir' && typeof resource.path === 'string' && resource.path.trim())
        : undefined
      const workspacePath = typeof item.path === 'string'
        ? item.path
        : typeof primaryResource?.path === 'string' ? primaryResource.path : ''
      list.push({
        id,
        path: workspacePath,
        title: (typeof item.title === 'string' && item.title.trim()) || titleFromCwd(workspacePath),
        sessionIds: Array.isArray(item.sessionIds) ? item.sessionIds.filter(value => typeof value === 'string') : [],
        order: list.length,
      })
    }
    const archivedIds = new Set(Array.isArray(data?.global?.archivedSessionIds) ? data.global.archivedSessionIds : [])
    return { list, archivedIds, stat, error: null }
  } catch (error) {
    return { list: [], archivedIds: new Set(), stat: null, error: error?.message || String(error) }
  }
}

function trendDateKeys(todayStart, days) {
  const keys = []
  const base = todayStart + 8 * 3_600_000
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    keys.push(new Date(base - offset * DAY_MS).toISOString().slice(0, 10))
  }
  return keys
}

export class TokenLedger {
  constructor({ home, now = () => Date.now(), trendDays = 14 } = {}) {
    if (typeof home !== 'string' || !home) throw new Error('TokenLedger requires a DSH home directory')
    this.home = home
    this.sessionsRoot = path.join(home, 'sessions')
    this.workspaceFile = path.join(home, 'storages', 'workspace.json')
    this.now = now
    this.trendDays = trendDays
    this.files = new Map()
    this.registryCache = null
    this.historyBook = new HistoryBook({
      file: path.join(home, 'token-ledger', 'history.json'),
      now,
    })
  }

  #collectSessions() {
    const files = listLogFiles(this.sessionsRoot)
    const present = new Set(files)
    for (const cachedPath of [...this.files.keys()]) {
      if (!present.has(cachedPath)) this.files.delete(cachedPath)
    }

    const warnings = []
    const candidates = []
    const presentSessionIds = new Set()
    for (const file of files) {
      let stat
      try {
        stat = fs.statSync(file)
      } catch {
        continue
      }
      const previous = this.files.get(file)
      if (previous && previous.mtimeMs === stat.mtimeMs && previous.size === stat.size) {
        if (previous.record) {
          presentSessionIds.add(previous.record.sessionId)
          candidates.push({ ...previous, file })
        }
        else if (previous.error) {
          presentSessionIds.add(sessionIdFromLogFile(file))
          warnings.push({ code: 'FILE_UNREADABLE', file: path.basename(file), detail: previous.error })
        }
        continue
      }

      try {
        const record = parseSessionLog(file)
        const entry = { mtimeMs: stat.mtimeMs, size: stat.size, record, error: null }
        this.files.set(file, entry)
        presentSessionIds.add(record.sessionId)
        candidates.push({ ...entry, file })
      } catch (error) {
        // 活跃日志可能正处于压缩替换的瞬间：有上一份有效结果时保留它，但必须让调用方知道
        // 当前文件读不出来、页面展示的是上一次成功解析的数据；下一轮仍会重试。
        const message = error?.message || String(error)
        if (previous?.record) {
          presentSessionIds.add(previous.record.sessionId)
          candidates.push({ ...previous, file })
          warnings.push({ code: 'FILE_STALE', file: path.basename(file), detail: message })
        } else {
          presentSessionIds.add(sessionIdFromLogFile(file))
          this.files.set(file, { mtimeMs: stat.mtimeMs, size: stat.size, record: null, error: message })
          warnings.push({ code: 'FILE_UNREADABLE', file: path.basename(file), detail: message })
        }
      }
    }

    // 同一会话可能因目录迁移留下多份日志；保留最新、最完整的一份。
    const byId = new Map()
    for (const candidate of candidates) {
      const record = candidate.record
      const existing = byId.get(record.sessionId)
      if (!existing
        || candidate.mtimeMs > existing.mtimeMs
        || (candidate.mtimeMs === existing.mtimeMs && record.records.length > existing.record.records.length)) {
        byId.set(record.sessionId, candidate)
      }
    }
    const sessions = [...byId.values()].map(candidate => candidate.record)
    for (const session of sessions) {
      if (session.parseErrors > 0) {
        warnings.push({ code: 'LINES_SKIPPED', file: path.basename(session.file), detail: String(session.parseErrors) })
      }
    }
    return { sessions, warnings, scannedFiles: files.length, presentSessionIds }
  }

  #registry() {
    const previous = this.registryCache?.value
    let stat = null
    let statFailure = null
    try {
      stat = fs.statSync(this.workspaceFile)
    } catch (error) {
      if (error?.code !== 'ENOENT') statFailure = error?.message || String(error)
    }
    if (!stat) {
      if (statFailure) {
        return previous
          ? { ...previous, error: statFailure }
          : { list: [], archivedIds: new Set(), stat: null, error: statFailure }
      }
      // 首次启动时尚无工作区索引不算异常；曾经读到过索引、现在文件却消失，必须提示可能已陈旧。
      if (previous) return { ...previous, error: 'workspace.json is missing' }
      return { list: [], archivedIds: new Set(), stat: null, error: null }
    }
    if (this.registryCache && this.registryCache.stat
      && this.registryCache.stat.mtimeMs === stat.mtimeMs && this.registryCache.stat.size === stat.size) {
      return this.registryCache.value
    }
    const value = safeReadRegistry(this.workspaceFile)
    // 瞬时解析失败时保留上一份可用工作区表，同时把 error 带给上层生成警告；
    // 不更新缓存时间戳，下一轮仍会重试。
    if (value.error) {
      return previous
        ? { ...previous, error: value.error }
        : value
    }
    if (value.stat) this.registryCache = { stat: value.stat, value }
    return value
  }

  #workspaceContext(registry) {
    const workspaceBySessionId = new Map()
    const workspaceByPath = new Map()
    const workspaceBases = new Map()
    for (const workspace of registry.list) {
      const key = 'workspace:' + workspace.id
      workspaceBases.set(key, {
        key,
        id: workspace.id,
        title: workspace.title,
        path: workspace.path,
        registered: true,
        order: workspace.order,
      })
      for (const id of workspace.sessionIds) {
        if (!workspaceBySessionId.has(id)) workspaceBySessionId.set(id, workspace.id)
      }
      for (const lookup of pathLookupKeys(workspace.path)) {
        if (!workspaceByPath.has(lookup)) workspaceByPath.set(lookup, workspace.id)
      }
    }
    return { workspaceBySessionId, workspaceByPath, workspaceBases }
  }

  #resolveSessionWorkspace(session, existing, context) {
    let workspaceId = context.workspaceBySessionId.get(session.sessionId)
    if (!workspaceId) {
      for (const lookup of pathLookupKeys(session.cwd)) {
        const candidate = context.workspaceByPath.get(lookup)
        if (candidate) { workspaceId = candidate; break }
      }
    }
    if (workspaceId) {
      const base = context.workspaceBases.get('workspace:' + workspaceId)
      if (base) return { key: base.key, id: base.id, title: base.title, path: base.path, registered: true }
    }
    // 当前工作区索引里找不到对应工作区时，优先沿用历史里已经保存的工作区身份与名称，
    // 不能因为 DSH 索引清空或工作区被移除，就把历史分组改写成目录名。
    if (existing && typeof existing.workspaceKey === 'string' && existing.workspaceKey) {
      const known = context.workspaceBases.get(existing.workspaceKey)
      if (known) {
        return { key: known.key, id: known.id, title: known.title, path: known.path, registered: true }
      }
      const cwdKey = 'orphan:' + (normalizeCwd(session.cwd) || 'unknown')
      const sameOrphan = existing.workspaceKey === cwdKey
      if (!existing.workspaceKey.startsWith('orphan:') || sameOrphan) {
        const storedTitle = typeof existing.workspaceTitle === 'string' && existing.workspaceTitle.trim()
          ? existing.workspaceTitle
          : titleFromCwd(session.cwd)
        return {
          key: existing.workspaceKey,
          id: typeof existing.workspaceId === 'string' && existing.workspaceId ? existing.workspaceId : null,
          title: storedTitle,
          path: typeof existing.workspacePath === 'string' && existing.workspacePath
            ? existing.workspacePath
            : (session.cwd || ''),
          registered: false,
        }
      }
    }
    const cwdKey = normalizeCwd(session.cwd) || 'unknown'
    const key = 'orphan:' + cwdKey
    return {
      key,
      id: null,
      title: existing?.workspaceKey === key && typeof existing.workspaceTitle === 'string'
        ? existing.workspaceTitle
        : titleFromCwd(session.cwd),
      path: session.cwd || '',
      registered: false,
    }
  }

  /**
   * 把当前可读日志合并进历史账本。
   * - 日志存在且可读：刷新标题、工作区、归档状态和完整用量。
   * - 文件路径仍在但暂时读不出：保留原记录，不标记来源删除。
   * - 日志目录已消失：仅把 sourcePresent 置为 false，记录和用量继续保留。
   * - 已在插件里删除（tombstone）：不再从 DSH 日志自动导入。
   */
  #syncHistory(sessions, presentSessionIds, registry, now, warnings) {
    const book = this.historyBook
    const history = book.value
    for (const warning of book.warnings) {
      if (!warnings.some(item => item.code === warning.code && item.file === warning.file && item.detail === warning.detail)) {
        warnings.push({ ...warning })
      }
    }
    const context = this.#workspaceContext(registry)
    let changed = false

    for (const session of sessions) {
      if (Object.hasOwn(history.tombstones, session.sessionId)) continue
      const existing = history.records[session.sessionId]
      const workspace = this.#resolveSessionWorkspace(session, existing, context)
      const next = {
        sessionId: session.sessionId,
        title: session.title || null,
        workspaceKey: workspace.key,
        workspaceId: workspace.id,
        workspaceTitle: workspace.title,
        workspacePath: workspace.path,
        workspaceRegistered: workspace.registered,
        cwd: session.cwd || '',
        createdAt: session.createdAt ?? null,
        updatedAt: session.updatedAt ?? now,
        parentSession: session.parentSession ?? null,
        origin: session.origin ?? null,
        isSeeded: session.isSeeded === true,
        archived: registry.archivedIds.has(session.sessionId),
        sourcePresent: true,
        sourceDeletedAt: null,
        usage: session.records.map(record => ({
          time: record.time,
          provider: record.price.provider,
          model: record.price.model,
          usage: {
            inputTokens: record.tokens.inputMiss,
            outputTokens: record.tokens.output,
            cacheReadTokens: record.tokens.inputHit,
            cacheWriteTokens: 0,
          },
        })),
      }
      if (JSON.stringify(existing) !== JSON.stringify(next)) {
        history.records[session.sessionId] = next
        changed = true
      }
    }

    for (const [sessionId, record] of Object.entries(history.records)) {
      if (record.sourcePresent !== false && !presentSessionIds.has(sessionId)) {
        history.records[sessionId] = { ...record, sourcePresent: false, sourceDeletedAt: now }
        changed = true
      }
    }

    if (changed) book.markDirty()
    if (book.dirty) {
      try {
        book.flush()
        // 损坏文件已经成功备份并重建，提示只需要报一次，避免每轮同步重复出现。
        book.warnings = book.warnings.filter(item => item.code !== 'HISTORY_CORRUPT')
      } catch (error) {
        warnings.push({ code: 'HISTORY_WRITE_FAILED', file: 'history.json', detail: error?.message || String(error) })
      }
    }
    return history
  }

  /**
   * 在插件里删除一条历史记录：记录和用量从内存/磁盘移除，并写入 tombstone，
   * 即使 DSH 会话日志还在或以后重新出现，也不会被自动导入。返回是否确实删除。
   */
  deleteHistoryRecord(sessionId) {
    if (typeof sessionId !== 'string' || !sessionId.trim()) return false
    const book = this.historyBook
    const history = book.value
    if (!Object.hasOwn(history.records, sessionId)) return false
    const previousRecord = history.records[sessionId]
    const hadTombstone = Object.hasOwn(history.tombstones, sessionId)
    const previousTombstone = history.tombstones[sessionId]
    delete history.records[sessionId]
    history.tombstones[sessionId] = this.now()
    book.markDirty()
    try {
      book.flush()
    } catch (error) {
      history.records[sessionId] = previousRecord
      if (hadTombstone) history.tombstones[sessionId] = previousTombstone
      else delete history.tombstones[sessionId]
      book.markDirty()
      throw error
    }
    return true
  }

  /** 同步日志并读取历史账本，按时间范围和北京时间自然日边界汇总。 */
  snapshot({ range = 'all' } = {}) {
    const startedAt = performance.now()
    const selectedRange = RANGE_NAMES.has(range) ? range : 'all'
    const now = this.now()
    const todayStart = chinaDayStart(now)
    const cutoff = selectedRange === 'today'
      ? todayStart
      : RANGE_DAYS[selectedRange] ? todayStart - (RANGE_DAYS[selectedRange] - 1) * DAY_MS : -Infinity

    const { sessions, warnings, scannedFiles, presentSessionIds } = this.#collectSessions()
    const registry = this.#registry()
    if (registry.error) warnings.push({ code: 'REGISTRY_UNREADABLE', file: 'workspace.json', detail: registry.error })
    const history = this.#syncHistory(sessions, presentSessionIds, registry, now, warnings)
    const workspaceBases = this.#workspaceContext(registry).workspaceBases
    const sessionsById = new Map()

    for (const record of Object.values(history.records)) {
      if (!record || typeof record !== 'object' || typeof record.sessionId !== 'string') continue
      if (Object.hasOwn(history.tombstones, record.sessionId)) continue
      const cwd = typeof record.cwd === 'string' ? record.cwd : ''
      const baseKey = typeof record.workspaceKey === 'string' && record.workspaceKey
        ? record.workspaceKey
        : 'orphan:' + (normalizeCwd(cwd) || 'unknown')
      let base = workspaceBases.get(baseKey)
      if (!base) {
        base = {
          key: baseKey,
          id: typeof record.workspaceId === 'string' ? record.workspaceId : null,
          title: (typeof record.workspaceTitle === 'string' && record.workspaceTitle.trim()) || titleFromCwd(cwd),
          path: typeof record.workspacePath === 'string' ? record.workspacePath : cwd,
          registered: false,
          order: Number.MAX_SAFE_INTEGER,
        }
        workspaceBases.set(baseKey, base)
      }

      const pricedRecords = []
      for (const item of Array.isArray(record.usage) ? record.usage : []) {
        if (!item || !Number.isFinite(item.time)) continue
        const price = priceUsage({
          provider: item.provider,
          model: item.model,
          time: item.time,
          usage: item.usage && typeof item.usage === 'object' ? item.usage : {},
        })
        if (price.tokens.total <= 0) continue
        pricedRecords.push({ time: item.time, tokens: price.tokens, price })
      }
      const storedWorkspaceTitle = typeof record.workspaceTitle === 'string' && record.workspaceTitle.trim()
        ? record.workspaceTitle
        : base.title
      sessionsById.set(record.sessionId, {
        baseKey,
        id: record.sessionId,
        // 未命名状态交给 Client 按当前界面语言呈现，Host 不写入中文默认标题。
        title: typeof record.title === 'string' && record.title.trim() ? record.title : null,
        cwd,
        createdAt: Number.isFinite(record.createdAt) ? record.createdAt : null,
        updatedAt: Number.isFinite(record.updatedAt)
          ? record.updatedAt
          : Number.isFinite(record.createdAt) ? record.createdAt : now,
        parentSession: typeof record.parentSession === 'string' ? record.parentSession : null,
        origin: typeof record.origin === 'string' ? record.origin : null,
        seeded: record.isSeeded === true,
        archived: record.archived === true,
        sourcePresent: record.sourcePresent !== false,
        sourceDeletedAt: Number.isFinite(record.sourceDeletedAt) ? record.sourceDeletedAt : null,
        workspaceTitle: storedWorkspaceTitle,
        workspacePath: base.path,
        aggregate: emptyAggregate(),
        pricedRecords,
      })
    }
    const historySessions = [...sessionsById.values()]

    const trendKeys = trendDateKeys(todayStart, this.trendDays)
    const trend = new Map(trendKeys.map(date => [date, { date, cost: 0, tokens: 0, calls: 0 }]))
    const byModel = new Map()
    const totals = emptyAggregate()
    const includeZero = selectedRange === 'all'

    for (const info of historySessions) {
      for (const record of info.pricedRecords) {
        const dayKey = chinaParts(record.time).dateKey
        const day = trend.get(dayKey)
        if (day) {
          day.calls += 1
          day.tokens += record.tokens.total
          if (record.price.priced) day.cost += record.price.cost.total
        }

        if (record.time < cutoff) continue
        addRecord(info.aggregate, record)
        const modelKey = record.price.priced
          ? record.price.model
          : 'unpriced:' + record.price.provider + '/' + record.price.model
        let modelEntry = byModel.get(modelKey)
        if (!modelEntry) {
          modelEntry = {
            id: record.price.model,
            label: record.price.priced ? record.price.modelLabel : '未计价',
            version: record.price.priced ? record.price.modelVersion : null,
            priced: record.price.priced,
            provider: record.price.provider,
            aggregate: emptyAggregate(),
          }
          byModel.set(modelKey, modelEntry)
        }
        addRecord(modelEntry.aggregate, record)
      }
    }

    const workspaceMap = new Map()
    for (const [key, base] of workspaceBases) {
      workspaceMap.set(key, { base, aggregate: emptyAggregate(), sessions: [] })
    }
    for (const info of historySessions) {
      if (!includeZero && info.aggregate.calls === 0) continue
      const workspace = workspaceMap.get(info.baseKey)
      if (!workspace) continue
      workspace.sessions.push(info)
      mergeAggregate(workspace.aggregate, info.aggregate)
      mergeAggregate(totals, info.aggregate)
    }

    let workspaces = [...workspaceMap.values()]
    if (!includeZero) workspaces = workspaces.filter(workspace => workspace.aggregate.calls > 0)

    const sortSessions = (left, right) => (right.aggregate.cost.total - left.aggregate.cost.total)
      || (right.aggregate.tokens.total - left.aggregate.tokens.total)
      || (right.updatedAt - left.updatedAt)
      || left.id.localeCompare(right.id)
    workspaces.sort((left, right) => (right.aggregate.cost.total - left.aggregate.cost.total)
      || (right.aggregate.tokens.total - left.aggregate.tokens.total)
      || (right.sessions.length - left.sessions.length)
      || left.base.order - right.base.order
      || left.base.title.localeCompare(right.base.title, 'zh-CN'))

    const publicWorkspaces = workspaces.map(workspace => {
      const sessionsPublic = workspace.sessions.slice().sort(sortSessions).map(session => ({
        id: session.id,
        title: session.title,
        cwd: session.cwd,
        createdAt: session.createdAt,
        updatedAt: session.updatedAt,
        parentSession: session.parentSession,
        origin: session.origin,
        seeded: session.seeded,
        archived: session.archived,
        sourcePresent: session.sourcePresent,
        sourceDeletedAt: session.sourceDeletedAt,
        workspaceTitle: session.workspaceTitle,
        workspacePath: session.workspacePath,
        ...publicAggregate(session.aggregate),
      }))
      const latest = sessionsPublic.reduce((max, session) => Math.max(max, session.updatedAt || 0), 0)
      return {
        id: workspace.base.id,
        key: workspace.base.key,
        title: workspace.base.title,
        path: workspace.base.path,
        registered: workspace.base.registered,
        ...publicAggregate(workspace.aggregate),
        sessionCount: sessionsPublic.length,
        latestActivityAt: latest || null,
        sessions: sessionsPublic,
      }
    })

    const sessionCount = publicWorkspaces.reduce((sum, workspace) => sum + workspace.sessionCount, 0)
    const latestActivityAt = historySessions.reduce((max, session) => Math.max(max, session.updatedAt || 0), 0) || null
    const sourceDeletedSessions = historySessions.reduce((count, session) => count + (session.sourcePresent ? 0 : 1), 0)

    return {
      generatedAt: now,
      durationMs: Math.round((performance.now() - startedAt) * 10) / 10,
      range: selectedRange,
      timezone: 'Asia/Shanghai',
      pricing: getPricingInfo(),
      totals: {
        ...publicAggregate(totals),
        workspaces: publicWorkspaces.length,
        sessions: sessionCount,
      },
      workspaces: publicWorkspaces,
      trend: trendKeys.map(date => {
        const entry = trend.get(date)
        return { ...entry, cost: Math.round((entry.cost + Number.EPSILON) * 1e6) / 1e6 }
      }),
      byModel: [...byModel.values()].map(model => ({
        id: model.id,
        label: model.label,
        version: model.version,
        priced: model.priced,
        provider: model.provider,
        ...publicAggregate(model.aggregate),
      })).sort((left, right) => right.cost.total - left.cost.total),
      diagnostics: {
        scannedFiles,
        sessionsOnDisk: sessions.length,
        historySessions: historySessions.length,
        sourceDeletedSessions,
        skippedInheritedRecords: sessions.reduce((sum, session) => sum + session.skippedInherited, 0),
        tombstones: Object.keys(history.tombstones).length,
        latestActivityAt,
        warnings,
      },
    }
  }
}
