import test from 'node:test'
import assert from 'node:assert/strict'
import {
  chinaDayStart,
  chinaParts,
  getPricingInfo,
  HOLIDAYS,
  isPeakTime,
  normalizeUsage,
  priceUsage,
  resolvePricingModel,
} from '../lib/pricing.js'

const at = iso => Date.parse(iso)

test('北京时间拆分与日界线不依赖宿主时区', () => {
  const timestamp = at('2026-12-27T16:30:00Z')
  const parts = chinaParts(timestamp)
  assert.equal(parts.dateKey, '2026-12-28')
  assert.equal(parts.hour, 0)
  assert.equal(parts.minute, 30)
  assert.equal(parts.weekday, 1)
  assert.equal(chinaDayStart(timestamp), at('2026-12-27T16:00:00Z'))
})

test('高峰时段严格按工作日、北京时间窗口和法定节假日判断', () => {
  // 2026-12-21 是周一，2026-12-25 是周五，12-26/27 是周末。
  assert.equal(isPeakTime(at('2026-12-21T00:59:59Z')), false) // 08:59:59
  assert.equal(isPeakTime(at('2026-12-21T01:00:00Z')), true) // 09:00
  assert.equal(isPeakTime(at('2026-12-21T03:59:59Z')), true) // 11:59:59
  assert.equal(isPeakTime(at('2026-12-21T04:00:00Z')), false) // 12:00
  assert.equal(isPeakTime(at('2026-12-21T05:59:59Z')), false) // 13:59:59
  assert.equal(isPeakTime(at('2026-12-21T06:00:00Z')), true) // 14:00
  assert.equal(isPeakTime(at('2026-12-21T09:59:59Z')), true) // 17:59:59
  assert.equal(isPeakTime(at('2026-12-21T10:00:00Z')), false) // 18:00
  assert.equal(isPeakTime(at('2026-12-25T02:00:00Z')), true) // 周五 10:00
  assert.equal(isPeakTime(at('2026-12-26T02:00:00Z')), false) // 周六 10:00
  assert.equal(isPeakTime(at('2026-12-28T02:00:00Z')), true) // 周一 10:00

  // 2026-10-01 周四国庆；2026-10-10 周六调休上班。官方规则只看周末与法定节假日。
  assert.equal(HOLIDAYS.has('2026-10-01'), true)
  assert.equal(isPeakTime(at('2026-10-01T02:00:00Z')), false)
  assert.equal(isPeakTime(at('2026-10-10T02:00:00Z')), false)

  // 2027 年春节 2 月 5–13 日；2027-02-08 是周一。
  assert.equal(isPeakTime(at('2027-02-08T02:00:00Z')), false)
  assert.equal(isPeakTime(at('2027-02-15T02:00:00Z')), true)
})

test('TokenUsage 中未命中、命中、写入和输出互不重叠', () => {
  assert.deepEqual(normalizeUsage({
    inputTokens: 100,
    outputTokens: 40,
    cacheReadTokens: 900,
    cacheWriteTokens: 5,
    totalTokens: 1045,
  }), { inputMiss: 105, inputHit: 900, output: 40, total: 1045, cacheWrite: 5 })
})

test('Flash 空闲与高峰价目、缓存节省与空闲节省', () => {
  const usage = { inputTokens: 1_000_000, cacheReadTokens: 1_000_000, outputTokens: 1_000_000 }
  const peak = priceUsage({
    provider: 'deepseek-official', model: 'deepseek-flash', usage,
    time: at('2026-12-21T02:00:00Z'),
  })
  assert.equal(peak.priced, true)
  assert.equal(peak.peak, true)
  assert.equal(peak.cost.inputMiss, 2)
  assert.equal(peak.cost.inputHit, 0.04)
  assert.equal(peak.cost.output, 8)
  assert.equal(peak.cost.total, 10.04)
  assert.equal(peak.cost.cacheSaved, 1.96)
  assert.equal(peak.cost.offPeakSaved, 0)

  const offPeak = priceUsage({
    provider: 'deepseek-official', model: 'deepseek-flash', usage,
    time: at('2026-12-21T04:00:00Z'),
  })
  assert.equal(offPeak.peak, false)
  assert.equal(offPeak.cost.inputMiss, 1)
  assert.equal(offPeak.cost.inputHit, 0.02)
  assert.equal(offPeak.cost.output, 4)
  assert.equal(offPeak.cost.total, 5.02)
  assert.equal(offPeak.cost.cacheSaved, 0.98)
  assert.equal(offPeak.cost.offPeakSaved, 5.02)
})

test('Pro 价目和官方确认的 Flash 旧模型别名', () => {
  const pro = priceUsage({
    provider: 'deepseek-official', model: 'deepseek-v4-pro', usage: { inputTokens: 1_000_000 },
    time: at('2026-12-21T02:00:00Z'),
  })
  assert.equal(pro.model, 'deepseek-v4-pro')
  assert.equal(pro.cost.total, 9)

  for (const alias of ['deepseek-v4-flash', 'deepseek-v4-flash-vision-exp', 'DEEPSEEK-FLASH', 'deepseek-v4.1-flash-1214']) {
    assert.equal(resolvePricingModel(alias)?.id, 'deepseek-flash', alias)
  }
  assert.equal(resolvePricingModel('deepseek-chat'), undefined)
})

test('非官方 provider 与未知模型不猜价格，但保留真实 Token', () => {
  const thirdParty = priceUsage({
    provider: 'imstudio', model: 'deepseek-flash', usage: { inputTokens: 500, outputTokens: 50 },
    time: at('2026-12-21T02:00:00Z'),
  })
  assert.equal(thirdParty.priced, false)
  assert.equal(thirdParty.tokens.total, 550)

  const unknown = priceUsage({
    provider: 'deepseek-official', model: 'some-future-model', usage: { inputTokens: 10, cacheReadTokens: 20, outputTokens: 5 },
    time: at('2026-12-21T02:00:00Z'),
  })
  assert.equal(unknown.priced, false)
  assert.deepEqual(unknown.tokens, { inputMiss: 10, inputHit: 20, output: 5, total: 35, cacheWrite: 0 })
})

test('价格元数据完整且每次返回独立副本', () => {
  const info = getPricingInfo()
  assert.equal(info.currency, 'CNY')
  assert.equal(info.checkedAt, '2026-12-27')
  assert.deepEqual(info.calendarYears, [2025, 2026, 2027])
  assert.equal(info.models.length, 2)
  info.models[0].peak.cacheMiss = 999
  assert.equal(getPricingInfo().models[0].peak.cacheMiss, 2)
})
