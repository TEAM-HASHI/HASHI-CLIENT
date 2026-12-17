import { BellIcon } from '@hashi/hds-icons'
import { Dialog } from '@hashi/hds-ui'

import type { MypageMenuAction } from '@/pages/mypage/types'
import { isHashiApp } from '@/shared/auth/appAuthChannel'

const menuItemClassName =
  'typo-body-4 text-cool-gray-900 flex h-7.5 w-full items-center text-left'

type MenuItemProps = {
  disabled?: boolean
  label: string
  action: MypageMenuAction
  onPress: (action: MypageMenuAction) => void
}

export const MenuItem = ({
  label,
  action,
  onPress,
  disabled,
}: MenuItemProps) => {
  if (action.type === 'external') {
    return (
      <li>
        <a
          className={menuItemClassName}
          href={action.url}
          rel="noreferrer"
          target="_blank"
        >
          {label}
        </a>
      </li>
    )
  }

  if (action.type === 'notification-settings' && !isHashiApp()) {
    return (
      <li>
        <Dialog.Root>
          <Dialog.Trigger aria-haspopup="dialog" className={menuItemClassName}>
            {label}
          </Dialog.Trigger>
          <Dialog.Content>
            <Dialog.Header>
              <Dialog.Icon>
                <BellIcon className="text-cool-gray-900 size-6" />
              </Dialog.Icon>
              <Dialog.Title>알림 설정</Dialog.Title>
              <Dialog.Description>
                알림 설정은 Hashi 앱에서 변경할 수 있어요.
              </Dialog.Description>
            </Dialog.Header>
            <Dialog.Footer>
              <Dialog.Close className="typo-body-4 bg-cool-gray-800 hover:bg-cool-gray-900 flex h-9 items-center justify-center rounded-[5px] px-4 text-white">
                확인
              </Dialog.Close>
            </Dialog.Footer>
          </Dialog.Content>
        </Dialog.Root>
      </li>
    )
  }

  return (
    <li>
      <button
        className={menuItemClassName}
        disabled={disabled}
        onClick={() => {
          onPress(action)
        }}
        type="button"
      >
        {label}
      </button>
    </li>
  )
}
