const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토']

export const splitReservedAt = (reservedAt: string) => {
  const [date = '', time = ''] = reservedAt.split('T')

  return { date, time: time.slice(0, 5) }
}

export const formatFailedReservationSummary = (
  reservedAt: string,
  counts: { adultCount: number; teenCount: number; childCount: number },
) => {
  const { date, time } = splitReservedAt(reservedAt)
  const [year, month, day] = date.split('-').map(Number)
  const weekday = WEEKDAYS[new Date(year, month - 1, day).getDay()]
  const guests = [
    ['성인', counts.adultCount],
    ['청소년', counts.teenCount],
    ['어린이', counts.childCount],
  ]
    .filter(([, count]) => Number(count) > 0)
    .map(([label, count]) => `${label} ${count}명`)
    .join(', ')

  return [`${month}.${day}(${weekday})`, time, guests].join('·')
}
