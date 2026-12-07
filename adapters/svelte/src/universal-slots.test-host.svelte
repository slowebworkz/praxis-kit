<script lang="ts">
  import Polymorphic from './Polymorphic.svelte'
  import { composeProps } from './index'
  import type { AnyBuiltRuntime } from './types/built-runtime'

  // An `asChild` target that composes the component's props with its own through the exported
  // `composeProps`, as a consumer would. `own` is `$state` so a test can change it after mount.
  let {
    bundle,
    onclick,
    own: initial = {},
  }: {
    bundle: AnyBuiltRuntime
    onclick?: (event: Event) => void
    own?: Record<string, unknown>
  } = $props()
  let own = $state(initial)

  export function setOwn(next: Record<string, unknown>): void {
    own = next
  }
</script>

<Polymorphic {bundle} asChild {onclick}>
  {#snippet children(props)}
    <a data-testid="target" href="/home" {...composeProps(props, own)}>Home</a>
  {/snippet}
</Polymorphic>
