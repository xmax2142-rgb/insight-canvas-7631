/**
 * Instrument primitives for the scroll stage — the visual vocabulary shared by
 * every frame. Values come straight from the live KPI computations; nothing
 * here derives or mutates data.
 */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowUpRight, TrendingDown, TrendingUp, type LucideIcon } from "lucide-react";
import { useEnteredOnce } from "./ScrollStage";

const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Counts to `value` once, the first time it scrolls into view.
 *
 * `immediate` opts out of that gate: the command deck is read at a glance
 * before any scrolling, and a readout sitting a few pixels below the observer's
 * margin must never be caught displaying a stale zero.
 */
export function CountUp({
  value,
  suffix = "",
  duration = 1100,
  immediate = false,
  className = "",
}: {
  value: number;
  suffix?: string;
  duration?: number;
  immediate?: boolean;
  className?: string;
}) {
  const { ref, entered: scrolledIn } = useEnteredOnce<HTMLSpanElement>();
  const entered = immediate || scrolledIn;
  const [display, setDisplay] = useState(0);
  const startedRef = useRef(false);

  useEffect(() => {
    if (!entered) return;
    // The run-up plays once; later changes to a live KPI snap straight through.
    if (startedRef.current) {
      setDisplay(value);
      return;
    }
    startedRef.current = true;
    if (prefersReducedMotion() || value === 0) {
      setDisplay(value);
      return;
    }
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(value * eased));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [entered, value, duration]);

  return (
    <span ref={ref} className={`sc-num ${className}`}>
      {display}
      {suffix}
    </span>
  );
}

/** Frame slate — the small typographic header that opens every scene. */
export function FrameSlate({ frame, phase, note }: { frame: string; phase: string; note?: string }) {
  return (
    <div className="sc-reveal flex items-baseline gap-3 sm:gap-4">
      <span className="sc-mono text-[11px] tracking-[0.28em] text-primary/80">{frame}</span>
      <span className="sc-mono text-[11px] uppercase tracking-[0.34em] text-foreground/85">{phase}</span>
      {note && (
        <span className="sc-mono hidden text-[11px] tracking-[0.18em] text-muted-foreground sm:inline">
          {note}
        </span>
      )}
      <span className="sc-rule ml-1 hidden flex-1 sm:block" />
    </div>
  );
}

/**
 * A KPI readout. Preserves the original card contract exactly — label, value,
 * trend direction + trend label, and click-through to the owning hub.
 */
export function Readout({
  label,
  value,
  suffix = "",
  icon: Icon,
  tone = "primary",
  trend,
  href,
  scale = "lg",
  className = "",
}: {
  label: string;
  value: number;
  suffix?: string;
  icon: LucideIcon;
  tone?: "primary" | "accent" | "danger" | "warn" | "good";
  trend: { direction: "up" | "down"; label: string };
  href: string;
  scale?: "lg" | "sm";
  className?: string;
}) {
  const navigate = useNavigate();
  const TrendIcon = trend.direction === "up" ? TrendingUp : TrendingDown;
  return (
    <button
      type="button"
      onClick={() => navigate(href)}
      data-tone={tone}
      className={`sc-readout group ${className}`}
      aria-label={`${label}: ${value}${suffix}. ${trend.label}. Open hub.`}
    >
      <span className="sc-readout-mark" aria-hidden />
      <span className="flex items-center justify-between gap-4">
        <span className="sc-mono text-[10px] uppercase tracking-[0.24em] text-muted-foreground">{label}</span>
        <Icon className="sc-readout-icon h-4 w-4" strokeWidth={1.75} aria-hidden />
      </span>
      <span
        className={`block font-serif font-bold leading-none tracking-tight ${
          scale === "lg" ? "text-[3.25rem] sm:text-[4.5rem]" : "text-[2.25rem] sm:text-[2.75rem]"
        }`}
      >
        <CountUp value={value} suffix={suffix} />
      </span>
      <span className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <TrendIcon
            className={`h-3.5 w-3.5 ${trend.direction === "up" ? "text-emerald-400" : "text-muted-foreground"}`}
            aria-hidden
          />
          {trend.label}
        </span>
        <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-foreground" aria-hidden />
      </span>
    </button>
  );
}

/**
 * A hairline bar whose fill is scrubbed by the frame's playhead (`--sp`).
 * `ratio` is the true data value; scroll only paces how it is drawn.
 */
export function ScrubBar({
  ratio,
  lag = 0,
  tone = "primary",
  className = "",
}: {
  ratio: number;
  lag?: number;
  tone?: "primary" | "accent" | "danger" | "warn" | "good";
  className?: string;
}) {
  const style = { "--w": Math.max(0, Math.min(1, ratio)), "--lag": lag } as CSSProperties;
  return (
    <span className={`sc-scrub ${className}`} data-tone={tone} style={style} aria-hidden>
      <i />
    </span>
  );
}

/**
 * The posture ring — compliance score drawn as the scroll advances.
 *
 * `live` marks the command deck's ring: it draws its arc once on mount and
 * carries an ambient radar sweep, because that ring is on screen before any
 * scrolling has happened and has no playhead to be scrubbed by.
 */
export function PostureRing({
  score,
  size = 260,
  live = false,
}: {
  score: number;
  size?: number;
  live?: boolean;
}) {
  const stroke = 2;
  const radius = size / 2 - 18;
  const circumference = 2 * Math.PI * radius;
  const style = {
    "--c": `${circumference.toFixed(2)}px`,
    "--t": Math.max(0, Math.min(1, score / 100)),
  } as CSSProperties;

  // Two frames of headroom so the browser has a 0% state to transition away from.
  const [drawn, setDrawn] = useState(!live);
  useEffect(() => {
    if (!live) return;
    let inner = 0;
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => setDrawn(true));
    });
    return () => {
      cancelAnimationFrame(outer);
      cancelAnimationFrame(inner);
    };
  }, [live]);

  return (
    <div
      className="sc-ring relative"
      data-live={live ? "" : undefined}
      data-drawn={drawn ? "" : undefined}
      style={{ width: size, height: size }}
    >
      {live && <span className="sc-ring-sweep" aria-hidden />}
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} aria-hidden className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="hsl(var(--glow) / 0.12)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius - 14}
          fill="none"
          stroke="hsl(var(--glow) / 0.07)"
          strokeWidth={1}
          strokeDasharray="2 8"
        />
        <circle
          className="sc-ring-arc"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="hsl(var(--primary))"
          strokeWidth={3}
          strokeLinecap="round"
          style={style}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-1">
        <span
          className="font-serif font-bold leading-none tracking-tight"
          style={{ fontSize: Math.round(size * 0.235) }}
        >
          <CountUp value={score} suffix="%" immediate={live} />
        </span>
        <span className="sc-mono text-[10px] uppercase tracking-[0.28em] text-muted-foreground">
          Asset pass rate
        </span>
      </div>
    </div>
  );
}

/** Centred measure for body copy inside a frame. */
export function Measure({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`max-w-[62ch] ${className}`}>{children}</div>;
}
