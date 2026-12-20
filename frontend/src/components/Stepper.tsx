import { useState } from 'react'
import { tidy } from '../units'

type Props = {
  label: string
  value: number | null
  step: number
  min?: number
  startFrom?: number // where + and - begin when the field is empty
  placeholder?: string
  onChange: (value: number | null) => void
}

/** A number with big - and + buttons. You can also type into it. */
export function Stepper({
  label,
  value,
  step,
  min = 0,
  startFrom = 0,
  placeholder = '–',
  onChange,
}: Props) {
  // While typing, keep the raw text. Otherwise "62." would turn into "62"
  // before you could type the 5. null means "not typing".
  const [text, setText] = useState<string | null>(null)

  function type(input: string) {
    setText(input)
    const number = Number(input.replace(',', '.'))
    if (input.trim() === '') onChange(null)
    else if (Number.isFinite(number) && number >= min) onChange(number)
  }

  function nudge(direction: 1 | -1) {
    setText(null)
    // Snap to a multiple of the step: 132.3 lb goes to 135, not 137.3.
    // The small offset absorbs rounding errors from unit conversion.
    const steps = (value ?? startFrom) / step
    const next = direction === 1 ? Math.floor(steps + 0.001) + 1 : Math.ceil(steps - 0.001) - 1
    onChange(Math.max(min, next * step))
  }

  return (
    <div className="stepper" role="group" aria-label={label}>
      <button type="button" aria-label={`Less ${label}`} onClick={() => nudge(-1)}>
        −
      </button>
      <input
        aria-label={label}
        inputMode="decimal"
        placeholder={placeholder}
        value={text ?? (value === null ? '' : tidy(value))}
        onChange={(e) => type(e.target.value)}
        onFocus={(e) => e.target.select()}
        onBlur={() => setText(null)}
      />
      <button type="button" aria-label={`More ${label}`} onClick={() => nudge(1)}>
        +
      </button>
    </div>
  )
}
