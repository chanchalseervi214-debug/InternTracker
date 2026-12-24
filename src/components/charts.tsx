import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipProps,
} from "recharts";
import { STATUS_COLOR } from "@/components/common";
import { STATUSES, STATUS_LABEL, type Status } from "@/lib/types";

const tick = { fill: "var(--muted-foreground)", fontSize: 12 };

function Tip({ active, payload, label, unit }: TooltipProps<number, string> & { unit: string }) {
  const value = payload?.[0]?.value;
  if (!active || value === undefined) return null;
  return (
    <div className="rounded-full bg-ink px-3 py-1.5 text-xs font-semibold text-ink-foreground shadow-card">
      {label ? `${String(label)}: ` : ""}
      {value} {unit}
    </div>
  );
}

/** Pill-shaped monthly bars; the tallest month is darkest and the current month is hatched. */
export function PillBars({ data, height = 220 }: { data: { label: string; count: number }[]; height?: number }) {
  const max = Math.max(0, ...data.map((d) => d.count));
  const last = data.length - 1;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} barCategoryGap="16%" margin={{ top: 8, right: 0, bottom: 0, left: 0 }}>
        <defs>
          <pattern id="pill-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="8" height="8" fill="var(--card)" />
            <rect width="4" height="8" fill="var(--primary)" opacity="0.55" />
          </pattern>
        </defs>
        <XAxis dataKey="label" axisLine={false} tickLine={false} tick={tick} />
        <YAxis hide domain={[0, Math.max(1, max)]} />
        <Tooltip cursor={false} content={<Tip unit="applications" />} />
        <Bar dataKey="count" radius={999} maxBarSize={58} minPointSize={0} background={{ fill: "var(--muted)", radius: 999 }}>
          {data.map((d, i) => (
            <Cell
              key={d.label + String(i)}
              fill={
                i === last && d.count !== max
                  ? "url(#pill-hatch)"
                  : d.count === max
                    ? "var(--primary-strong)"
                    : i % 2 === 0
                      ? "var(--primary)"
                      : "var(--primary-soft)"
              }
            />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function StatusDonut({
  byStatus,
  total,
  size = 190,
}: {
  byStatus: Record<Status, number>;
  total: number;
  size?: number;
}) {
  const data = STATUSES.filter((s) => byStatus[s] > 0).map((s) => ({ status: s, name: STATUS_LABEL[s], value: byStatus[s] }));
  return (
    <div className="relative mx-auto" style={{ width: size, height: size }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          {total > 0 && <Tooltip content={<Tip unit="applications" />} />}
          <Pie
            data={total > 0 ? data : [{ status: "none", name: "No data", value: 1 }]}
            dataKey="value"
            nameKey="name"
            innerRadius="64%"
            outerRadius="96%"
            paddingAngle={total > 0 && data.length > 1 ? 4 : 0}
            cornerRadius={8}
            stroke="none"
            startAngle={90}
            endAngle={-270}
            isAnimationActive={false}
          >
            {total > 0 ? data.map((d) => <Cell key={d.status} fill={STATUS_COLOR[d.status]} />) : <Cell fill="var(--muted)" />}
          </Pie>
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display text-3xl font-medium leading-none">{total}</span>
        <span className="mt-1 text-xs text-muted-foreground">applications</span>
      </div>
    </div>
  );
}

export function StatusLegend({ byStatus, total }: { byStatus: Record<Status, number>; total: number }) {
  return (
    <ul className="space-y-2.5">
      {STATUSES.map((s) => (
        <li key={s} className="flex items-center gap-2.5 text-sm">
          <span className="size-3.5 rounded" style={{ background: STATUS_COLOR[s] }} aria-hidden />
          <span className="text-muted-foreground">{STATUS_LABEL[s]}</span>
          <span className="ml-auto font-semibold tabular-nums">
            {byStatus[s]}
            <span className="ml-1.5 font-normal text-muted-foreground">
              {total === 0 ? "0%" : `${Math.round((byStatus[s] / total) * 100)}%`}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Half-circle gauge for a 0–100 percentage. */
export function Gauge({ value, label }: { value: number; label: string }) {
  const r = 84;
  const length = Math.PI * r;
  const clamped = Math.min(100, Math.max(0, value));
  return (
    <div className="relative mx-auto w-full max-w-64" role="img" aria-label={`${label}: ${clamped}%`}>
      <svg viewBox="0 0 200 112" className="w-full">
        <defs>
          <linearGradient id="gauge-grad" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="var(--destructive)" />
            <stop offset="1" stopColor="var(--spark)" />
          </linearGradient>
        </defs>
        <path d={`M 16 100 A ${r} ${r} 0 0 1 184 100`} fill="none" stroke="var(--ink-muted)" strokeOpacity="0.35" strokeWidth="13" strokeLinecap="round" />
        {clamped > 0 && (
          <path
            d={`M 16 100 A ${r} ${r} 0 0 1 184 100`}
            fill="none"
            stroke="url(#gauge-grad)"
            strokeWidth="13"
            strokeLinecap="round"
            strokeDasharray={`${(clamped / 100) * length} ${length}`}
          />
        )}
      </svg>
      <div className="absolute inset-x-0 bottom-0 text-center">
        <span className="font-display text-5xl font-normal leading-none">{clamped}</span>
        <span className="ml-0.5 text-xl">%</span>
      </div>
    </div>
  );
}

export function TrendArea({ data, height = 240 }: { data: { label: string; total: number }[]; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 10, right: 8, bottom: 0, left: -18 }}>
        <defs>
          <linearGradient id="trend-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--primary)" stopOpacity="0.35" />
            <stop offset="1" stopColor="var(--primary)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <XAxis dataKey="label" axisLine={false} tickLine={false} tick={tick} />
        <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={tick} width={44} />
        <Tooltip cursor={{ stroke: "var(--border)" }} content={<Tip unit="total applications" />} />
        <Area type="monotone" dataKey="total" stroke="var(--primary)" strokeWidth={3} fill="url(#trend-fill)" dot={{ r: 4, fill: "var(--card)", stroke: "var(--primary)", strokeWidth: 2 }} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function WeekdayBars({ data, height = 150 }: { data: { label: string; count: number }[]; height?: number }) {
  const max = Math.max(0, ...data.map((d) => d.count));
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} barCategoryGap="22%" margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
        <XAxis dataKey="label" axisLine={false} tickLine={false} tick={tick} />
        <YAxis hide domain={[0, Math.max(1, max)]} />
        <Tooltip cursor={false} content={<Tip unit="applications" />} />
        <Bar dataKey="count" radius={999} maxBarSize={34} background={{ fill: "var(--muted)", radius: 999 }}>
          {data.map((d) => (
            <Cell key={d.label} fill={d.count === max && max > 0 ? "var(--spark)" : "var(--primary-soft)"} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
