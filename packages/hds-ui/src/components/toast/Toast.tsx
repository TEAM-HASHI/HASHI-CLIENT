import type { ReactNode } from 'react'
import {
  UNSTABLE_Toast as AriaToast,
  UNSTABLE_ToastContent as AriaToastContent,
  UNSTABLE_ToastQueue as AriaToastQueue,
  UNSTABLE_ToastRegion as AriaToastRegion,
  type ToastProps as AriaToastProps,
  type ToastRegionProps as AriaToastRegionProps,
} from 'react-aria-components/Toast'

import { cn } from '../../utils'

export type ToastContent = {
  icon?: ReactNode
  children: ReactNode
}

type ToastQueue = AriaToastQueue<ToastContent>
type ToastQueueAddOptions = NonNullable<Parameters<ToastQueue['add']>[1]>

export type ToastOptions = Omit<ToastQueueAddOptions, 'timeout'>

export type ToastRegionProps = Omit<
  AriaToastRegionProps<ToastContent>,
  'children' | 'className' | 'queue'
> & {
  className?: string
  queue?: AriaToastRegionProps<ToastContent>['queue']
}

type ToastProps = Omit<
  AriaToastProps<ToastContent>,
  'children' | 'className'
> & {
  className?: string
}

export const DEFAULT_TOAST_TIMEOUT = 1500

export const createToastQueue = () =>
  new AriaToastQueue<ToastContent>({
    maxVisibleToasts: 1,
  })

export const toastQueue = createToastQueue()

export const showToast = (content: ToastContent, options?: ToastOptions) => {
  return toastQueue.add(content, {
    ...options,
    timeout: DEFAULT_TOAST_TIMEOUT,
  })
}

const Toast = ({ className, ...props }: ToastProps) => {
  const { icon, children } = props.toast.content

  return (
    <AriaToast
      {...props}
      className={cn(
        'pointer-events-none flex h-15 w-full items-center gap-2.75 px-5',
        'bg-dim rounded-[10px] text-white',
        'transform-gpu',
        props.toast.timeout
          ? 'animate-toast-with-timeout'
          : 'animate-toast-enter',
        className,
      )}
    >
      <AriaToastContent className="contents">
        {icon ? (
          <span aria-hidden="true" className="flex size-6.5 shrink-0">
            {icon}
          </span>
        ) : null}
        <span
          data-hds-toast=""
          className="typo-long-body-1 line-clamp-2 min-w-0"
        >
          {children}
        </span>
      </AriaToastContent>
    </AriaToast>
  )
}

export const ToastRegion = ({
  queue = toastQueue,
  className,
  ...props
}: ToastRegionProps) => {
  return (
    <AriaToastRegion
      {...props}
      className={cn(
        'pointer-events-none flex w-full flex-col gap-2 outline-none',
        className,
      )}
      queue={queue}
    >
      {({ toast }) => <Toast toast={toast} />}
    </AriaToastRegion>
  )
}
