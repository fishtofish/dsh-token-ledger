/**
 * 独立的插件历史账本。
 *
 * 位置：<DSH_HOME>/token-ledger/history.json
 * 账本是统计的唯一真相源：DSH 删除会话日志后，记录继续保留；只有在插件里删除记录
 * 才会从总数据中扣除。记录内容只有会话/工作区元数据与 Token 用量（不含消息正文）。
 */
import fs from 'node:fs'
import path from 'node:path'

export const HISTORY_VERSION = 1

function emptyHistory() {
  // 使用无原型对象，避免会话 ID 恰好是 __proto__ / constructor 时污染查找表。
  return {
    version: HISTORY_VERSION,
    records: Object.create(null),
    tombstones: Object.create(null),
  }
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

export class HistoryBook {
  constructor({ file, now = () => Date.now() } = {}) {
    if (typeof file !== 'string' || !file) throw new Error('HistoryBook requires a file path')
    this.file = file
    this.now = now
    this.loaded = false
    this.dirty = false
    this.data = emptyHistory()
    this.warnings = []
  }

  get value() {
    if (!this.loaded) this.#load()
    return this.data
  }

  #load() {
    this.loaded = true
    this.warnings = []
    let raw
    try {
      raw = fs.readFileSync(this.file, 'utf8')
    } catch (error) {
      if (error?.code === 'ENOENT') return
      this.warnings.push({
        code: 'HISTORY_UNREADABLE',
        file: path.basename(this.file),
        detail: error?.message || String(error),
      })
      return
    }
    try {
      const parsed = JSON.parse(raw)
      if (!isPlainObject(parsed) || !isPlainObject(parsed.records) || !isPlainObject(parsed.tombstones)) {
        throw new Error('历史记录文件结构无效')
      }
      this.data = {
        version: HISTORY_VERSION,
        records: Object.assign(Object.create(null), parsed.records),
        tombstones: Object.assign(Object.create(null), parsed.tombstones),
      }
    } catch (error) {
      // 损坏的历史文件不能被静默覆盖：先保留一份可人工恢复的副本，再建立空账本。
      const backup = `${this.file}.corrupt-${this.now()}`
      let backupName = path.basename(backup)
      try {
        fs.mkdirSync(path.dirname(this.file), { recursive: true })
        fs.renameSync(this.file, backup)
      } catch {
        backupName = path.basename(this.file)
      }
      this.data = emptyHistory()
      this.dirty = true
      this.warnings.push({
        code: 'HISTORY_CORRUPT',
        file: backupName,
        detail: error?.message || String(error),
      })
    }
  }

  markDirty() {
    this.dirty = true
  }

  /** 原子写入；没有改动时直接返回。写入失败保留 dirty 标记，下一次同步会重试。 */
  flush() {
    if (!this.loaded) this.#load()
    if (!this.dirty) return
    fs.mkdirSync(path.dirname(this.file), { recursive: true })
    const temporary = `${this.file}.${process.pid}.${Date.now()}.tmp`
    try {
      fs.writeFileSync(temporary, JSON.stringify(this.data, null, 2) + '\n', 'utf8')
      fs.renameSync(temporary, this.file)
      this.dirty = false
    } catch (error) {
      try { fs.rmSync(temporary, { force: true }) } catch {}
      throw error
    }
  }
}
