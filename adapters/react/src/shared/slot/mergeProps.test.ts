import { describe, it, expect, vi } from 'vitest'
import { mergeProps } from './mergeProps'

describe('mergeProps', () => {
  it('preserves slot-only props when child has none', () => {
    expect(mergeProps({ id: 'slot' }, {})).toEqual({ id: 'slot' })
  })

  it('adds child-only props to the result', () => {
    expect(mergeProps({}, { 'data-x': '1' })).toEqual({ 'data-x': '1' })
  })

  it('child wins on plain prop conflict', () => {
    expect(mergeProps({ title: 'slot' }, { title: 'child' })).toEqual({ title: 'child' })
  })

  it('concatenates className: slot first, then child', () => {
    const result = mergeProps({ className: 'a' }, { className: 'b' })
    expect(result['className']).toBe('a b')
  })

  it('uses child className alone when slot has none', () => {
    expect(mergeProps({}, { className: 'b' })).toEqual({ className: 'b' })
  })

  it('chains event handlers: child fires first', () => {
    const order: string[] = []
    const slotClick = () => order.push('slot')
    const childClick = () => order.push('child')
    const result = mergeProps({ onClick: slotClick }, { onClick: childClick })
    ;(result['onClick'] as () => void)()
    expect(order).toEqual(['child', 'slot'])
  })

  it('skips the slot handler when the child handler prevents default', () => {
    type TestEvent = { defaultPrevented: boolean; preventDefault: () => void }
    const slot = vi.fn()
    const child = vi.fn((event: TestEvent) => event.preventDefault())
    const result = mergeProps({ onClick: slot }, { onClick: child })
    const event: TestEvent = {
      defaultPrevented: false,
      preventDefault() {
        this.defaultPrevented = true
      },
    }

    ;(result['onClick'] as (event: TestEvent) => void)(event)

    expect(child).toHaveBeenCalledOnce()
    expect(slot).not.toHaveBeenCalled()
  })

  it('forwards handler arguments through the chain', () => {
    const slot = vi.fn()
    const child = vi.fn()
    const result = mergeProps({ onFocus: slot }, { onFocus: child })
    ;(result['onFocus'] as (e: string) => void)('event')
    expect(child).toHaveBeenCalledWith('event')
    expect(slot).toHaveBeenCalledWith('event')
  })

  it('does not invoke an identical event handler twice', () => {
    const handler = vi.fn()
    const result = mergeProps({ onClick: handler }, { onClick: handler })

    ;(result['onClick'] as () => void)()

    expect(handler).toHaveBeenCalledOnce()
  })

  it('skips the slot handler when the child handler prevents default', () => {
    const slot = vi.fn()
    const child = vi.fn()
    const result = mergeProps({ onClick: slot }, { onClick: child })
    ;(result['onClick'] as (e: { defaultPrevented: boolean }) => void)({ defaultPrevented: true })
    expect(child).toHaveBeenCalledOnce()
    expect(slot).not.toHaveBeenCalled()
  })

  it('shallow-merges style with child values winning', () => {
    const result = mergeProps({ style: { color: 'red', top: 1 } }, { style: { color: 'blue' } })
    expect(result['style']).toEqual({ color: 'blue', top: 1 })
  })

  it('falls back to slot style when child style is undefined', () => {
    const result = mergeProps({ style: { color: 'red' } }, { style: undefined })
    expect(result['style']).toEqual({ color: 'red' })
  })

  it('keeps slot handler when child has no matching handler', () => {
    const slotClick = vi.fn()
    const result = mergeProps({ onClick: slotClick }, { id: 'child' })
    expect(result['onClick']).toBe(slotClick)
  })

  it('child wins when event key is present but child value is not a function', () => {
    const slotClick = vi.fn()
    const result = mergeProps({ onClick: slotClick }, { onClick: null })
    expect(result['onClick']).toBeNull()
  })

  it('child wins when event key is present but slot value is not a function', () => {
    const childClick = vi.fn()
    const result = mergeProps({ onClick: null }, { onClick: childClick })
    expect(result['onClick']).toBe(childClick)
  })

  it('merges style: child wins on key conflict', () => {
    const result = mergeProps(
      { style: { color: 'red', margin: '0' } },
      { style: { color: 'blue' } },
    )
    expect(result['style']).toEqual({ color: 'blue', margin: '0' })
  })

  it('does not apply style merge when slot has no style', () => {
    const childStyle = { color: 'blue' }
    const result = mergeProps({}, { style: childStyle })
    expect(result['style']).toBe(childStyle)
  })

  it('does not apply style merge when child style is not a plain object', () => {
    const result = mergeProps({ style: { color: 'red' } }, { style: 'invalid' as never })
    expect(result['style']).toBe('invalid')
  })

  it('keeps slot style when child style is explicitly undefined', () => {
    const slotStyle = { color: 'red' }
    const result = mergeProps({ style: slotStyle }, { style: undefined })
    expect(result['style']).toBe(slotStyle)
  })

  it('keeps slot style when child style is explicitly null', () => {
    const slotStyle = { color: 'red' }
    const result = mergeProps({ style: slotStyle }, { style: null as never })
    expect(result['style']).toBe(slotStyle)
  })

  it('concatenates class (Vue/Solid/Svelte naming) the same way as className', () => {
    const result = mergeProps({ class: 'a' }, { class: 'b' })
    expect(result['class']).toBe('a b')
  })

  it('does not mutate either input', () => {
    const slot = { className: 'a', onClick: () => {} }
    const child = { className: 'b' }
    mergeProps(slot, child)
    expect(slot.className).toBe('a')
    expect(child.className).toBe('b')
  })
})
