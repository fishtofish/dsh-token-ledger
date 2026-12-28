/**
 * DeepSeek 官方 API 的人民币牌价与分时判定。
 *
 * 价目来自 DeepSeek 开放平台官方价格页（2026-12-27 核对）：
 * https://api-docs.deepseek.com/zh-cn/quick_start/pricing/
 * 官方价为含税人民币刊例价；历史用量也按当前牌价重算，因此结果是估算，不是账单。
 */

export const PRICING_SOURCE_URL = 'https://api-docs.deepseek.com/zh-cn/quick_start/pricing/'
export const PRICING_CHECKED_AT = '2026-12-27'
export const CURRENCY = 'CNY'
export const PRICE_UNIT = 'CNY per 1,000,000 tokens'

/** DSH 的 DeepSeek 官方适配器使用的 provider id。 */
export const OFFICIAL_PROVIDER = 'deepseek-official'

const DAY_MS = 86_400_000
const CHINA_OFFSET_MS = 8 * 3_600_000

/**
 * 模型的官方名称、版本与每百万 tokens 的人民币单价。
 * 旧名称由官方价格页脚注确认仍按 Flash 计费，因此保留为别名。
 */
export const PRICING_MODELS = Object.freeze([
  Object.freeze({
    id: 'deepseek-flash',
    label: 'DeepSeek-V4.1-Flash',
    version: 'DeepSeek-V4.1-Flash-1214',
    aliases: Object.freeze([
      'deepseek-flash',
      'deepseek-v4-flash',
      'deepseek-v4-flash-vision-exp',
      'deepseek-v4.1-flash',
      'deepseek-v4.1-flash-1214',
    ]),
    peak: Object.freeze({ cacheHit: 0.04, cacheMiss: 2, output: 8 }),
    offPeak: Object.freeze({ cacheHit: 0.02, cacheMiss: 1, output: 4 }),
  }),
  Object.freeze({
    id: 'deepseek-v4-pro',
    label: 'DeepSeek-V4-Pro',
    version: 'DeepSeek-V4-Pro-0813',
    aliases: Object.freeze([
      'deepseek-v4-pro',
      'deepseek-v4-pro-0813',
    ]),
    peak: Object.freeze({ cacheHit: 0.3, cacheMiss: 9, output: 27 }),
    offPeak: Object.freeze({ cacheHit: 0.15, cacheMiss: 4.5, output: 13.5 }),
  }),
])

function dateRange(start, end) {
  const out = []
  const [y, m, d] = start.split('-').map(Number)
  const cursor = new Date(Date.UTC(y, m - 1, d))
  const last = Date.UTC(...end.split('-').map((v, i) => i === 1 ? Number(v) - 1 : Number(v)))
  while (cursor.getTime() <= last) {
    out.push(cursor.toISOString().slice(0, 10))
    cursor.setUTCDate(cursor.getUTCDate() + 1)
  }
  return out
}

/**
 * 国务院办公厅公布的放假安排。只用于判断“中国法定节假日”，
 * 周末与调休上班日不改变官方计费规则中的工作日判定。
 */
export const HOLIDAY_SOURCES = Object.freeze({
  2025: 'https://www.gov.cn/zhengce/content/202411/content_6986382.htm',
  2026: 'https://www.gov.cn/zhengce/zhengceku/202511/content_7047091.htm',
  2027: 'https://www.gov.cn/zhengce/content/202611/content_7085101.htm',
})

export const HOLIDAYS = new Set([
  ...dateRange('2025-01-01', '2025-01-01'),
  ...dateRange('2025-01-28', '2025-02-04'),
  ...dateRange('2025-04-04', '2025-04-06'),
  ...dateRange('2025-05-01', '2025-05-05'),
  ...dateRange('2025-05-31', '2025-06-02'),
  ...dateRange('2025-10-01', '2025-10-08'),

  ...dateRange('2026-01-01', '2026-01-03'),
  ...dateRange('2026-02-15', '2026-02-23'),
  ...dateRange('2026-04-04', '2026-04-06'),
  ...dateRange('2026-05-01', '2026-05-05'),
  ...dateRange('2026-06-19', '2026-06-21'),
  ...dateRange('2026-09-25', '2026-09-27'),
  ...dateRange('2026-10-01', '2026-10-07'),

  ...dateRange('2027-01-01', '2027-01-03'),
  ...dateRange('2027-02-05', '2027-02-13'),
  ...dateRange('2027-04-03', '2027-04-05'),
  ...dateRange('2027-05-01', '2027-05-05'),
  ...dateRange('2027-06-09', '2027-06-09'),
  ...dateRange('2027-09-15', '2027-09-15'),
  ...dateRange('2027-10-01', '2027-10-07'),
])

const modelByAlias = new Map()
for (const model of PRICING_MODELS) {
  for (const alias of model.aliases) modelByAlias.set(alias.toLowerCase(), model)
}

