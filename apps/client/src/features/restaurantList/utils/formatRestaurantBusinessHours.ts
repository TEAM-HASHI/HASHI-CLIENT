import type { RestaurantSummaryResponse } from '@/features/restaurantList/api/getRestaurants'

const dayOfWeekLabelMap: Record<string, string> = {
  FRIDAY: '금',
  MONDAY: '월',
  SATURDAY: '토',
  SUNDAY: '일',
  THURSDAY: '목',
  TUESDAY: '화',
  WEDNESDAY: '수',
}

const getDateLabel = ({
  date,
  dayOfWeek,
}: NonNullable<RestaurantSummaryResponse['todayBusinessHour']>) => {
  const [, month, day] = date?.split('-') ?? []
  const dayOfWeekLabel = dayOfWeek ? dayOfWeekLabelMap[dayOfWeek] : undefined

  if (month && day && dayOfWeekLabel) {
    return `${Number(month)}/${Number(day)} (${dayOfWeekLabel})`
  }

  return undefined
}

export const getRestaurantBusinessHours = ({
  todayBusinessHour,
}: RestaurantSummaryResponse) => {
  if (!todayBusinessHour) {
    return '영업시간 확인 필요'
  }

  const dateLabel = getDateLabel(todayBusinessHour)

  if (todayBusinessHour.closed) {
    return dateLabel ? `${dateLabel} 휴무` : '휴무'
  }

  if (todayBusinessHour.openTime && todayBusinessHour.closeTime) {
    const timeLabel = `${todayBusinessHour.openTime}~${todayBusinessHour.closeTime}`

    return dateLabel ? `${dateLabel} ${timeLabel}` : timeLabel
  }

  return '영업시간 확인 필요'
}
