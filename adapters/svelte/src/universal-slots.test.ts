// @vitest-environment jsdom
/**
 * `composeProps`, re-exported from `universal-slots/svelte`, merging an `asChild` snippet's props
 * with the target's own.
 */
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, cleanup } from '@testing-library/svelte'
import { tick } from 'svelte'
import Host from './universal-slots.test-host.svelte'
import { composeProps } from './index'
import { createContractComponent } from './create-contract-component'

afterEach(cleanup)

const target = (container: HTMLElement): HTMLAnchorElement =>
  container.querySelector('[data-testid="target"]')!

describe('composeProps (universal-slots/svelte)', () => {
  it('joins the component’s class with the target’s, the component’s first', () => {
    const bundle = createContractComponent({ tag: 'button', styling: { base: 'base' } })
    const { container } = render(Host, { props: { bundle, own: { class: 'link' } } })

    expect(target(container).className).toBe('base link')
  })

  it('runs both click handlers, the target’s first', () => {
    const calls: string[] = []
    const bundle = createContractComponent({ tag: 'button' })
    const { container } = render(Host, {
      props: {
        bundle,
        onclick: () => calls.push('component'),
        own: { onclick: () => calls.push('target') },
      },
    })

    target(container).click()

    expect(calls).toEqual(['target', 'component'])
  })

  it('lets the target’s own attributes win', () => {
    const bundle = createContractComponent({
      tag: 'button',
      defaults: { 'data-x': 'component' } as never,
    })
    const { container } = render(Host, { props: { bundle, own: { 'data-x': 'target' } } })

    expect(target(container).getAttribute('data-x')).toBe('target')
  })

  it('updates the element when the target’s own props change', async () => {
    const bundle = createContractComponent({ tag: 'button', styling: { base: 'base' } })
    const { container, component } = render(Host, { props: { bundle, own: { class: 'one' } } })
    const element = target(container)

    component.setOwn({ class: 'two', 'aria-label': 'Home page' })
    await tick()

    expect(target(container)).toBe(element)
    expect(element.className).toBe('base two')
    expect(element.getAttribute('aria-label')).toBe('Home page')
  })

  it('merges style objects and strings into one declaration string', () => {
    expect(
      composeProps({ style: { marginTop: '4px', color: 'red' } }, { style: 'color: blue' }),
    ).toEqual({
      style: 'margin-top: 4px; color: blue',
    })
  })

  it('skips the component’s handler under skip-source-on-default-prevented', () => {
    const source = vi.fn()
    const merged = composeProps(
      { onclick: source },
      { onclick: (event: Event) => event.preventDefault() },
      { eventPolicy: 'skip-source-on-default-prevented' },
    )

    ;(merged['onclick'] as (event: Event) => void)(new Event('click', { cancelable: true }))

    expect(source).not.toHaveBeenCalled()
  })
})
