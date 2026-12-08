import { useRecentRestaurantSessionSync } from '@/features/recentRestaurants/hooks/useRecentRestaurantActions'
import type { ReactNode } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import { queryClient } from '@/shared/lib/queryClient'

interface QueryProviderProps {
  children: ReactNode
}

const RecentRestaurantSessionSync = () => {
  useRecentRestaurantSessionSync()
  return null
}

const QueryProvider = ({ children }: QueryProviderProps) => {
  return (
    <QueryClientProvider client={queryClient}>
      <RecentRestaurantSessionSync />
      {children}
      <ReactQueryDevtools initialIsOpen={false} />
    </QueryClientProvider>
  )
}

export default QueryProvider
