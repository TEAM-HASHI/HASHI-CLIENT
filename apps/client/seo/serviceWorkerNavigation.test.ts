// @vitest-environment node
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { resolveConfig } from 'vite'
import type { VitePluginPWAAPI } from 'vite-plugin-pwa'
import { expect, it } from 'vitest'
import { createViteConfig } from '../vite.config'

it('leaves restaurant and unknown navigations to network HTML/404 instead of cached home', async () => {
  const root = await mkdtemp(join(tmpdir(), 'hashi-sw-'))
  try {
    await mkdir(join(root, 'dist/restaurants/10'), { recursive: true })
    await mkdir(join(root, 'dist/map'), { recursive: true })
    await writeFile(join(root, 'dist/index.html'), '<h1>home</h1>')
    await writeFile(
      join(root, 'dist/restaurants/10/index.html'),
      '<h1>restaurant</h1>',
    )
    await writeFile(join(root, 'dist/map/index.html'), '<h1>map</h1>')
    const config = await resolveConfig(
      {
        ...createViteConfig({ command: 'build', mode: 'production' }),
        configFile: false,
        root,
        logLevel: 'silent',
      },
      'build',
    )
    const pwa = config.plugins.find(
      (plugin) => plugin.name === 'vite-plugin-pwa',
    )
    await (pwa?.api as VitePluginPWAAPI).generateSW()
    const sw = await readFile(join(root, 'dist/sw.js'), 'utf8')
    expect(sw).not.toContain('NavigationRoute')
    expect(sw).not.toContain('createHandlerBoundToURL')
    expect(sw).not.toContain('restaurants/10/index.html')
    expect(sw).not.toContain('map/index.html')
  } finally {
    await rm(root, { force: true, recursive: true })
  }
}, 30000)
