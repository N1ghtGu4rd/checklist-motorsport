interface RadialGaugeProps {
  percent: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
  accent?: "lime" | "cyan";
}

export function RadialGauge({
  percent,
  size = 96,
  strokeWidth = 8,
  label = "LISTO",
  accent = "lime",
}: RadialGaugeProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const r = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * r;
  const offset = circumference - (clamped / 100) * circumference;

  const strokeColor = accent === "cyan" ? "#22d3ee" : "#a3e635";

  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 450ms ease" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="font-mono text-lg font-black leading-none text-white">
          {clamped}%
        </span>
        <span className="mt-1 font-mono text-[8px] font-bold uppercase tracking-widest text-slate-400">
          {label}
        </span>
      </div>
    </div>
  );
}
