import { useState } from 'react'
import { ProgressSwitch } from '../components/Nav'
import { BodyWeightCard } from '../components/BodyWeightCard'
import { MeasurementsCard } from '../components/MeasurementsCard'

// Swedish dates happen to be written YYYY-MM-DD, the format the API wants.
// toISOString() would give the UTC day, which can be yesterday or tomorrow.
const today = () => new Date().toLocaleDateString('sv-SE')

export function Body() {
  const [day, setDay] = useState(today)
  return (
    <>
      <h1>Body</h1>
      <ProgressSwitch />
      <label className="row short">
        <span>Date</span>
        <input
          type="date"
          value={day}
          max={today()}
          // Clearing the date would leave nothing valid to save, so ignore it.
          onChange={(e) => e.target.value && setDay(e.target.value)}
        />
      </label>
      <div className="two-col">
        <BodyWeightCard day={day} />
        <MeasurementsCard day={day} />
      </div>
    </>
  )
}
