const DAY_MS = 24 * 60 * 60 * 1000

type Reading = { time: number; value: number }

/**
 * Adds the average of the last 7 days to each reading (oldest first).
 * Body weight jumps around with food and water; the average shows the trend.
 */
export function withRollingAverage<T extends Reading>(readings: T[], days = 7) {
  return readings.map((reading) => {
    // Round the gap, because a day is 23 or 25 hours when the clocks change.
    const recent = readings.filter((other) => {
      const age = Math.round((reading.time - other.time) / DAY_MS)
      return age >= 0 && age < days
    })
    const average = recent.reduce((sum, r) => sum + r.value, 0) / recent.length
    return { ...reading, average }
  })
}
