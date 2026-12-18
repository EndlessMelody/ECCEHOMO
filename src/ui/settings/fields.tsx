// Settings rows (Phase III). The only place Settings touches the Astryx form controls.
import { Slider } from '@astryxdesign/core/Slider'
import { Switch } from '@astryxdesign/core/Switch'
import { useId, type ReactNode } from 'react'
import styles from './settings.module.css'

export function Row({ children, note }: { children: ReactNode; note?: ReactNode }) {
  return (
    <div className={styles.row}>
      {children}
      {note && <p className={styles.note}>{note}</p>}
    </div>
  )
}

export function RangeField({ label, value, min, max, step = 1, format, onChange, note, disabled }: {
  label: string
  value: number
  min: number
  max: number
  step?: number
  format: (value: number) => string
  onChange: (value: number) => void
  note?: ReactNode
  disabled?: string
}) {
  return (
    <Row note={note}>
      <Slider label={label} min={min} max={max} step={step} value={value} width="100%" valueDisplay="text"
        controlClassName="settings-slider-track" controlStyle={{ minBlockSize: 44 }} formatValue={format} onChange={onChange}
        isDisabled={disabled !== undefined} disabledMessage={disabled} />
    </Row>
  )
}

export function ToggleField({ label, value, onChange, note, disabled }: {
  label: string
  value: boolean
  onChange: (value: boolean) => void
  note?: ReactNode
  disabled?: string
}) {
  return (
    <Row note={note}>
      <Switch label={label} value={value} onChange={onChange} width="100%" labelPosition="start" labelSpacing="spread"
        isDisabled={disabled !== undefined} disabledMessage={disabled} />
    </Row>
  )
}

export function ChoiceField<T extends string>({ label, value, options, onChange, note }: {
  label: string
  value: T
  options: readonly (readonly [T, string])[]
  onChange: (value: T) => void
  note?: ReactNode
}) {
  const id = useId()
  return (
    <Row note={note}>
      <fieldset role="radiogroup" aria-labelledby={id} className={styles.choice}>
        <legend id={id}>{label}</legend>
        <div className={styles.choices}>
          {options.map(([key, text]) => (
            <label key={key}>
              <input type="radio" name={id} checked={key === value} value={key}
                onChange={() => onChange(key)} />
              <span>{text}</span>
            </label>
          ))}
        </div>
      </fieldset>
    </Row>
  )
}
