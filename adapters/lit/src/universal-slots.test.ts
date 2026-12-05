/**
 * `universal-slots/web` integration for Lit. Lit contract components render in Light DOM, so
 * the host element is both the pipeline's target and a plain DOM element `composeElement` can
 * layer onto. These tests pin how the two owners coexist: the pipeline rewrites `class` on every
 * run and universal-slots restores its own tokens, and Lit's inert light-DOM `<slot>` makes the
 * host ineligible for `composeSlottedChild` (see the last case).
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { composeElement, composeSlottedChild, createContractComponent } from './index'

type LitEl = HTMLElement & { updateComplete: Promise<boolean>; requestUpdate(): void }

let sequence = 0

function mount(child?: Element): LitEl {
  const Widget = createContractComponent({ tag: 'div', name: 'Widget' })
  const name = `pk-universal-slots-${++sequence}`
  customElements.define(name, Widget)
  const host = document.createElement(name) as LitEl
  if (child) host.appendChild(child)
  document.body.appendChild(host)
  return host
}

const microtask = () => new Promise<void>((resolve) => queueMicrotask(resolve))

afterEach(() => {
  document.body.innerHTML = ''
})

describe('universal-slots web integration (Lit)', () => {
  it('composes onto a contract host and survives a pipeline re-run', async () => {
    const host = mount()
    await host.updateComplete

    const listener = vi.fn()
    const handle = composeElement(host, {
      attrs: { 'data-source': 'praxis' },
      class: 'composed',
      on: { click: listener },
    })

    expect(host.classList.contains('composed')).toBe(true)
    expect(host.getAttribute('data-source')).toBe('praxis')

    // Any attribute change re-runs the pipeline, which reassigns `className` wholesale.
    host.setAttribute('data-other', 'x')
    host.requestUpdate()
    await host.updateComplete
    await microtask()

    expect(host.classList.contains('composed')).toBe(true)
    expect(host.getAttribute('data-source')).toBe('praxis')

    host.click()
    expect(listener).toHaveBeenCalledOnce()

    handle.dispose()
    expect(host.classList.contains('composed')).toBe(false)
    expect(host.getAttribute('data-source')).toBeNull()
  })

  it('composes onto a contract host child with composeElement', async () => {
    const child = document.createElement('button')
    child.className = 'own'
    const host = mount(child)
    await host.updateComplete

    const handle = composeElement(child, { class: 'composed', attrs: { 'aria-label': 'Action' } })

    expect(child.className).toContain('own')
    expect(child.className).toContain('composed')
    expect(child.getAttribute('aria-label')).toBe('Action')

    handle.dispose()
    expect(child.className).toBe('own')
    expect(child.getAttribute('aria-label')).toBeNull()
  })

  // Known limitation, not a contract: the adapter renders `<slot>` into Light DOM, where it
  // projects nothing but is a real child element, so a contract host never has exactly one
  // child element. If the adapter stops rendering it, this case should flip to composing.
  it('rejects composeSlottedChild on a contract host because of the light-DOM <slot>', async () => {
    const child = document.createElement('button')
    const host = mount(child)
    await host.updateComplete

    const onInvalidTarget = vi.fn()
    const composition = composeSlottedChild(host, { class: 'composed' }, { onInvalidTarget })

    expect(composition.target).toBeUndefined()
    expect(onInvalidTarget).toHaveBeenCalledOnce()
    expect(child.classList.contains('composed')).toBe(false)

    composition.dispose()
  })
})
