import { mergeCompositionProps } from 'universal-slots/core'
import type { UnknownProps } from '../types'
import { mergeClassNames, mergeStyles } from './policies'
import { isReactEventKey } from './predicates'

export function mergeProps(slotProps: UnknownProps, childProps: UnknownProps): UnknownProps {
  return mergeCompositionProps(slotProps, childProps, {
    isEventHandler: isReactEventKey,
    eventPolicy: 'skip-source-on-default-prevented',
    mergeClass: mergeClassNames,
    mergeStyle: mergeStyles,
  })
}
