import { cn } from '@/shared/utils'
import { useMemo } from 'react'
import { useNativeChromeSlot } from '@/shared/navigation/useNativeChromeSlot'

type MyReservationsHeaderProps = {
  userName: string
  className?: string
}

export const MyReservationsHeader = ({
  userName,
  className,
}: MyReservationsHeaderProps) => {
  const title = `${userName}님의 예약 정보`
  const model = useMemo(
    () => ({ kind: 'reservations' as const, title }),
    [title],
  )
  const { ref: headerRef, replaced } = useNativeChromeSlot<HTMLElement>(model)
  return (
    <header
      ref={headerRef}
      className={cn('w-full pb-4', className)}
      style={replaced ? { visibility: 'hidden' } : undefined}
    >
      <h1 className="typo-header-1 text-cool-gray-900">{title}</h1>
    </header>
  )
}
