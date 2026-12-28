import { KakaoIcon } from '@hashi/hds-icons'
import { Button } from '@hashi/hds-ui'

import { cn } from '@/shared/utils'

type KakaoStartButtonProps = {
  children: string
  onPress: () => void
  className?: string
  appearance?: 'default' | 'provider'
}

export const KakaoStartButton = ({
  children,
  onPress,
  className,
  appearance = 'default',
}: KakaoStartButtonProps) => {
  const isProvider = appearance === 'provider'

  return (
    <Button
      className={cn(
        'bg-point-200 rounded-full enabled:active:opacity-80',
        isProvider
          ? 'enabled:hover:bg-point-200 h-auto min-h-12 w-full max-w-[292px] gap-2 py-2 text-black focus-visible:outline-2 focus-visible:outline-offset-2 [&>span:last-child]:overflow-visible [&>span:last-child]:[overflow-wrap:anywhere] [&>span:last-child]:whitespace-normal'
          : 'typo-sub-header-2 enabled:active:bg-point-200 relative h-[42px] w-[268px] gap-3 text-black',
        className,
      )}
      leftIcon={
        <KakaoIcon
          className={cn('h-5 w-[21px]', isProvider && 'text-[#0f0503]')}
        />
      }
      onClick={onPress}
    >
      {children}
    </Button>
  )
}
