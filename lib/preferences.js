/**
 * 插件自己的小型用户偏好文件（不属于 DSH profile 配置）。
 *
 * 位置：<DSH_HOME>/token-ledger/preferences.json
 * 放在 Host 侧而不是浏览器 localStorage，避免 DSH Desktop 每次启动端口变化后设置丢失。
 */
import fs from 'node:fs'
import path from 'node:path'

export const DEFAULT_PREFERENCES = Object.freeze({ sessionPanel: true })

export class PreferencesError extends Error {
  constructor(code, message) {
    super(message)
    this.name = 'PreferencesError'
    this.code = code
  }
}

export class Preferences {
  constructor({ home } = {}) {
    if (typeof home !== 'string' || !home) throw new Error('Preferences requires a DSH home directory')
    this.directory = path.join(home, 'token-ledger')
    this.file = path.join(this.directory, 'preferences.json')
  }

  /** 读取偏好；首次运行、文件缺失或内容损坏时回到安全的默认值。 */
  read() {
    let raw
    try {
      raw = fs.readFileSync(this.file, 'utf8')
    } catch {
      return { ...DEFAULT_PREFERENCES }
    }
    try {
      const parsed = JSON.parse(raw)
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return { ...DEFAULT_PREFERENCES }
      return {
        sessionPanel: typeof parsed.sessionPanel === 'boolean'
          ? parsed.sessionPanel
          : DEFAULT_PREFERENCES.sessionPanel,
      }
    } catch {
      return { ...DEFAULT_PREFERENCES }
    }
  }

  /** 验证并原子写入一个或多个已知偏好，返回完整的新值。 */
  update(patch) {
    if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
      throw new PreferencesError('BAD_PREFERENCES', '偏好必须是一个 JSON 对象。')
    }
    if (Object.hasOwn(patch, 'sessionPanel') && typeof patch.sessionPanel !== 'boolean') {
      throw new PreferencesError('BAD_PREFERENCES', 'sessionPanel 必须是布尔值。')
    }
    const next = { ...this.read() }
    if (Object.hasOwn(patch, 'sessionPanel')) next.sessionPanel = patch.sessionPanel
    fs.mkdirSync(this.directory, { recursive: true })
    const temporary = `${this.file}.${process.pid}.${Date.now()}.tmp`
    try {
      fs.writeFileSync(temporary, JSON.stringify(next, null, 2) + '\n', 'utf8')
      fs.renameSync(temporary, this.file)
    } catch (error) {
      try { fs.rmSync(temporary, { force: true }) } catch {}
      throw error
    }
    return next
  }
}
