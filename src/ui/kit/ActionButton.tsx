// The only place UI code touches the Astryx Button API.
import { Button } from '@astryxdesign/core/Button'
import type { Ref } from 'react'

type Props = {
  label: string
  onActivate: () => void
  variant?: 'primary' | 'secondary'
  isDisabled?: boolean
  ref?: Ref<HTMLButtonElement>
}

export function ActionButton({ label, onActivate, variant = 'secondary', isDisabled, ref }: Props) {
  return <Button label={label} variant={variant} isDisabled={isDisabled} onClick={onActivate} ref={ref} />
}
