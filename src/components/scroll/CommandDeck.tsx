/**
 * CommandDeck — frame 00 of the scroll timeline, and the whole picture at once.
 *
 * A bento cluster rather than a dense grid: separation comes from real gaps, and
 * hierarchy from card size, so no element has to be shrunk to earn its place.
 *
 *   posture card (tall)  │  four exposure cards (2x2)
 *   attention queue      │  next on the calendar
 *   signal strip (full width)
 *
 * The posture card absorbs the compliance readouts — score, systems, assets —
 * so those never need a tile of their own; the calendar card carries the event
 * and task counts in its header and footer. Every card navigates to its hub.
 *
 * Motion rules of the house, applied here:
 *  - Only `transform` and `opacity` animate; bars fill with `scaleX`, never width.
 *  - Entrance is staggered (~45ms) and plays once — this frame is seen on load,
 *    which is the one place a deliberate entrance earns its keep.
 *  - Hover is gated behind a fine pointer; press feedback is instant.
 *  - Reduced motion drops the movement and keeps the information.
 */
import { useEffect, useState, type CSSProperties } from "react";
import { useNavigate } from "react-router-dom";
import { format } from "date-fns";
import {
  Activity,
  ArrowUpRight,
  CalendarCheck,
  ChevronRight,
  Clock,
  ShieldAlert,
  ShieldCheck,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { CountUp, PostureRing } from "./Instruments";
import type { CommandMetrics, Tone, UpcomingEvent } from "@/hooks/useCommandMetrics";

/** Ticking mono readout. Isolated so the per-second tick never re-renders the deck. */
function LiveClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);
  return (
    <time
      className="sc-mono sc-num text-[11px] tracking-[0.16em] text-muted-foreground"
      dateTime={now.toISOString()}
    >
      {format(now, "HH:mm:ss")}
    </time>
  );
}

/**
 * A hairline bar that fills on mount. `ratio` is the true value; `index` only
 * paces the cascade. Fill is a `scaleX` from the left edge — GPU work, no layout.
 */
function DeckBar({
  ratio,
  tone = "primary",
  index = 0,
  className = "",
}: {
  ratio: number;
  tone?: Tone;
  index?: number;
  className?: string;
}) {
  const style = { "--w": Math.max(0, Math.min(1, ratio || 0)), "--i": index } as CSSProperties;
  return (
    <span className={`sc-bar ${className}`} data-tone={tone} style={style} aria-hidden>
      <i />
    </span>
  );
}

interface StatDef {
  key: string;
  label: string;
  value: number;
  icon: LucideIcon;
  tone: Tone;
  ratio: number;
  /** Up to two short right-aligned lines giving the number its denominator. */
  context: string[];
  foot: string;
  href: string;
}

function StatCard({ stat, index }: { stat: StatDef; index: number }) {
  const navigate = useNavigate();
  const Icon = stat.icon;
  return (
    <button
      type="button"
      onClick={() => navigate(stat.href)}
      data-tone={stat.tone}
      className="sc-card sc-card-btn sc-reveal sc-stagger justify-between gap-5 p-5"
      style={{ "--i": index + 2 } as CSSProperties}
      aria-label={`${stat.label}: ${stat.value}. ${stat.foot}. Open hub.`}
    >
      <span className="flex items-center gap-2.5">
        <span className="sc-dot" aria-hidden />
        <span className="sc-mono sc-label">{stat.label}</span>
        <Icon className="sc-stat-icon ml-auto h-4 w-4" strokeWidth={1.6} aria-hidden />
      </span>

      <span className="flex items-end justify-between gap-6">
        <span className="font-serif text-[3rem] font-bold leading-[0.88] tracking-tight sm:text-[3.5rem]">
          <CountUp value={stat.value} immediate />
        </span>
        <span className="sc-mono grid gap-1 pb-1.5 text-right text-[10px] uppercase leading-[1.5] tracking-[0.14em] text-muted-foreground/75">
          {stat.context.map((line) => (
            <span key={line}>{line}</span>
          ))}
        </span>
      </span>

      <span className="grid gap-3">
        <DeckBar ratio={stat.ratio} tone={stat.tone} index={index} />
        <span className="flex items-center justify-between gap-3">
          <span className="truncate text-[11px] text-muted-foreground">{stat.foot}</span>
          <ArrowUpRight className="sc-go h-3.5 w-3.5 shrink-0 text-foreground" aria-hidden />
        </span>
      </span>
    </button>
  );
}

const CATEGORY_LABEL: Record<UpcomingEvent["category"], string> = {
  meetings: "Meeting",
  audits: "Audit",
  compliance: "Compliance",
  training: "Training",
};

const whenLabel = (inDays: number) =>
  inDays === 0 ? "today" : inDays === 1 ? "tomorrow" : `in ${inDays} days`;

