import { ChevronLeft } from 'lucide-react'
import { Link, useParams, useSearchParams } from 'react-router'
import type { ExerciseDetail as Detail } from '../api'
import { difficultyName, EQUIPMENT_NAMES, MUSCLE_NAMES } from '../muscles'
import { useFetch } from '../useFetch'

export function ExerciseDetail() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const { data: exercise, error } = useFetch<Detail>(`/exercises/${id}`)
  if (error) return <p className="error">{error}</p>
  if (!exercise) return <p className="muted">Loading…</p>

  // Keep the list's filters when moving between exercises.
  const linkTo = (otherId: number) => ({ pathname: `/exercises/${otherId}`, search: params.toString() })
  const hasGuide = exercise.how_to !== null

  return (
    <>
      <Link className="quiet back" to={{ pathname: '/exercises', search: params.toString() }}>
        <ChevronLeft size={18} aria-hidden />
        All exercises
      </Link>
      <h1>{exercise.name}</h1>
      {exercise.difficulty && <p className="muted">{difficultyName(exercise.difficulty)}</p>}
      {hasGuide ? (
        <p className="lead">{exercise.how_to}</p>
      ) : (
        <p className="muted">There's no guide for this exercise yet.</p>
      )}
      {exercise.trained && (
        <Link className="button wide" to={`/progress?exercise=${exercise.id}`}>
          See your progress
        </Link>
      )}

      <div className="guide">
        {exercise.primary_muscles.length > 0 && (
          <section aria-label="Muscles">
            <h2>Muscles</h2>
            <ul className="chips" aria-label="Main muscles">
              {exercise.primary_muscles.map((m) => (
                <li key={m} className="chip main">
                  {MUSCLE_NAMES[m]}
                </li>
              ))}
            </ul>
            {exercise.secondary_muscles.length > 0 && (
              <>
                <p className="muted">Also works</p>
                <ul className="chips" aria-label="Also works">
                  {exercise.secondary_muscles.map((m) => (
                    <li key={m} className="chip">
                      {MUSCLE_NAMES[m]}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        )}

        {exercise.equipment.length > 0 && (
          <section aria-label="Equipment">
            <h2>Equipment</h2>
            <ul className="chips">
              {exercise.equipment.map((e) => (
                <li key={e} className="chip">
                  {EQUIPMENT_NAMES[e]}
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="two-col">
          <Tips title="Form tips" items={exercise.form_tips} />
          <Tips title="Common mistakes" items={exercise.common_mistakes} />
        </div>
        <Tips title="Injury risks" items={exercise.injury_risks} />

        {exercise.variations.length > 0 && (
          <section aria-label="Variations">
            <h2>Variations</h2>
            <ul className="plain variations">
              {exercise.variations.map(({ exercise: other, note }) => (
                <li key={other.id}>
                  <Link to={linkTo(other.id)}>{other.name}</Link>
                  <span className="muted">{note}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

      </div>
      {hasGuide && (
        <p className="muted">
          General guidance, not medical advice. If something hurts, stop, and check with a professional.
        </p>
      )}
    </>
  )
}

function Tips({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null
  return (
    <section aria-label={title}>
      <h2>{title}</h2>
      <ul className="tips">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </section>
  )
}
