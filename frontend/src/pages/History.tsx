import { WorkoutList } from '../components/WorkoutList'

export function History() {
  return (
    <>
      <h1>History</h1>
      <WorkoutList limit={200} />
    </>
  )
}