/** 在任意进程时区下都按北京时间（UTC+8，无夏令时）拆分时间。 */
export function chinaParts(timestampMs) {
  const date = new Date(timestampMs + CHINA_OFFSET_MS)
  const hour = date.getUTCHours()
  const minute = date.getUTCMinutes()
  return {
    year: date.getUTCFullYear(),
    hour,
    minute,
    weekday: date.getUTCDay(),
    minutesOfDay: hour * 60 + minute,
    dateKey: `${String(date.getUTCFullYear()).padStart(4, '0')}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`,
  }
}

/** 返回北京时间当天 00:00 对应的 UTC 毫秒时间戳。 */
export function chinaDayStart(timestampMs) {
  return Math.floor((timestampMs + CHINA_OFFSET_MS) / DAY_MS) * DAY_MS - CHINA_OFFSET_MS
}

/** 官方高峰时段：北京时间周一至周五（法定节假日除外）09:00–12:00、14:00–18:00。 */
export function isPeakTime(timestampMs) {
  const part = chinaParts(timestampMs)
  if (part.weekday === 0 || part.weekday === 6) return false
  if (HOLIDAYS.has(part.dateKey)) return false
  return (part.minutesOfDay >= 9 * 60 && part.minutesOfDay < 12 * 60)
    || (part.minutesOfDay >= 14 * 60 && part.minutesOfDay < 18 * 60)
}

/** 把日志里的模型名映射到当前官方模型；未知名称返回 undefined，不猜测价格。 */
export function resolvePricingModel(model) {
  if (typeof model !== 'string') return undefined
  return modelByAlias.get(model.trim().toLowerCase())
}

export function isOfficialProvider(provider) {
  return typeof provider === 'string' && provider.trim().toLowerCase() === OFFICIAL_PROVIDER
}

function count(value) {
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0
}

/**
 * 规范化一组 DSH TokenUsage。
 *
 * DSH 的 inputTokens 只含缓存未命中的输入，cacheReadTokens 是命中，
 * cacheWriteTokens 是单独的缓存写入。DeepSeek 官方当前没有单独的写入价，
 * 这里把写入与未命中都按未命中输入价计，避免漏算。
 */
export function normalizeUsage(usage) {
  const inputMiss = count(usage?.inputTokens) + count(usage?.cacheWriteTokens)
  const inputHit = count(usage?.cacheReadTokens)
  const output = count(usage?.outputTokens)
  return {
    inputMiss,
    inputHit,
    output,
    total: inputMiss + inputHit + output,
    cacheWrite: count(usage?.cacheWriteTokens),
  }
}

/**
 * 对一条真实用量记录计价。非官方 provider 或未知模型返回 priced: false，
 * 但仍返回规范化的 tokens，调用方可以把这部分列为“未计价”。
 */
export function priceUsage({ provider, model, time, usage }) {
  const tokens = normalizeUsage(usage)
  const resolved = isOfficialProvider(provider) ? resolvePricingModel(model) : undefined
  if (!resolved) {
    return {
      priced: false,
      provider: typeof provider === 'string' ? provider : 'unknown',
      model: typeof model === 'string' ? model : 'unknown',
      time,
      peak: false,
      tokens,
    }
  }
  const peak = isPeakTime(time)
  const rates = peak ? resolved.peak : resolved.offPeak
  const costCacheMiss = tokens.inputMiss * rates.cacheMiss / 1_000_000
  const costCacheHit = tokens.inputHit * rates.cacheHit / 1_000_000
  const costOutput = tokens.output * rates.output / 1_000_000
  const total = costCacheMiss + costCacheHit + costOutput
  return {
    priced: true,
    provider,
    model: resolved.id,
    modelLabel: resolved.label,
    modelVersion: resolved.version,
    time,
    peak,
    rates,
    tokens,
    cost: {
      inputMiss: costCacheMiss,
      inputHit: costCacheHit,
      output: costOutput,
      total,
      cacheSaved: tokens.inputHit * (rates.cacheMiss - rates.cacheHit) / 1_000_000,
      offPeakSaved: peak ? 0 : total,
    },
  }
}

/** 给 API 和 UI 的价目快照，避免把可变内部对象暴露出去。 */
export function getPricingInfo() {
  return {
    currency: CURRENCY,
    unit: PRICE_UNIT,
    checkedAt: PRICING_CHECKED_AT,
    sourceUrl: PRICING_SOURCE_URL,
    officialProvider: OFFICIAL_PROVIDER,
    timezone: 'Asia/Shanghai',
    peakRule: {
      weekdays: [1, 2, 3, 4, 5],
      windows: [['09:00', '12:00'], ['14:00', '18:00']],
      excludesChinesePublicHolidays: true,
      offPeakDiscount: 'half',
    },
    calendarYears: [2025, 2026, 2027],
    holidaySources: { ...HOLIDAY_SOURCES },
    models: PRICING_MODELS.map(model => ({
      id: model.id,
      label: model.label,
      version: model.version,
      aliases: [...model.aliases],
      peak: { ...model.peak },
      offPeak: { ...model.offPeak },
    })),
  }
}
