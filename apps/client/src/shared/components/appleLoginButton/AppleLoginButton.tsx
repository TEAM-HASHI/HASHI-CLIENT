import { AppleIcon } from '@hashi/hds-icons'
import { Button } from '@hashi/hds-ui'

type AppleLoginButtonProps = {
  onPress: () => void
}

export const AppleLoginButton = ({ onPress }: AppleLoginButtonProps) => (
  <Button
    className="text-primary-100 h-auto min-h-12 w-full max-w-73 gap-2 rounded-full bg-black py-2 focus-visible:outline-2 focus-visible:outline-offset-2 enabled:hover:bg-[#000] enabled:active:opacity-80 [&>span:last-child]:overflow-visible [&>span:last-child]:wrap-anywhere [&>span:last-child]:whitespace-normal"
    leftIcon={<AppleIcon className="size-5.5 text-white" />}
    onClick={onPress}
  >
    Apple로 로그인
  </Button>
)
