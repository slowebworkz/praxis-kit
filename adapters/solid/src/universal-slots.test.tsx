// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest'
import { render as solidRender, cleanup } from '@solidjs/testing-library'
import { createSignal } from 'solid-js'
import type { AnyRecord } from '@praxis-kit/primitive'
import { composeProps, createContractComponent } from './index'

afterEach(cleanup)

function setup() {
  return createContractComponent({ tag: 'button', name: 'Button', styling: { base: 'btn' } })
}

describe('composeProps re-exported from universal-slots/solid, with asChild', () => {
  it("merges the component's props with the render function's own", () => {
    const Button = setup()
    const own = vi.fn()
    const fromButton = vi.fn()
    const { container } = solidRender(() => (
      <Button asChild {...({ onClick: fromButton } as AnyRecord)}>
        {(props) => <a {...composeProps(props, { href: '/home', class: 'link', onClick: own })} />}
      </Button>
    ))
    const link = container.querySelector('a')!

    expect(link.getAttribute('href')).toBe('/home')
    expect(link.className.split(' ')).toEqual(['btn', 'link'])
    link.click()
    expect(own).toHaveBeenCalledTimes(1)
    expect(fromButton).toHaveBeenCalledTimes(1)
  })

  it("keeps the component's props reactive on the same element", () => {
    const Button = setup()
    const [label, setLabel] = createSignal('first')
    const { container } = solidRender(() => (
      <Button
        asChild
        {...({
          get 'aria-label'() {
            return label()
          },
        } as AnyRecord)}
      >
        {(props) => <a {...composeProps(props, { href: '/home' })} />}
      </Button>
    ))
    const link = container.querySelector('a')!
    expect(link.getAttribute('aria-label')).toBe('first')

    setLabel('second')
    expect(container.querySelector('a')).toBe(link)
    expect(link.getAttribute('aria-label')).toBe('second')
  })

  it("skips the component's handler when the element's own handler calls preventDefault, if asked", () => {
    const Button = setup()
    const fromButton = vi.fn()
    const { container } = solidRender(() => (
      <Button asChild {...({ onClick: fromButton } as AnyRecord)}>
        {(props) => (
          <a
            {...composeProps(
              props,
              { onClick: (event: MouseEvent) => event.preventDefault() },
              { eventPolicy: 'skip-source-on-default-prevented' },
            )}
          />
        )}
      </Button>
    ))
    container.querySelector('a')!.click()
    expect(fromButton).not.toHaveBeenCalled()
  })
})
