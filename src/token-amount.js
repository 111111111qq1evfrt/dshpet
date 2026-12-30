const powers = { K: 1000n, M: 1000000n, B: 1000000000n }
const compactNumber = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 })

export function formatTokenAmount(value) {
  for (const unit of ['B', 'M', 'K']) {
    const factor = Number(powers[unit])
    if (value >= factor - factor / 200000) return compactNumber.format(value / factor) + unit
  }
  return String(value)
}

export function parseTokenAmount(text) {
  if (typeof text !== 'string') return null
  const normalized = text.normalize('NFKC').trim().toUpperCase()
  if (normalized.length > 32) return null
  const parsed = /^(\d+|\d{1,3}(?:,\d{3})+)(?:\.(\d{1,9}))?\s*([KMB])?$/.exec(normalized)
  if (!parsed) return null

  const [, whole, fraction = '', unit] = parsed
  const scale = 10n ** BigInt(fraction.length)
  const numerator = BigInt(whole.replaceAll(',', '') + fraction) * (powers[unit] ?? 1n)
  if (numerator % scale !== 0n) return null
  const value = numerator / scale
  return value > 0n && value <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(value) : null
}

export function tokenInput(value) {
  if (value == null) return ''
  const count = BigInt(value)
  for (const unit of ['B', 'M', 'K']) {
    const factor = powers[unit]
    if (count < factor || count % (factor / 1000n) !== 0n) continue
    const fractional = ((count % factor) / (factor / 1000n)).toString().padStart(3, '0').replace(/0+$/, '')
    return `${count / factor}${fractional ? '.' + fractional : ''}${unit}`
  }
  return String(value)
}
