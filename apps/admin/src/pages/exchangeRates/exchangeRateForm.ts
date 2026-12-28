const isCalendarDate = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const instant = new Date(`${value}T00:00:00Z`)
  return (
    Number.isFinite(instant.valueOf()) &&
    instant.toISOString().slice(0, 10) === value
  )
}

export const getSeoulDate = (now = new Date()) => {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now)
  return ['year', 'month', 'day']
    .map((type) => parts.find((part) => part.type === type)?.value)
    .join('-')
}

export const toCorrection = (
  appliedDate: string,
  quotedDate: string,
  value: string,
  today: string,
) => {
  if (
    !isCalendarDate(appliedDate) ||
    !isCalendarDate(quotedDate) ||
    appliedDate > today ||
    quotedDate > appliedDate ||
    !/^\d{1,8}(?:\.\d{1,4})?$/.test(value.trim()) ||
    Number(value) <= 0
  )
    return null

  return { appliedDate, body: { quotedDate, krwPer100Jpy: Number(value) } }
}
