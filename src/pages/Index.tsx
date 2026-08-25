import { useState, useMemo, type CSSProperties } from "react";
import { useNavigate } from "react-router-dom";
import Header from "@/components/Header";
import DynamicWallpaper from "@/components/DynamicWallpaper";

import { Calendar } from "@/components/ui/calendar";
import {
  ShieldAlert,
  Wrench,
  Radar,
  ShieldCheck,
  ArrowUpRight,
  ArrowRight,
  AlertTriangle,
  Shield,
  CalendarDays,
  Activity,
  CheckCircle,
  ChevronDown,
} from "lucide-react";
import { useViolations } from "@/hooks/useViolations";
import { mockRemediationItems } from "@/lib/mockData";
import { mockEvents } from "@/data/mockEvents";
import { useAppStore } from "@/stores/appStore";
import { rollupAssets } from "@/types/compliance";
import { isAfter, startOfToday, isSameDay, startOfDay } from "date-fns";

import { ScrollStage, Scene } from "@/components/scroll/ScrollStage";
import { TimelineRail } from "@/components/scroll/TimelineRail";
import { AttestationLedger } from "@/components/scroll/AttestationLedger";
import {
  CountUp,
  FrameSlate,
  Measure,
  PostureRing,
  Readout,
  ScrubBar,
} from "@/components/scroll/Instruments";

const hubs = [
  {
    title: "Cyber Violations Hub",
    description: "Track, investigate, and resolve cybersecurity policy violations across your organization.",
    href: "/violations",
    icon: ShieldAlert,
    tone: "hsl(var(--destructive))",
    iconColor: "text-red-500",
  },
  {
    title: "Remediation Hub",
    description: "Monitor remediation progress from assessments and ensure timely resolution of findings.",
    href: "/remediation",
    icon: Wrench,
    tone: "hsl(38 92% 58%)",
    iconColor: "text-amber-500",
  },
  {
    title: "Event Horizon Hub",
    description: "Schedule and manage cybersecurity events, audits, training sessions, and deadlines.",
    href: "/events",
    icon: Radar,
    tone: "hsl(var(--primary))",
    iconColor: "text-cyan-500",
  },
  {
    title: "Compliance Hub",
    description: "Inventory of systems in your environment with this month's asset pass rate per category.",
    href: "/compliance",
    icon: ShieldCheck,
    tone: "hsl(158 62% 50%)",
    iconColor: "text-emerald-500",
  },
];

/** Scroll-scrubbed line: each word resolves as the frame's playhead advances. */
const ScrubLine = ({ text, className = "" }: { text: string; className?: string }) => (
  <span className={className}>
    {text.split(" ").map((word, i) => (
      <span key={`${word}-${i}`} className="sc-word" style={{ "--i": i } as CSSProperties}>
        {word}
        {i < text.split(" ").length - 1 ? " " : ""}
      </span>
    ))}
  </span>
);

const SECTION = "mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8";
const FRAME = "flex min-h-screen items-center py-24 lg:py-28";
/** Reveal-delay classes kept as literals so Tailwind never tree-shakes them. */
const DELAYS = ["sc-d2", "sc-d3", "sc-d4", "sc-d5"];

