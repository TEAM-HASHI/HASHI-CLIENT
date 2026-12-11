import '@testing-library/jest-dom/vitest'

import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { PrerenderSnapshotCleanup } from '@/app/providers/PrerenderSnapshotCleanup'

describe('App prerender transition', () => {
  afterEach(() => {
    cleanup()
    document.body.innerHTML = ''
  })

  it('removes the prerender snapshot after the SPA commits without replacing its sibling root', () => {
    document.body.innerHTML =
      '<div data-hashi-prerender-shell><main data-hashi-seo-snapshot>prerender content</main><div id="root"></div></div>'
    const root = document.getElementById('root')

    expect(root).not.toBeNull()

    render(
      <>
        <PrerenderSnapshotCleanup />
        <div>SPA route content</div>
      </>,
      { container: root! },
    )

    expect(screen.getByText('SPA route content')).toBeInTheDocument()
    expect(
      document.querySelector('[data-hashi-seo-snapshot]'),
    ).not.toBeInTheDocument()
    expect(document.getElementById('root')).toBe(root)
  })
})
