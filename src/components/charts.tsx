'use client';

import { cn } from '@/lib/cn';

export interface Segment {
  label: string;
  value: number;
  color: string;
}

export interface ActiveSegment {
  ring: number;
  index: number;
}

/**
 * Donut SVG interactif multi-anneaux (anneau 0 = extérieur).
 * Contrôlé : le parent gère le segment actif (survol graphique OU légende).
 */
export function DonutChart({
  rings,
  size = 220,
  thickness = 24,
  gap = 8,
  active,
  onActiveChange,
  centerTitle,
  centerValue,
  className,
}: {
  rings: Segment[][];
  size?: number;
  thickness?: number;
  gap?: number;
  active: ActiveSegment | null;
  onActiveChange: (a: ActiveSegment | null) => void;
  centerTitle: string;
  centerValue: string | number;
  className?: string;
}) {
  const c = size / 2;
  const activeSeg = active ? rings[active.ring]?.[active.index] : undefined;
  const activeTotal = active ? rings[active.ring].reduce((s, x) => s + x.value, 0) : 0;

  return (
    <svg viewBox={`0 0 ${size} ${size}`} className={cn('h-auto w-full', className)} style={{ maxWidth: size }} role="img">
      {rings.map((segs, r) => {
        const radius = c - thickness / 2 - r * (thickness + gap);
        const circ = 2 * Math.PI * radius;
        const total = segs.reduce((s, x) => s + x.value, 0);
        const nonZero = segs.filter((s) => s.value > 0).length;
        let offset = 0;
        return (
          <g key={r} transform={`rotate(-90 ${c} ${c})`}>
            <circle cx={c} cy={c} r={radius} fill="none" stroke="#E8EFE8" strokeWidth={thickness} />
            {total > 0 &&
              segs.map((s, i) => {
                if (s.value <= 0) return null;
                const len = (s.value / total) * circ;
                const sep = nonZero > 1 ? Math.min(2.5, len / 3) : 0;
                const isActive = active?.ring === r && active.index === i;
                const dim = active && !isActive;
                const el = (
                  <circle
                    key={i}
                    cx={c}
                    cy={c}
                    r={radius}
                    fill="none"
                    stroke={s.color}
                    strokeWidth={isActive ? thickness + 6 : thickness}
                    strokeDasharray={`${Math.max(len - sep, 0.01)} ${circ}`}
                    strokeDashoffset={-offset}
                    opacity={dim ? 0.35 : 1}
                    className="cursor-pointer transition-all duration-200"
                    onMouseEnter={() => onActiveChange({ ring: r, index: i })}
                    onMouseLeave={() => onActiveChange(null)}
                    onClick={() => onActiveChange(isActive ? null : { ring: r, index: i })}
                  >
                    <title>{`${s.label} : ${s.value}`}</title>
                  </circle>
                );
                offset += len;
                return el;
              })}
          </g>
        );
      })}
      <text x={c} y={c - 6} textAnchor="middle" className="fill-ink font-display" style={{ fontSize: size * 0.13, fontWeight: 800 }}>
        {activeSeg ? activeSeg.value : centerValue}
      </text>
      <text x={c} y={c + size * 0.08} textAnchor="middle" className="fill-ink-muted" style={{ fontSize: size * 0.055, fontWeight: 600 }}>
        {activeSeg
          ? `${activeSeg.label.length > 22 ? `${activeSeg.label.slice(0, 21)}…` : activeSeg.label} · ${activeTotal ? Math.round((activeSeg.value / activeTotal) * 100) : 0}%`
          : centerTitle}
      </text>
    </svg>
  );
}

/** Jauge semi-circulaire (0-100 %). */
export function GaugeChart({ value, label, sublabel }: { value: number; label: string; sublabel?: string }) {
  const v = Math.min(100, Math.max(0, value));
  const r = 100;
  const len = Math.PI * r;
  const angle = Math.PI * (1 - v / 100);
  const knobX = 120 + r * Math.cos(angle);
  const knobY = 120 - r * Math.sin(angle);
  return (
    <svg viewBox="0 0 240 140" className="h-auto w-full max-w-[320px]">
      <defs>
        <linearGradient id="gaugeGrad" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0%" stopColor="#5BA829" />
          <stop offset="100%" stopColor="#165B29" />
        </linearGradient>
      </defs>
      <path d="M 20 120 A 100 100 0 0 1 220 120" fill="none" stroke="#E8EFE8" strokeWidth="18" strokeLinecap="round" />
      <path
        d="M 20 120 A 100 100 0 0 1 220 120"
        fill="none"
        stroke="url(#gaugeGrad)"
        strokeWidth="18"
        strokeLinecap="round"
        strokeDasharray={`${(len * v) / 100} ${len}`}
        className="transition-all duration-700"
      />
      {v > 0 && <circle cx={knobX} cy={knobY} r="7" fill="#FFFFFF" stroke="#165B29" strokeWidth="3" />}
      <text x="120" y="100" textAnchor="middle" className="fill-ink font-display" style={{ fontSize: 34, fontWeight: 800 }}>
        {Math.round(v)}%
      </text>
      <text x="120" y="122" textAnchor="middle" className="fill-ink-muted" style={{ fontSize: 11, fontWeight: 600 }}>
        {label}
      </text>
      {sublabel && (
        <text x="120" y="137" textAnchor="middle" className="fill-ink-muted" style={{ fontSize: 9 }}>
          {sublabel}
        </text>
      )}
      <text x="20" y="138" textAnchor="middle" className="fill-ink-muted" style={{ fontSize: 9 }}>0</text>
      <text x="220" y="138" textAnchor="middle" className="fill-ink-muted" style={{ fontSize: 9 }}>100</text>
    </svg>
  );
}
