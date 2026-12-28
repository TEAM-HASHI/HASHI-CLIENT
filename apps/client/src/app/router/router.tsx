import { createBrowserRouter } from 'react-router-dom'

import { appRoutes } from '@/app/router/routes'
import { installBackPreview } from '@/app/router/installBackPreview'

export const router = createBrowserRouter(appRoutes)
installBackPreview(router)
