import { mergeCompositionProps } from '@universal-slots/core'
import type { EventHandler } from '@praxis-kit/adapter-utils'
import type { UnknownProps } from '../types'
import { chainHandlers, mergeClassNames, mergeStyles } from './policies'
import { isReactEventKey } from './predicates'

/**
 * Merge slot props into the child props using Universal Slots' framework-neutral
 * composition algorithm and Praxis Kit's React-specific merge policies.
 *
 * Slot props are the source; child props are the target. This preserves child
 * precedence for ordinary props while allowing React event, class, and style
 * behavior to remain adapter-specific.
 */
export function mergeProps(
  slotProps: UnknownProps,
  childProps: UnknownProps,
): UnknownProps {
  return mergeCompositionProps(slotProps, childProps, {
    isEventHandler: isReactEventKey,
    mergeEvent: (source, target) => chainHandlers(target as EventHandler, source as EventHandler),
    mergeClass: mergeClassNames,
    mergeStyle: mergeStyles,
  })
}
