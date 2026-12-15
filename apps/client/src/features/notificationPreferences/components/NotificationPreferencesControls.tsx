import { cn } from '@/shared/utils'

export interface NotificationPreferences {
  allNotifications: boolean
  marketingConsent: boolean
}

interface NotificationPreferencesControlsProps {
  value: NotificationPreferences
  onChange: (next: NotificationPreferences) => void
  disabled?: boolean
}

export const NotificationPreferencesControls = ({
  value,
  onChange,
  disabled = false,
}: NotificationPreferencesControlsProps) => (
  <section aria-label="푸시 알림 설정">
    <h2 className="typo-sub-header-2 text-primary-200 mb-1.75 leading-[normal]">
      푸시 알림
    </h2>
    {(
      [
        [
          'allNotifications',
          '전체 알림',
          '예약 진행 상황과 서비스 소식을 알려드려요.',
        ],
        [
          'marketingConsent',
          '광고성 정보 수신 동의',
          '이벤트와 할인 등 광고성 정보를 알려드려요.',
        ],
      ] as const
    ).map(([key, label, description]) => (
      <div
        key={key}
        className="border-warm-gray-50 flex min-h-23 items-center justify-between gap-5 border-b py-4"
      >
        <div className="flex max-w-65 min-w-0 flex-1 flex-col gap-2.5">
          <span className="typo-sub-header-2 text-cool-gray-800 leading-[normal]">
            {label}
          </span>
          <p className="typo-body-5 text-cool-gray-700 leading-[normal] break-keep">
            {description}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          disabled={disabled}
          aria-label={label}
          aria-checked={value[key]}
          onClick={() => onChange({ ...value, [key]: !value[key] })}
          className={cn(
            'relative h-7.5 w-14 shrink-0 rounded-full p-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2',
            value[key] ? 'bg-cool-gray-800' : 'bg-warm-gray-100',
          )}
        >
          <span
            aria-hidden="true"
            className={cn(
              'block size-5.5 rounded-full bg-white transition-transform motion-reduce:transition-none',
              value[key] && 'translate-x-6.5',
            )}
          />
        </button>
      </div>
    ))}
  </section>
)
