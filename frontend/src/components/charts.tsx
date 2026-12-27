// The app's charts. Everything that makes them look alike lives here.
import type { ReactNode } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from 'recharts'
import { formatShortDate } from '../units'
import { useLaptop } from '../useScreen'

// From index.css, so charts change with the theme like everything else.
const SERIES = 'var(--series)'
const HIGHLIGHT = 'var(--pr)' // marks PRs, the one thing meant to stand out
const MUTED = 'var(--muted)'
const GRID = 'var(--control)'
const SURFACE = 'var(--card)'

// Taller on a laptop, where there's room.
const useHeight = () => (useLaptop() ? 320 : 220)
const margin = { top: 12, right: 12, bottom: 0, left: 0 }
const axis = {
  stroke: GRID,
  tick: { fill: MUTED, fontSize: 12 },
  tickLine: false,
}

export type TrendPoint = {
  time: number
  value: number
  average?: number // draws a second, smoothed line
  highlight?: boolean
  note?: string // an extra line in the tooltip
}

type Format = (value: number) => string

type DotProps = { cx?: number; cy?: number; index?: number; payload?: TrendPoint }

/** Dots get a ring in the card colour, so they stay clear of the line. */
function TrendDot({ cx, cy, payload }: DotProps) {
  if (cx === undefined || cy === undefined) return null
  const highlight = payload?.highlight
  return (
    <circle
      cx={cx}
      cy={cy}
      r={highlight ? 6 : 4}
      fill={highlight ? HIGHLIGHT : SERIES}
      stroke={SURFACE}
      strokeWidth={2}
    />
  )
}

function Tip({ title, lines }: { title: string; lines: string[] }) {
  return (
    <div className="chart-tip">
      <span className="muted">{title}</span>
      {lines.map((line, i) => (i === 0 ? <strong key={line}>{line}</strong> : <span key={line}>{line}</span>))}
    </div>
  )
}

type TrendProps = { label: string; points: TrendPoint[]; format: Format; unit: string }

export function TrendChart({ label, points, format, unit }: TrendProps) {
  const height = useHeight()
  const smoothed = points.some((p) => p.average !== undefined)

  const tooltip = ({ active, payload }: TooltipContentProps) => {
    const point = payload?.[0]?.payload as TrendPoint | undefined
    if (!active || !point) return null
    const lines = [`${format(point.value)} ${unit}`]
    if (point.average !== undefined) {
      lines.push(`7-day average ${format(point.average)} ${unit}`)
    }
    if (point.note) lines.push(point.note)
    return <Tip title={formatShortDate(point.time)} lines={lines} />
  }

  return (
    <div role="img" aria-label={label}>
      <ResponsiveContainer width="100%" height={height}>
        <LineChart data={points} margin={margin}>
          <CartesianGrid vertical={false} stroke={GRID} />
          {/* A real time scale: a two-week gap looks twice as wide as one week. */}
          <XAxis
            {...axis}
            dataKey="time"
            type="number"
            scale="time"
            domain={['dataMin', 'dataMax']}
            padding={{ left: 8, right: 8 }}
            tickFormatter={formatShortDate}
            minTickGap={32}
          />
          {/* Not from zero: a 2 kg gain on 80 kg would look like a flat line. */}
          <YAxis
            {...axis}
            domain={['auto', 'auto']}
            width={48}
            axisLine={false}
            tickFormatter={format}
          />
          <Tooltip content={tooltip} cursor={{ stroke: MUTED }} />
          <Line
            dataKey="value"
            stroke={smoothed ? 'none' : SERIES}
            strokeWidth={2}
            dot={smoothed ? { r: 4, fill: MUTED, stroke: SURFACE, strokeWidth: 2 } : TrendDot}
            isAnimationActive={false}
          />
          {smoothed && (
            <Line dataKey="average" stroke={SERIES} strokeWidth={2} dot={false} isAnimationActive={false} />
          )}
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

export type BarPoint = { time: number; value: number; note?: string }

export function WeeklyBars({ label, points, format }: { label: string; points: BarPoint[]; format: Format }) {
  const height = useHeight()
  const tooltip = ({ active, payload }: TooltipContentProps) => {
    const point = payload?.[0]?.payload as BarPoint | undefined
    if (!active || !point) return null
    const lines = [format(point.value)]
    if (point.note) lines.push(point.note)
    return <Tip title={`Week of ${formatShortDate(point.time)}`} lines={lines} />
  }

  return (
    <div role="img" aria-label={label}>
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={points} margin={margin}>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis {...axis} dataKey="time" tickFormatter={formatShortDate} minTickGap={16} />
          {/* Bars always start at zero, because their length is the value. */}
          <YAxis {...axis} width={48} axisLine={false} allowDecimals={false} tickFormatter={compact} />
          <Tooltip content={tooltip} cursor={{ fill: GRID, opacity: 0.5 }} />
          <Bar
            dataKey="value"
            fill={SERIES}
            maxBarSize={24}
            radius={[4, 4, 0, 0]}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

/** 22455 -> "22K" */
const compact = (value: number) =>
  value.toLocaleString('en', { notation: 'compact', maximumFractionDigits: 1 })

type DataTableProps = { columns: string[]; rows: ReactNode[][] }

/** The same numbers as text, for screen readers and for reading exact values. */
export function DataTable({ columns, rows }: DataTableProps) {
  return (
    <details>
      <summary>Show as table</summary>
      <div className="entries">
        <table>
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column}>{column}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={i}>
                {row.map((cell, j) => (
                  <td key={j}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  )
}

export function StatTiles({ tiles }: { tiles: [label: string, value: string, detail?: string][] }) {
  return (
    <dl className="tiles">
      {tiles.map(([label, value, detail]) => (
        <div className="card" key={label}>
          <dt className="muted">{label}</dt>
          <dd>
            <strong>{value}</strong>
            {detail && <span className="muted">{detail}</span>}
          </dd>
        </div>
      ))}
    </dl>
  )
}
