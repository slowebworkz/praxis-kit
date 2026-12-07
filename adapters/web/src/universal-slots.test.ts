import { afterEach, describe, expect, it, vi } from 'vitest'
import { composeElement, composeSlottedChild } from './index'
import { createContractComponent } from './create-contract-component'

afterEach(() => {
  document.body.innerHTML = ''
})

describe('universal-slots web integration', () => {
  it('composes attributes, classes, styles, properties, and listeners in place', () => {
    const target = document.createElement('button')
    target.className = 'target'
    target.setAttribute('aria-pressed', 'false')
    target.style.color = 'rgb(0, 0, 0)'
    document.body.appendChild(target)

    const listener = vi.fn()
    const handle = composeElement(
      target,
      {
        attrs: { role: 'button', 'data-source': 'praxis' },
        class: 'source',
        style: { color: 'rgb(255, 0, 0)', marginTop: '4px' },
        props: { hidden: false },
        on: { click: listener },
      },
      { eventPolicy: 'chain' },
    )

    expect(handle.target).toBe(target)
    expect(target.className).toContain('source')
    expect(target.className).toContain('target')
    expect(target.getAttribute('role')).toBe('button')
    expect(target.getAttribute('data-source')).toBe('praxis')
    expect(target.getAttribute('aria-pressed')).toBe('false')
    expect(target.style.color).toBe('rgb(0, 0, 0)')
    expect(target.style.marginTop).toBe('4px')
    expect(target.hidden).toBe(false)

    target.click()
    expect(listener).toHaveBeenCalledOnce()

    handle.dispose()
    expect(target.className).toBe('target')
    expect(target.getAttribute('role')).toBeNull()
    expect(target.getAttribute('data-source')).toBeNull()
  })

  it('composes onto a slotted light-DOM child and follows it', async () => {
    class SlottedHost extends HTMLElement {
      constructor() {
        super()
        this.attachShadow({ mode: 'open' }).innerHTML = '<slot></slot>'
      }
    }

    customElements.define('praxis-slotted-host', SlottedHost)

    const host = document.createElement('praxis-slotted-host')
    const first = document.createElement('button')
    first.className = 'first'
    host.appendChild(first)
    document.body.appendChild(host)

    const composition = composeSlottedChild(host, {
      class: 'composed',
      attrs: { 'aria-label': 'Slotted action' },
    })

    expect(composition.target).toBe(first)
    expect(first.className).toContain('composed')
    expect(first.getAttribute('aria-label')).toBe('Slotted action')

    const second = document.createElement('button')
    second.className = 'second'
    host.replaceChildren(second)

    await new Promise<void>((resolve) => queueMicrotask(resolve))

    expect(composition.target).toBe(second)

    composition.dispose()
    expect(second.className).toBe('second')
  })

  it('releases host attributes on dispose after a pipeline re-run', async () => {
    const Widget = createContractComponent({ tag: 'div', name: 'Widget' })
    customElements.define('praxis-composed-host', Widget)
    const host = document.createElement('praxis-composed-host')
    document.body.appendChild(host)

    const handle = composeElement(host, { attrs: { 'data-source': 'praxis' }, class: 'composed' })

    // update() re-runs the pipeline, which reads every host attribute as input.
    ;(host as HTMLElement & { update(): void }).update()
    await new Promise<void>((resolve) => queueMicrotask(resolve))

    expect(host.getAttribute('data-source')).toBe('praxis')
    expect(host.classList.contains('composed')).toBe(true)

    handle.dispose()
    expect(host.getAttribute('data-source')).toBeNull()
    expect(host.classList.contains('composed')).toBe(false)
  })
})
