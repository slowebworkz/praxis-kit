// @vitest-environment jsdom
/**
 * How `compose.with` merges the partner's handed-back props with the composing component's own:
 * handlers, style and (on the fallback path) class. Element targets go through `<svelte:element>`,
 * component targets (`as` a component reference) through the component's own spread.
 */
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, cleanup } from '@testing-library/svelte'
import Polymorphic from './Polymorphic.svelte'
import InnerButton from './component-reference-as.test-host.svelte'
import { createContractComponent } from './create-contract-component'

afterEach(cleanup)

type Calls = string[]

function partnerWith(defaults: Record<string, unknown>) {
  return createContractComponent({ tag: 'div', defaults: defaults as never })
}

function composing(partner: object, extra: Record<string, unknown> = {}) {
  return createContractComponent({ tag: 'button', compose: { with: partner as never }, ...extra })
}

function click(container: HTMLElement, selector = 'button'): void {
  container
    .querySelector(selector)!
    .dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
}

describe('compose.with — handlers on an element target', () => {
  it('runs both lowercase handlers, the composing component’s first', () => {
    const calls: Calls = []
    const partner = partnerWith({ onclick: () => calls.push('partner') })
    const { container } = render(Polymorphic, {
      bundle: composing(partner),
      onclick: () => calls.push('primary'),
    })

    click(container)

    expect(calls).toEqual(['primary', 'partner'])
  })

  it('runs both camelCase handlers, the composing component’s first', () => {
    const calls: Calls = []
    const partner = partnerWith({ onClick: () => calls.push('partner') })
    const { container } = render(Polymorphic, {
      bundle: composing(partner),
      onClick: () => calls.push('primary'),
    })

    click(container)

    expect(calls).toEqual(['primary', 'partner'])
  })

  it('runs a partner-only camelCase handler', () => {
    const partnerClick = vi.fn()
    const partner = partnerWith({ onClick: partnerClick })
    const { container } = render(Polymorphic, { bundle: composing(partner) })

    click(container)

    expect(partnerClick).toHaveBeenCalledOnce()
  })

  it('skips the partner’s handler when the composing component’s calls preventDefault', () => {
    const partnerClick = vi.fn()
    const partner = partnerWith({ onclick: partnerClick })
    const { container } = render(Polymorphic, {
      bundle: composing(partner),
      onclick: (event: Event) => event.preventDefault(),
    })

    click(container)

    expect(partnerClick).not.toHaveBeenCalled()
  })

  it('runs a handler forwarded to both sides by allProps once', () => {
    const handler = vi.fn()
    const partner = createContractComponent({ tag: 'div' })
    const bundle = createContractComponent({
      tag: 'button',
      compose: { with: partner, allProps: true },
    })
    const { container } = render(Polymorphic, { bundle, onClick: handler })

    click(container)

    expect(handler).toHaveBeenCalledOnce()
  })
})

describe('compose.with — handlers on a component target', () => {
  it('runs both camelCase handlers through the component’s spread', () => {
    const calls: Calls = []
    const partner = partnerWith({ onclick: () => calls.push('partner') })
    const { container } = render(Polymorphic, {
      bundle: composing(partner),
      as: InnerButton as never,
      onclick: () => calls.push('primary'),
    })

    click(container, '[data-testid="inner"]')

    expect(calls).toEqual(['primary', 'partner'])
  })
})

describe('compose.with — style', () => {
  it('merges a partner style object with the composing component’s style', () => {
    const partner = partnerWith({ style: { marginTop: '4px', color: 'red' } })
    const { container } = render(Polymorphic, {
      bundle: composing(partner),
      style: { color: 'blue' },
    })
    const button = container.querySelector('button')!

    expect(button.style.marginTop).toBe('4px')
    expect(button.style.color).toBe('blue')
  })

  it('renders a partner-only style object as declarations', () => {
    const partner = partnerWith({ style: { marginTop: '4px' } })
    const { container } = render(Polymorphic, { bundle: composing(partner) })
    const button = container.querySelector('button')!

    expect(button.getAttribute('style')).not.toContain('[object Object]')
    expect(button.style.marginTop).toBe('4px')
  })
})

describe('compose.with — class on the fallback path (partner without styling metadata)', () => {
  it('keeps one copy of a class both sides contribute', () => {
    const surface = createContractComponent({
      tag: 'div',
      styling: { base: 'shared partner-base' },
    })
    const bundle = createContractComponent({
      tag: 'div',
      compose: { with: { ...surface } as never },
      styling: { base: 'shared primary-base' },
    })
    const { container } = render(Polymorphic, { bundle })
    const tokens = container.querySelector('div')!.className.split(/\s+/)

    expect(tokens.filter((t) => t === 'shared')).toHaveLength(1)
    expect(tokens).toEqual(expect.arrayContaining(['partner-base', 'primary-base']))
  })
})
