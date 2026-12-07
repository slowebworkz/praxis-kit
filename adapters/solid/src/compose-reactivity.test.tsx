// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest'
import { render as solidRender, cleanup } from '@solidjs/testing-library'
import { createSignal } from 'solid-js'
import type { AnyRecord } from '@praxis-kit/primitive'
import { createContractComponent } from './create-contract-component'

afterEach(cleanup)

function setup() {
  const Surface = createContractComponent({ tag: 'div', styling: { base: 'surface' } })
  const Card = createContractComponent({
    tag: 'div',
    compose: { with: Surface },
    styling: { base: 'card' },
  })
  return { Card }
}

describe('compose.with: non-class primary props stay reactive after mount', () => {
  it('updates aria-label in place', () => {
    const { Card } = setup()
    const [label, setLabel] = createSignal('first')
    const { container } = solidRender(() => (
      <Card
        {...({
          get 'aria-label'() {
            return label()
          },
        } as AnyRecord)}
      />
    ))
    const element = container.querySelector('div')!
    expect(element.getAttribute('aria-label')).toBe('first')

    setLabel('second')
    expect(container.querySelector('div')).toBe(element)
    expect(element.getAttribute('aria-label')).toBe('second')
  })

  it('updates a data-* attribute in place', () => {
    const { Card } = setup()
    const [state, setState] = createSignal('closed')
    const { container } = solidRender(() => (
      <Card
        {...({
          get 'data-state'() {
            return state()
          },
        } as AnyRecord)}
      />
    ))
    const element = container.querySelector('div')!
    expect(element.getAttribute('data-state')).toBe('closed')

    setState('open')
    expect(container.querySelector('div')).toBe(element)
    expect(element.getAttribute('data-state')).toBe('open')
  })

  it('calls the current onClick after the handler changes', () => {
    const { Card } = setup()
    const first = vi.fn()
    const second = vi.fn()
    const [handler, setHandler] = createSignal<() => void>(first)
    const { container } = solidRender(() => (
      <Card
        {...({
          get onClick() {
            return handler()
          },
        } as AnyRecord)}
      />
    ))
    const element = container.querySelector('div')!
    element.click()
    expect(first).toHaveBeenCalledTimes(1)

    setHandler(() => second)
    element.click()
    expect(second).toHaveBeenCalledTimes(1)
    expect(first).toHaveBeenCalledTimes(1)
  })

  it('control: class still updates (the existing getter workaround)', () => {
    const { Card } = setup()
    const [cls, setCls] = createSignal('one')
    const { container } = solidRender(() => (
      <Card
        {...({
          get class() {
            return cls()
          },
        } as AnyRecord)}
      />
    ))
    const element = container.querySelector('div')!
    expect(element.className).toContain('one')

    setCls('two')
    expect(element.className).toContain('two')
    expect(element.className).not.toContain('one')
  })
})

// Known limits, recorded in DECISIONS.md (`adapters/solid` — `compose.with` reactivity). `it.fails`
// passes while the limit holds; when one is fixed it starts failing, so flip it to `it`.
describe('compose.with: known limits', () => {
  it.fails('a prop key that first appears after mount reaches the element', () => {
    const { Card } = setup()
    const [extra, setExtra] = createSignal<AnyRecord>({})
    const { container } = solidRender(() => <Card {...extra()} />)

    setExtra({ 'data-late': 'yes' })
    expect(container.querySelector('div')!.getAttribute('data-late')).toBe('yes')
  })

  it.fails("runs the partner's onElement as well as the primary's", () => {
    const partnerHook = vi.fn()
    const primaryHook = vi.fn()
    const Surface = createContractComponent({ tag: 'div', onElement: partnerHook })
    const Card = createContractComponent({
      tag: 'div',
      compose: { with: Surface },
      onElement: primaryHook,
    })
    solidRender(() => <Card />)

    expect(primaryHook).toHaveBeenCalledTimes(1)
    expect(partnerHook).toHaveBeenCalledTimes(1)
  })
})
