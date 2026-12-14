import { useState } from 'react';
import { useWidth } from '../lib/hooks';
import { formatNumber } from '../lib/format';

export interface Point {
  /** Short axis label. */
  label: string;
  /** Full label for the tooltip. */
  title: string;
  value: number;
}

const PAD = { top: 10, right: 8, bottom: 24, left: 30 };

/** "Nice" integer axis: returns the max and evenly spaced ticks (counts are whole numbers). */
function axis(maxValue: number) {
  const steps = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000, 10000];
  const step = steps.find((s) => maxValue / s <= 4) ?? Math.ceil(maxValue / 4);
  const max = Math.max(step, Math.ceil(maxValue / step) * step);
  const ticks: number[] = [];
  for (let t = 0; t <= max; t += step) ticks.push(t);
  return { max, ticks };
}

function Frame({ width, height, ticks, max }: { width: number; height: number; ticks: number[]; max: number }) {
  const plotH = height - PAD.top - PAD.bottom;
  return (
    <>
      {ticks.map((t) => {
        const y = PAD.top + plotH - (t / max) * plotH;
        return (
          <g key={t}>
            <line className="grid-line" x1={PAD.left} x2={width - PAD.right} y1={y} y2={y} />
            <text x={PAD.left - 8} y={y + 4} textAnchor="end">{formatNumber(t)}</text>
          </g>
        );
      })}
    </>
  );
}

// Show every label when there is room, otherwise every 2nd/3rd, always keeping the last.
function labelEvery(count: number, slot: number, minWidth: number) {
  const every = Math.max(1, Math.ceil(minWidth / slot));
  return (i: number) => (count - 1 - i) % every === 0;
}

/** Single-series column chart for counts over time. */
export function BarChart({ data, unit, height = 220 }: { data: Point[]; unit: string; height?: number }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const { max, ticks } = axis(Math.max(...data.map((d) => d.value), 0));
  const plotW = Math.max(0, width - PAD.left - PAD.right);
  const plotH = height - PAD.top - PAD.bottom;
  const slot = data.length ? plotW / data.length : 0;
  const barW = Math.max(2, Math.min(34, slot - 6));
  const show = labelEvery(data.length, slot, 34);
  const baseline = PAD.top + plotH;

  return (
    <div className="chart" ref={ref} style={{ height }}>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label={`${unit} by period`} className={hover !== null ? 'dim' : ''}>
          <Frame width={width} height={height} ticks={ticks} max={max} />
          {data.map((d, i) => {
            const h = (d.value / max) * plotH;
            const x = PAD.left + slot * i + (slot - barW) / 2;
            const r = Math.min(4, barW / 2, h);
            return (
              <g key={d.title} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
                {/* hit area wider than the mark */}
                <rect x={PAD.left + slot * i} y={PAD.top} width={slot} height={plotH + PAD.bottom} fill="transparent" />
                {h > 0 && (
                  <path
                    className={`bar ${hover === i ? 'on' : ''}`}
                    d={`M${x},${baseline} V${baseline - h + r} Q${x},${baseline - h} ${x + r},${baseline - h} H${x + barW - r} Q${x + barW},${baseline - h} ${x + barW},${baseline - h + r} V${baseline} Z`}
                  />
                )}
                {show(i) && <text x={x + barW / 2} y={height - 6} textAnchor="middle">{d.label}</text>}
              </g>
            );
          })}
        </svg>
      )}
      {hover !== null && data[hover] && (
        <div className="tip" style={{ left: PAD.left + slot * hover + slot / 2, top: baseline - (data[hover].value / max) * plotH - 8 }}>
          <b>{formatNumber(data[hover].value)} {unit}</b>
          {data[hover].title}
        </div>
      )}
    </div>
  );
}

/** Single-series line chart with a crosshair tooltip. */
export function LineChart({ data, unit, height = 200 }: { data: Point[]; unit: string; height?: number }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const { max, ticks } = axis(Math.max(...data.map((d) => d.value), 0));
  const plotW = Math.max(0, width - PAD.left - PAD.right);
  const plotH = height - PAD.top - PAD.bottom;
  const stepX = data.length > 1 ? plotW / (data.length - 1) : 0;
  const px = (i: number) => PAD.left + stepX * i;
  const py = (v: number) => PAD.top + plotH - (v / max) * plotH;
  const path = data.map((d, i) => `${i ? 'L' : 'M'}${px(i)},${py(d.value)}`).join(' ');
  const show = labelEvery(data.length, stepX || plotW, 68);

  return (
    <div className="chart" ref={ref} style={{ height }}>
      {width > 0 && data.length > 0 && (
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={`${unit} over time`}
          onMouseMove={(e) => {
            const x = e.clientX - e.currentTarget.getBoundingClientRect().left - PAD.left;
            setHover(Math.max(0, Math.min(data.length - 1, Math.round(x / (stepX || 1)))));
          }}
          onMouseLeave={() => setHover(null)}
        >
          <Frame width={width} height={height} ticks={ticks} max={max} />
          <path className="area" d={`${path} L${px(data.length - 1)},${PAD.top + plotH} L${px(0)},${PAD.top + plotH} Z`} />
          <path className="line" d={path} />
          {data.map((d, i) => show(i) && <text key={d.title} x={px(i)} y={height - 6} textAnchor={i === data.length - 1 ? 'end' : 'middle'}>{d.label}</text>)}
          {hover !== null && (
            <>
              <line className="cross" x1={px(hover)} x2={px(hover)} y1={PAD.top} y2={PAD.top + plotH} />
              <circle className="dot" cx={px(hover)} cy={py(data[hover].value)} r={5} />
            </>
          )}
        </svg>
      )}
      {hover !== null && data[hover] && (
        <div className="tip" style={{ left: Math.min(Math.max(px(hover), 60), width - 60), top: py(data[hover].value) - 10 }}>
          <b>{formatNumber(data[hover].value)} {unit}</b>
          {data[hover].title}
        </div>
      )}
    </div>
  );
}

/** Labelled horizontal bars: every row shows its name and value, so colour never carries meaning alone. */
export function HBars({ rows, tone }: { rows: { label: string; value: number; tone?: string; hint?: string }[]; tone?: string }) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <div className="hbars">
      {rows.map((r) => (
        <div className="hbar" key={r.label} title={r.hint ?? `${r.label}: ${formatNumber(r.value)}`}>
          <span className="lbl">{r.label}</span>
          <span className="track"><span className={`fill ${r.tone ?? tone ?? ''}`} style={{ width: `${(r.value / max) * 100}%`, display: r.value ? 'block' : 'none' }} /></span>
          <span className="val">{formatNumber(r.value)}</span>
        </div>
      ))}
    </div>
  );
}