const Index = () => {
  const [date, setDate] = useState<Date | undefined>(new Date());
  const navigate = useNavigate();
  const { violations, openCount: openViolations, totalCount: totalViolations } = useViolations();

  const openRemediations = mockRemediationItems.filter(i => i.status === "open" || i.status === "in_progress").length;
  const closedRemediations = mockRemediationItems.filter(i => i.status === "closed").length;
  const totalRemediations = mockRemediationItems.length;
  const criticalFindings = mockRemediationItems.filter(i => i.priority === "critical" && i.status !== "closed").length;
  const upcomingEvents = mockEvents.filter(ev => isAfter(ev.startDate, startOfToday()) && ev.status !== "completed").length;

  const complianceSystems = useAppStore(s => s.complianceSystems);

  /** One rollup pass: the headline score plus the per-system detail it is made of. */
  const compliance = useMemo(() => {
    const perSystem = complianceSystems.map((s) => {
      const r = rollupAssets(s);
      return {
        id: s.id,
        name: s.name,
        environment: s.environment,
        lastAssessmentDate: s.lastAssessmentDate,
        passed: r.passed,
        total: r.total,
        rate: r.total > 0 ? Math.round((r.passed / r.total) * 100) : 0,
      };
    });
    const totals = perSystem.reduce(
      (acc, s) => ({ passed: acc.passed + s.passed, total: acc.total + s.total }),
      { passed: 0, total: 0 },
    );
    return {
      perSystem,
      passed: totals.passed,
      total: totals.total,
      score: totals.total > 0 ? Math.round((totals.passed / totals.total) * 100) : 0,
      lastAssessed: perSystem.reduce((latest, s) => (s.lastAssessmentDate > latest ? s.lastAssessmentDate : latest), ""),
    };
  }, [complianceSystems]);

  const complianceScore = compliance.score;

  const eventDates = useMemo(() => mockEvents.map(ev => startOfDay(ev.startDate)), []);
  const eventDateModifiers = useMemo(() => ({
    hasEvent: (day: Date) => eventDates.some(d => isSameDay(d, day)),
  }), [eventDates]);

  const handleDateSelect = (selected: Date | undefined) => {
    setDate(selected);
    if (selected) {
      navigate("/events");
    }
  };

  const closedViolations = Math.max(0, totalViolations - openViolations);
  const remediationProgress = totalRemediations > 0
    ? Math.round((closedRemediations / totalRemediations) * 100)
    : 0;

  return (
    <div className="min-h-screen animate-fade-in">
      <DynamicWallpaper />
      <Header />

      <ScrollStage>
        <TimelineRail />

        <main>
          {/* ── 00 / INTAKE ─────────────────────────────────────────────── */}
          <Scene
            id="intake"
            frame="00"
            phase="Intake"
            attestation={{
              control: "CTL-POSTURE-00",
              readings: [
                { k: "SCORE", v: `${complianceScore}%` },
                { k: "SYSTEMS", v: compliance.perSystem.length },
                { k: "ASSETS", v: compliance.total },
              ],
            }}
            className={FRAME}
          >
            <div className={SECTION}>
              <FrameSlate frame="00" phase="Intake" note="SESSION OPEN" />

              <div className="mt-10 grid items-center gap-14 lg:mt-14 lg:grid-cols-[1.15fr_auto] lg:gap-20">
                <div>
                  <p className="sc-reveal sc-d1 sc-mono text-[11px] uppercase tracking-[0.34em] text-accent">
                    GRC Command Center
                  </p>
                  <h1 className="sc-reveal sc-d2 mt-5 font-serif text-[2.75rem] font-bold leading-[1.04] tracking-tight sm:text-6xl lg:text-[4.25rem]">
                    Posture,
                    <span className="block text-primary text-glow">on the record.</span>
                  </h1>
                  <p className="sc-reveal sc-d3 mt-7 max-w-xl text-lg leading-relaxed text-foreground/85">
                    Monitor violations, track remediation, and manage compliance activities.
                  </p>
                  <Measure className="sc-reveal sc-d4 mt-4">
                    <p className="text-base leading-relaxed text-muted-foreground">
                      Your centralized dashboard for governance, risk, and compliance oversight. Stay ahead of
                      threats, maintain audit readiness, and ensure organizational security posture.
                    </p>
                  </Measure>

                  <div className="sc-reveal sc-d5 mt-10 flex items-center gap-3 text-muted-foreground">
                    <ChevronDown className="h-4 w-4 animate-pulse text-primary" strokeWidth={2} aria-hidden />
                    <span className="sc-mono text-[10px] uppercase tracking-[0.26em]">
                      Scroll — the wheel advances the assessment timeline
                    </span>
                  </div>
                </div>

                <div className="sc-reveal sc-d3 flex flex-col items-center gap-6">
                  <PostureRing score={complianceScore} />
                  <dl className="sc-mono grid grid-cols-3 gap-x-6 gap-y-1 text-center text-[10px] uppercase tracking-[0.18em]">
                    <div>
                      <dt className="text-muted-foreground/70">Systems</dt>
                      <dd className="mt-1 text-sm tracking-normal text-foreground">{compliance.perSystem.length}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground/70">Assets</dt>
                      <dd className="mt-1 text-sm tracking-normal text-foreground">{compliance.total}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground/70">Passing</dt>
                      <dd className="mt-1 text-sm tracking-normal text-foreground">{compliance.passed}</dd>
                    </div>
                  </dl>
                  {compliance.lastAssessed && (
                    <p className="sc-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground/70">
                      Last assessment · {compliance.lastAssessed}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </Scene>

          {/* ── 01 / EXPOSURE ───────────────────────────────────────────── */}
          <Scene
            id="exposure"
            frame="01"
            phase="Exposure"
            attestation={{
              control: "CTL-VIO-01",
              readings: [
                { k: "TOTAL", v: totalViolations },
                { k: "OPEN", v: openViolations },
                { k: "CLOSED", v: closedViolations },
              ],
            }}
            className={FRAME}
          >
            <div className={SECTION}>
              <FrameSlate frame="01" phase="Exposure" note="POLICY VIOLATIONS" />

              <div className="mt-10 grid gap-12 lg:mt-14 lg:grid-cols-[1fr_1.1fr] lg:gap-20">
                <div>
                  <h2 className="sc-reveal sc-d1 font-serif text-3xl font-bold leading-tight tracking-tight sm:text-4xl lg:text-[2.9rem]">
                    Every violation is named,
                    <span className="block text-muted-foreground">owned, and dated.</span>
                  </h2>
                  <Measure className="sc-reveal sc-d2 mt-6">
                    <p className="text-base leading-relaxed text-muted-foreground">
                      {hubs[0].description}
                    </p>
                  </Measure>
                  <a
                    href="/violations"
                    className="sc-reveal sc-d3 group mt-8 inline-flex items-center gap-2 text-sm font-medium text-primary no-underline"
                  >
                    Open Violations Hub
                    <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" aria-hidden />
                  </a>
                </div>

                <div className="grid gap-6">
                  <Readout
                    label="Total Violations"
                    value={totalViolations}
                    icon={AlertTriangle}
                    tone="danger"
                    trend={{ direction: openViolations > 0 ? "up" : "down", label: `${openViolations} open` }}
                    href="/violations"
                    className="sc-reveal sc-d2"
                  />

                  <div className="sc-reveal sc-d4 sc-hair pt-6">
                    <p className="sc-mono mb-5 text-[10px] uppercase tracking-[0.24em] text-muted-foreground">
                      Case split
                    </p>
                    <div className="space-y-5">
                      <div>
                        <div className="mb-2 flex items-baseline justify-between">
                          <span className="sc-mono text-[11px] uppercase tracking-[0.18em] text-foreground/80">Open</span>
                          <span className="sc-mono sc-num text-sm text-foreground">{openViolations}</span>
                        </div>
                        <ScrubBar ratio={totalViolations > 0 ? openViolations / totalViolations : 0} tone="warn" />
                      </div>
                      <div>
                        <div className="mb-2 flex items-baseline justify-between">
                          <span className="sc-mono text-[11px] uppercase tracking-[0.18em] text-foreground/80">Closed</span>
                          <span className="sc-mono sc-num text-sm text-foreground">{closedViolations}</span>
                        </div>
                        <ScrubBar ratio={totalViolations > 0 ? closedViolations / totalViolations : 0} lag={0.08} tone="good" />
                      </div>
                    </div>
                    <p className="sc-mono mt-6 text-[10px] uppercase tracking-[0.2em] text-muted-foreground/70">
                      {totalViolations === 0
                        ? "No cases on record — register the first in the Violations Hub"
                        : `${violations.length} cases tracked · ${openViolations} awaiting decision`}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </Scene>

          {/* ── 02 / RESPONSE ───────────────────────────────────────────── */}
          <Scene
            id="response"
            frame="02"
            phase="Response"
            attestation={{
              control: "CTL-REM-02",
              readings: [
                { k: "OPEN", v: openRemediations },
                { k: "CRITICAL", v: criticalFindings },
                { k: "CLOSED", v: closedRemediations },
                { k: "PROGRESS", v: `${remediationProgress}%` },
              ],
            }}
            className={FRAME}
          >
            <div className={SECTION}>
              <FrameSlate frame="02" phase="Response" note="REMEDIATION" />

              <div className="mt-10 lg:mt-14">
                <div className="grid gap-12 lg:grid-cols-[1fr_1.35fr] lg:gap-20">
                  <div>
                    <h2 className="sc-reveal sc-d1 font-serif text-3xl font-bold leading-tight tracking-tight sm:text-4xl lg:text-[2.9rem]">
                      Findings do not
                      <span className="block text-muted-foreground">close themselves.</span>
                    </h2>
                    <Measure className="sc-reveal sc-d2 mt-6">
                      <p className="text-base leading-relaxed text-muted-foreground">{hubs[1].description}</p>
                    </Measure>
                    <a
                      href="/remediation"
                      className="sc-reveal sc-d3 group mt-8 inline-flex items-center gap-2 text-sm font-medium text-primary no-underline"
                    >
                      Open Remediation Hub
                      <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" aria-hidden />
                    </a>
                  </div>

                  <div className="grid gap-5 sm:grid-cols-3">
                    <Readout
                      label="Open Remediations"
                      value={openRemediations}
                      icon={Wrench}
                      tone="warn"
                      scale="sm"
                      trend={{ direction: openRemediations > 0 ? "up" : "down", label: `${closedRemediations} resolved` }}
                      href="/remediation"
                      className="sc-reveal sc-d2"
                    />
                    <Readout
                      label="Critical Findings"
                      value={criticalFindings}
                      icon={Activity}
                      tone="danger"
                      scale="sm"
                      trend={{
                        direction: criticalFindings > 0 ? "up" : "down",
                        label: criticalFindings > 0 ? `${criticalFindings} need action` : "All clear",
                      }}
                      href="/remediation"
                      className="sc-reveal sc-d3"
                    />
                    <Readout
                      label="Assessments Completed"
                      value={closedRemediations}
                      icon={CheckCircle}
                      tone="good"
                      scale="sm"
                      trend={{ direction: "up", label: `${closedRemediations} closed` }}
                      href="/remediation"
                      className="sc-reveal sc-d4"
                    />
                  </div>
                </div>

                <div className="sc-reveal sc-d5 sc-hair mt-14 pt-8">
                  <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
                    <span className="sc-mono text-[10px] uppercase tracking-[0.24em] text-muted-foreground">
                      Remediation progress
                    </span>
                    <span className="sc-mono sc-num text-sm text-foreground">
                      <CountUp value={remediationProgress} suffix="%" />
                      <span className="ml-3 text-muted-foreground">
                        {closedRemediations} of {totalRemediations} closed
                      </span>
                    </span>
                  </div>
                  <ScrubBar ratio={totalRemediations > 0 ? closedRemediations / totalRemediations : 0} tone="good" />
                </div>
              </div>
            </div>
          </Scene>

          {/* ── 03 / ASSURANCE ──────────────────────────────────────────── */}
          <Scene
            id="assurance"
            frame="03"
            phase="Assurance"
            attestation={{
              control: "CTL-CMP-03",
              readings: [
                { k: "PASSED", v: compliance.passed },
                { k: "ASSETS", v: compliance.total },
                { k: "RATE", v: `${complianceScore}%` },
              ],
            }}
            className={FRAME}
          >
            <div className={SECTION}>
              <FrameSlate frame="03" phase="Assurance" note="CONTROL COVERAGE" />

              <div className="mt-10 grid gap-12 lg:mt-14 lg:grid-cols-[1fr_1.25fr] lg:gap-20">
                <div>
                  <h2 className="sc-reveal sc-d1 font-serif text-3xl font-bold leading-tight tracking-tight sm:text-4xl lg:text-[2.9rem]">
                    Coverage measured
                    <span className="block text-muted-foreground">per asset, not per policy.</span>
                  </h2>
                  <Measure className="sc-reveal sc-d2 mt-6">
                    <p className="text-base leading-relaxed text-muted-foreground">{hubs[3].description}</p>
                  </Measure>

                  <Readout
                    label="Compliance Score"
                    value={complianceScore}
                    suffix="%"
                    icon={Shield}
                    tone="good"
                    trend={{
                      direction: complianceScore >= 80 ? "up" : "down",
                      label: complianceScore >= 80 ? "On track" : "Needs attention",
                    }}
                    href="/compliance"
                    className="sc-reveal sc-d3 mt-9"
                  />
                </div>

                <div className="sc-reveal sc-d2">
                  <div className="mb-5 flex items-baseline justify-between">
                    <span className="sc-mono text-[10px] uppercase tracking-[0.24em] text-muted-foreground">
                      Asset pass rate by system
                    </span>
                    <span className="sc-mono text-[10px] tracking-[0.16em] text-muted-foreground/70">
                      {compliance.passed}/{compliance.total}
                    </span>
                  </div>

                  <ul className="divide-y divide-[hsl(var(--glow)/0.1)]">
                    {compliance.perSystem.map((system, i) => (
                      <li key={system.id} className="py-4">
                        <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                          <span className="text-sm font-medium text-foreground">{system.name}</span>
                          <span className="sc-mono flex items-baseline gap-3 text-[11px] text-muted-foreground">
                            <span className="uppercase tracking-[0.16em] text-muted-foreground/60">
                              {system.environment}
                            </span>
                            <span className="sc-num">
                              {system.passed}/{system.total}
                            </span>
                            <span
                              className="sc-num w-9 text-right"
                              style={{
                                color:
                                  system.rate >= 90
                                    ? "hsl(158 62% 50%)"
                                    : system.rate >= 70
                                      ? "hsl(38 92% 58%)"
                                      : "hsl(var(--destructive))",
                              }}
                            >
                              {system.rate}%
                            </span>
                          </span>
                        </div>
                        <ScrubBar
                          ratio={system.rate / 100}
                          lag={Math.min(0.4, i * 0.05)}
                          tone={system.rate >= 90 ? "good" : system.rate >= 70 ? "warn" : "danger"}
                        />
                      </li>
                    ))}
                  </ul>

                  <a
                    href="/compliance"
                    className="group mt-7 inline-flex items-center gap-2 text-sm font-medium text-primary no-underline"
                  >
                    Open Compliance Hub
                    <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" aria-hidden />
                  </a>
                </div>
              </div>
            </div>
          </Scene>

          {/* ── 04 / CADENCE ────────────────────────────────────────────── */}
          <Scene
            id="cadence"
            frame="04"
            phase="Cadence"
            attestation={{
              control: "CTL-EVT-04",
              readings: [
                { k: "UPCOMING", v: upcomingEvents },
                { k: "TRACKED", v: mockEvents.length },
              ],
            }}
            className={FRAME}
          >
            <div className={SECTION}>
              <FrameSlate frame="04" phase="Cadence" note="EVENT HORIZON" />

              <div className="mt-10 grid items-start gap-12 lg:mt-14 lg:grid-cols-[1fr_auto] lg:gap-20">
                <div>
                  <h2 className="sc-reveal sc-d1 font-serif text-3xl font-bold leading-tight tracking-tight sm:text-4xl lg:text-[2.9rem]">
                    Assurance runs
                    <span className="block text-muted-foreground">on a calendar.</span>
                  </h2>
                  <Measure className="sc-reveal sc-d2 mt-6">
                    <p className="text-base leading-relaxed text-muted-foreground">{hubs[2].description}</p>
                  </Measure>

                  <Readout
                    label="Upcoming Events"
                    value={upcomingEvents}
                    icon={CalendarDays}
                    tone="primary"
                    trend={{
                      direction: upcomingEvents > 0 ? "up" : "down",
                      label: upcomingEvents > 0 ? `${upcomingEvents} scheduled` : "None scheduled",
                    }}
                    href="/events"
                    className="sc-reveal sc-d3 mt-9 max-w-sm"
                  />

                  <a
                    href="/events"
                    className="sc-reveal sc-d4 group mt-8 inline-flex items-center gap-2 text-sm font-medium text-primary no-underline"
                  >
                    Open Event Horizon Hub
                    <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" aria-hidden />
                  </a>
                </div>

                {/* Activity Calendar — behaviour preserved: event markers + jump to Events Hub */}
                <div className="sc-reveal sc-d3">
                  <h3 className="sc-mono mb-4 text-[10px] uppercase tracking-[0.24em] text-muted-foreground">
                    Activity Calendar
                  </h3>
                  <div className="sc-panel inline-block p-6 md:p-8">
                    <Calendar
                      mode="single"
                      selected={date}
                      onSelect={handleDateSelect}
                      modifiers={{ hasEvent: eventDateModifiers.hasEvent }}
                      modifiersClassNames={{ hasEvent: "has-event" }}
                      className="pointer-events-auto"
                    />
                    <p className="text-xs text-muted-foreground mt-4 flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-primary inline-block" />
                      Dates with scheduled events — click to view in Events Hub
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </Scene>

          {/* ── 05 / MANDATE ────────────────────────────────────────────── */}
          <Scene
            id="mandate"
            frame="05"
            phase="Mandate"
            attestation={{
              control: "CTL-GOV-05",
              readings: [
                { k: "MODE", v: "CONTINUOUS" },
                { k: "EVIDENCE", v: "ATTRIBUTABLE" },
              ],
            }}
            className={`${FRAME} justify-center`}
          >
            <div className={`${SECTION} text-center`}>
              <p className="sc-reveal sc-mono text-[11px] uppercase tracking-[0.34em] text-accent">
                The mandate
              </p>
              <p className="mx-auto mt-8 max-w-4xl font-serif text-[2.1rem] font-bold leading-[1.12] tracking-tight sm:text-5xl lg:text-[3.6rem]">
                <ScrubLine text="You cannot govern" />
                <span className="block text-primary text-glow">
                  <ScrubLine text="what you cannot see." />
                </span>
              </p>
              <p className="mx-auto mt-10 max-w-2xl text-lg leading-relaxed text-muted-foreground">
                <ScrubLine text="So we measure — every asset, every finding, every deadline — and we keep the receipts." />
              </p>
              <p className="sc-mono mt-12 text-[10px] uppercase tracking-[0.28em] text-muted-foreground/70">
                Continuous · Attributable · On the record
              </p>
            </div>
          </Scene>

          {/* ── 06 / SEAL ───────────────────────────────────────────────── */}
          <Scene
            id="seal"
            frame="06"
            phase="Seal"
            attestation={{
              control: "CTL-SEAL-06",
              readings: [
                { k: "HUBS", v: hubs.length },
                { k: "FRAMES", v: 7 },
              ],
            }}
            className="py-24 lg:py-28 xl:pb-56"
          >
            <div className={SECTION}>
              <FrameSlate frame="06" phase="Seal" note="COMMAND HUBS" />

              <h2 className="sc-reveal sc-d1 mt-8 font-serif text-3xl font-bold tracking-tight sm:text-4xl">
                Command Hubs
              </h2>
              <p className="sc-reveal sc-d2 mt-3 max-w-2xl text-base text-muted-foreground">
                Four surfaces, one record. Pick up the timeline wherever the work is.
              </p>

              {/* Gapless instrument panel — the 1px gutters are the dividers. */}
              <div className="mt-10 grid grid-cols-1 gap-px bg-[hsl(var(--glow)/0.13)] md:grid-cols-2 lg:grid-cols-4">
                {hubs.map((hub, index) => {
                  const Icon = hub.icon;
                  return (
                    <a
                      key={hub.title}
                      href={hub.href}
                      className={`sc-hub sc-reveal ${DELAYS[index % DELAYS.length]} group`}
                      style={{ "--tone-c": hub.tone } as CSSProperties}
                    >
                      <div className="flex items-center justify-between">
                        <Icon className={`h-6 w-6 ${hub.iconColor}`} strokeWidth={1.6} aria-hidden />
                        <ArrowUpRight className="h-4 w-4 text-muted-foreground transition-all duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-foreground" aria-hidden />
                      </div>
                      <h3 className="font-serif text-lg font-bold leading-snug">{hub.title}</h3>
                      <p className="text-sm leading-relaxed text-muted-foreground">{hub.description}</p>
                      <span className="sc-mono mt-1 text-[10px] uppercase tracking-[0.22em] text-muted-foreground/55">
                        {String(index + 1).padStart(2, "0")} — {hub.href.replace("/", "")}
                      </span>
                    </a>
                  );
                })}
              </div>
            </div>
          </Scene>
        </main>

        <AttestationLedger />
      </ScrollStage>

      {/* Footer */}
      <footer className="border-t border-border mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 xl:pb-40">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
            <div>
              <h3 className="font-semibold mb-4">Hubs</h3>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li><a href="/violations" className="hover:text-accent transition-colors">Violations</a></li>
                <li><a href="/remediation" className="hover:text-accent transition-colors">Remediation</a></li>
                <li><a href="/events" className="hover:text-accent transition-colors">Events</a></li>
              </ul>
            </div>
            <div>
              <h3 className="font-semibold mb-4">Settings</h3>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li><a href="#" className="hover:text-accent transition-colors">Profile</a></li>
                <li><a href="#" className="hover:text-accent transition-colors">Notifications</a></li>
              </ul>
            </div>
          </div>
          <div className="pt-8 border-t border-border text-center text-sm text-muted-foreground">
            <p>© 2026 CyberGRC. All rights reserved.</p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Index;
