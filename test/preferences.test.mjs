import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { DEFAULT_PREFERENCES, Preferences, PreferencesError } from '../lib/preferences.js'

function fixture(t) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-token-ledger-prefs-'))
  t.after(() => fs.rmSync(home, { recursive: true, force: true }))
  return home
}

test('偏好默认开启会话侧栏，更新后持久化并在重启实例后保持', t => {
  const home = fixture(t)
  const preferences = new Preferences({ home })
  assert.deepEqual(preferences.read(), { sessionPanel: true })
  assert.deepEqual(DEFAULT_PREFERENCES, { sessionPanel: true })

  assert.deepEqual(preferences.update({ sessionPanel: false }), { sessionPanel: false })
  const file = path.join(home, 'token-ledger', 'preferences.json')
  assert.equal(fs.existsSync(file), true)
  assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), { sessionPanel: false })
  assert.deepEqual(new Preferences({ home }).read(), { sessionPanel: false })

  assert.deepEqual(preferences.update({ sessionPanel: true }), { sessionPanel: true })
  assert.deepEqual(new Preferences({ home }).read(), { sessionPanel: true })
  assert.deepEqual(fs.readdirSync(path.dirname(file)), ['preferences.json'])
})

test('损坏、缺失或类型错误的偏好文件安全回退默认值', t => {
  const home = fixture(t)
  const preferences = new Preferences({ home })
  const directory = path.join(home, 'token-ledger')
  const file = path.join(directory, 'preferences.json')
  fs.mkdirSync(directory, { recursive: true })

  fs.writeFileSync(file, '{ broken json')
  assert.deepEqual(preferences.read(), { sessionPanel: true })
  fs.writeFileSync(file, JSON.stringify({ sessionPanel: 'no' }))
  assert.deepEqual(preferences.read(), { sessionPanel: true })
  fs.writeFileSync(file, JSON.stringify([]))
  assert.deepEqual(preferences.read(), { sessionPanel: true })
  fs.writeFileSync(file, JSON.stringify({ sessionPanel: false, futureOption: 123 }))
  assert.deepEqual(preferences.read(), { sessionPanel: false })
})

test('非法偏好更新会被拒绝且不会覆盖已保存值', t => {
  const home = fixture(t)
  const preferences = new Preferences({ home })
  preferences.update({ sessionPanel: false })
  assert.throws(() => preferences.update(null), PreferencesError)
  assert.throws(() => preferences.update([]), PreferencesError)
  assert.throws(() => preferences.update({ sessionPanel: 'false' }), PreferencesError)
  assert.deepEqual(preferences.read(), { sessionPanel: false })
  assert.equal(fs.existsSync(path.join(home, 'token-ledger', 'preferences.json')), true)
})