export function CommandDeck({ metrics }: { metrics: CommandMetrics }) {
  const { violations, remediation, compliance, events, tasks, attention, posture } = metrics;
  const navigate = useNavigate();

  // Two frames of headroom so the browser has a 0% state to transition away from.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let inner = 0;
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => setReady(true));
    });
    return () => {
      cancelAnimationFrame(outer);
      cancelAnimationFrame(inner);
    };
  }, []);

  /** The four exposure numbers — what is wrong right now, in severity order. */
  const stats: StatDef[] = [
    {
      key: "overdue",
      label: "Past due",
      value: remediation.overdue,
      icon: Clock,
      tone: "danger",
      ratio: remediation.live > 0 ? remediation.overdue / remediation.live : 0,
      context: [`${remediation.live} still open`, `${remediation.total} on record`],
      foot: "Remediation deadlines already missed",
      href: "/remediation",
    },
    {
      key: "critical",
      label: "Critical findings",
      value: remediation.critical,
      icon: Activity,
      tone: "danger",
      ratio: remediation.live > 0 ? remediation.critical / remediation.live : 0,
      context: [`of ${remediation.live} open`, "highest severity"],
      foot: remediation.critical > 0 ? "Unresolved, needs action now" : "Nothing at critical severity",
      href: "/remediation",
    },
    {
      key: "violations",
      label: "Open violations",
      value: violations.open,
      icon: ShieldAlert,
      tone: "warn",
      ratio: violations.total > 0 ? violations.open / violations.total : 0,
      context: [`${violations.total} on record`, `${violations.closed} closed`],
      foot: violations.total > 0 ? "Awaiting a final decision" : "No cases registered yet",
      href: "/violations",
    },
    {
      key: "remediations",
      label: "Open remediations",
      value: remediation.open,
      icon: Wrench,
      tone: "warn",
      ratio: remediation.total > 0 ? remediation.open / remediation.total : 0,
      context: [`${remediation.review} in review`, `${remediation.closed} closed`],
      foot: "In progress or not yet started",
      href: "/remediation",
    },
  ];

  const signals: { key: string; label: string; value: number; tone: Tone; note: string }[] = [
    {
      key: "closure",
      label: "Case closure",
      value: violations.closureRate,
      tone: "good",
      note: `${violations.closed} of ${violations.total} violations closed`,
    },
    {
      key: "progress",
      label: "Remediation progress",
      value: remediation.progress,
      tone: "warn",
      note: `${remediation.closed} of ${remediation.total} findings closed`,
    },
    {
      key: "coverage",
      label: "Asset coverage",
      value: compliance.score,
      tone: "primary",
      note: `${compliance.passed} of ${compliance.total} assets passing`,
    },
    {
      key: "cadence",
      label: "Cadence locked",
      value: events.readiness,
      tone: "accent",
      note: `${events.locked} of ${events.total} events confirmed`,
    },
  ];

  return (
    <div className="sc-deck" data-ready={ready ? "" : undefined}>
      {/* ── Identity + live status ─────────────────────────────────────── */}
      <div className="mt-7 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div>
          <p className="sc-reveal sc-d1 sc-mono text-[11px] uppercase tracking-[0.34em] text-accent">
            GRC Command Center
          </p>
          <h1 className="sc-reveal sc-d2 mt-3 font-serif text-[2.25rem] font-bold leading-[1.04] tracking-tight sm:text-[2.9rem] lg:text-[3.4rem]">
            Posture, <span className="text-primary text-glow">on the record.</span>
          </h1>
        </div>

        <div className="sc-reveal sc-d2 flex flex-wrap items-center gap-x-4 gap-y-2 pb-2">
          <span className="sc-flag" data-tone={posture.tone}>
            <i aria-hidden />
            <span className="sc-mono text-[10px] uppercase tracking-[0.24em]">{posture.label}</span>
          </span>
          <span className="hidden text-xs text-muted-foreground sm:inline">{posture.note}</span>
          <LiveClock />
        </div>
      </div>

      {/* ── Posture anchor + the four exposure cards ───────────────────── */}
      <div className="mt-7 grid gap-4 lg:grid-cols-[minmax(0,21rem)_minmax(0,1fr)]">
        <button
          type="button"
          onClick={() => navigate("/compliance")}
          data-tone="good"
          className="sc-card sc-card-btn sc-reveal sc-d3 items-center gap-5 p-6"
          aria-label={`Compliance posture: ${compliance.score} percent of ${compliance.total} assets pass. Open Compliance Hub.`}
        >
          <span className="flex w-full items-center gap-2.5">
            <span className="sc-dot" aria-hidden />
            <span className="sc-mono sc-label">Compliance posture</span>
            <ArrowUpRight className="sc-go ml-auto h-3.5 w-3.5 text-foreground" aria-hidden />
          </span>

          <PostureRing score={compliance.score} size={206} live />

          <dl className="grid w-full grid-cols-3 gap-2 border-t border-[hsl(var(--glow)/0.12)] pt-4 text-center">
            {(
              [
                ["Systems", compliance.systems],
                ["Assets", compliance.total],
                ["Passing", compliance.passed],
              ] as const
            ).map(([k, v]) => (
              <div key={k}>
                <dt className="sc-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground/70">{k}</dt>
                <dd className="sc-num mt-1.5 font-serif text-xl font-bold text-foreground">{v}</dd>
              </div>
            ))}
          </dl>

          {compliance.lastAssessed && (
            <p className="sc-mono text-center text-[10px] uppercase tracking-[0.14em] text-muted-foreground/65">
              Last assessment · {compliance.lastAssessed}
            </p>
          )}
        </button>

        <div className="grid gap-4 sm:grid-cols-2">
          {stats.map((stat, i) => (
            <StatCard key={stat.key} stat={stat} index={i} />
          ))}
        </div>
      </div>

      {/* ── The two working lists ──────────────────────────────────────── */}
      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
        <div
          className="sc-card sc-reveal sc-stagger flex flex-col p-5"
          style={{ "--i": 6 } as CSSProperties}
        >
          <div className="flex items-center gap-2.5">
            <span className="sc-dot" data-tone={attention.length > 0 ? "warn" : "good"} aria-hidden />
            <span className="sc-mono sc-label">Attention queue</span>
            <span className="sc-mono ml-auto text-[10px] uppercase tracking-[0.14em] text-muted-foreground/65">
              {attention.length > 0 ? `${attention.length} open threads` : "nothing outstanding"}
            </span>
          </div>

          {attention.length > 0 ? (
            <ul className="mt-2 divide-y divide-[hsl(var(--glow)/0.09)]">
              {attention.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => navigate(item.href)}
                    data-tone={item.tone}
                    className="sc-row group"
                    title={item.detail}
                  >
                    <span className="sc-dot" aria-hidden />
                    <span className="sc-mono sc-num w-7 shrink-0 text-lg text-foreground">{item.count}</span>
                    <span className="truncate text-sm text-foreground/90">{item.label}</span>
                    <span className="sc-mono ml-auto hidden shrink-0 text-[10px] uppercase tracking-[0.14em] text-muted-foreground/65 sm:inline">
                      {item.hub}
                    </span>
                    <ChevronRight className="sc-row-go h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-sm text-muted-foreground">
              All clear — no item is breaching a threshold.
            </p>
          )}
        </div>

        <div
          className="sc-card sc-reveal sc-stagger flex flex-col p-5"
          style={{ "--i": 7 } as CSSProperties}
        >
          <div className="flex items-center gap-2.5">
            <span className="sc-dot" data-tone="primary" aria-hidden />
            <span className="sc-mono sc-label">Next on the calendar</span>
            <span className="sc-mono ml-auto text-[10px] uppercase tracking-[0.14em] text-muted-foreground/65">
              {events.upcoming} upcoming
            </span>
          </div>

          {events.next.length > 0 ? (
            <ul className="mt-2 divide-y divide-[hsl(var(--glow)/0.09)]">
              {events.next.map((event) => (
                <li key={event.id}>
                  <button type="button" onClick={() => navigate("/events")} className="sc-row group">
                    <span
                      className="sc-dot"
                      style={{ background: `hsl(var(--category-${event.category}))`, boxShadow: "none" }}
                      aria-hidden
                    />
                    <span className="sc-mono w-14 shrink-0 text-[11px] uppercase tracking-[0.1em] text-muted-foreground">
                      {format(event.startDate, "dd MMM")}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-foreground">{event.title}</span>
                      <span className="sc-mono block text-[10px] uppercase tracking-[0.14em] text-muted-foreground/65">
                        {CATEGORY_LABEL[event.category]} · {whenLabel(event.inDays)}
                      </span>
                    </span>
                    <ChevronRight className="sc-row-go h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-sm text-muted-foreground">Nothing scheduled ahead.</p>
          )}

          <p className="sc-mono mt-auto pt-4 text-[10px] uppercase tracking-[0.14em] text-muted-foreground/65">
            {events.next7} within 7 days · {tasks.open} open tasks · {tasks.high} high priority
          </p>
        </div>
      </div>

      {/* ── Signal strip ───────────────────────────────────────────────── */}
      <div
        className="sc-card sc-reveal sc-stagger mt-4 grid gap-x-10 gap-y-6 p-5 sm:grid-cols-2 lg:grid-cols-4"
        style={{ "--i": 8 } as CSSProperties}
      >
        {signals.map((signal, i) => (
          <div key={signal.key}>
            <div className="mb-3 flex items-baseline justify-between gap-3">
              <span className="sc-mono sc-label">{signal.label}</span>
              <span className="sc-mono sc-num text-sm text-foreground">
                <CountUp value={signal.value} suffix="%" immediate />
              </span>
            </div>
            <DeckBar ratio={signal.value / 100} tone={signal.tone} index={i + 8} />
            <p className="mt-3 text-[11px] text-muted-foreground/75">{signal.note}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
