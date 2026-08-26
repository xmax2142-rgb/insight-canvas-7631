/**
 * useCommandMetrics — the single rollup behind the landing page command deck.
 *
 * Every number the deck shows is derived here, once, from the live app store:
 * violations, remediation findings, compliance coverage, the event calendar and
 * the task list. Nothing in this hook mutates state — it only reads and folds.
 *
 * Frames 01-05 of the scroll timeline read from the same object, so the deck
 * and the narrative below it can never drift apart.
 */
import { useMemo } from "react";
import { differenceInCalendarDays, isAfter, parseISO, startOfToday } from "date-fns";
import { useAppStore } from "@/stores/appStore";
import { rollupAssets } from "@/types/compliance";
import type { EventCategory } from "@/types/calendar";

export type Tone = "primary" | "accent" | "danger" | "warn" | "good";

export interface SystemRollup {
  id: string;
  name: string;
  environment: string;
  lastAssessmentDate: string;
  passed: number;
  total: number;
  /** Asset pass rate, 0-100. */
  rate: number;
}

/** One line of the attention queue — only emitted when its count is non-zero. */
export interface AttentionItem {
  id: string;
  count: number;
  label: string;
  detail: string;
  /** Short name of the hub that owns this thread, shown at the end of the row. */
  hub: string;
  tone: Tone;
  href: string;
}

export interface UpcomingEvent {
  id: string;
  title: string;
  category: EventCategory;
  startDate: Date;
  /** Whole days from today; 0 means today. */
  inDays: number;
}

/** Pass rate below this and a system is flagged in the attention queue. */
const AT_RISK_RATE = 70;

const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

export function useCommandMetrics() {
  const violationList = useAppStore((s) => s.violations);
  const remediationItems = useAppStore((s) => s.remediationItems);
  const complianceSystems = useAppStore((s) => s.complianceSystems);
  const events = useAppStore((s) => s.events);
  const tasks = useAppStore((s) => s.tasks);

  return useMemo(() => {
    const today = startOfToday();

    /* ── Violations ─────────────────────────────────────────────────────── */
    const vTotal = violationList.length;
    const vOpen = violationList.filter((v) => v.status === "open").length;
    const vClosed = vTotal - vOpen;
    const violations = {
      total: vTotal,
      open: vOpen,
      closed: vClosed,
      closureRate: pct(vClosed, vTotal),
    };

    /* ── Remediation ────────────────────────────────────────────────────── */
    const live = remediationItems.filter((i) => i.status !== "closed");
    const remediation = {
      total: remediationItems.length,
      /** Everything not yet closed — the denominator the deck cards compare against. */
      live: live.length,
      open: remediationItems.filter((i) => i.status === "open" || i.status === "in_progress").length,
      review: remediationItems.filter((i) => i.status === "pending_review").length,
      closed: remediationItems.filter((i) => i.status === "closed").length,
      critical: live.filter((i) => i.priority === "critical").length,
      overdue: live.filter((i) => {
        const due = parseISO(i.dueDate);
        return !Number.isNaN(due.getTime()) && due < today;
      }).length,
      progress: pct(remediationItems.filter((i) => i.status === "closed").length, remediationItems.length),
    };

    /* ── Compliance coverage ────────────────────────────────────────────── */
    const perSystem: SystemRollup[] = complianceSystems.map((s) => {
      const r = rollupAssets(s);
      return {
        id: s.id,
        name: s.name,
        environment: s.environment,
        lastAssessmentDate: s.lastAssessmentDate,
        passed: r.passed,
        total: r.total,
        rate: pct(r.passed, r.total),
      };
    });
    const assets = perSystem.reduce(
      (acc, s) => ({ passed: acc.passed + s.passed, total: acc.total + s.total }),
      { passed: 0, total: 0 },
    );
    const compliance = {
      perSystem,
      passed: assets.passed,
      total: assets.total,
      score: pct(assets.passed, assets.total),
      systems: perSystem.length,
      atRisk: perSystem.filter((s) => s.rate < AT_RISK_RATE).length,
      lastAssessed: perSystem.reduce(
        (latest, s) => (s.lastAssessmentDate > latest ? s.lastAssessmentDate : latest),
        "",
      ),
    };

    /* ── Cadence ────────────────────────────────────────────────────────── */
    const ahead = events
      .filter((e) => e.status !== "completed" && isAfter(e.startDate, today))
      .sort((a, b) => a.startDate.getTime() - b.startDate.getTime());
    const next7 = ahead.filter((e) => differenceInCalendarDays(e.startDate, today) <= 7).length;
    const locked = events.filter((e) => e.status === "confirmed" || e.status === "completed").length;
    const eventStats = {
      total: events.length,
      upcoming: ahead.length,
      next7,
      completed: events.filter((e) => e.status === "completed").length,
      locked,
      readiness: pct(locked, events.length),
      next: ahead.slice(0, 3).map<UpcomingEvent>((e) => ({
        id: e.id,
        title: e.title,
        category: e.category,
        startDate: e.startDate,
        inDays: differenceInCalendarDays(e.startDate, today),
      })),
    };

    /* ── Tasks ──────────────────────────────────────────────────────────── */
    const openTasks = tasks.filter((t) => !t.completed);
    const taskStats = {
      open: openTasks.length,
      high: openTasks.filter((t) => t.priority === "high").length,
    };

    /* ── Attention queue — severity order, zero counts dropped ──────────── */
    const attention: AttentionItem[] = [
      {
        id: "critical",
        count: remediation.critical,
        label: plural(remediation.critical, "critical finding open", "critical findings open"),
        detail: "Highest-severity assessment findings still unresolved",
        hub: "Remediation",
        tone: "danger" as Tone,
        href: "/remediation",
      },
      {
        id: "overdue",
        count: remediation.overdue,
        label: plural(remediation.overdue, "finding past its due date", "findings past their due date"),
        detail: "Remediation deadlines already missed",
        hub: "Remediation",
        tone: "danger" as Tone,
        href: "/remediation",
      },
      {
        id: "violations",
        count: violations.open,
        label: plural(violations.open, "violation awaiting decision", "violations awaiting decision"),
        detail: "Cases open with no final decision recorded",
        hub: "Violations",
        tone: "warn" as Tone,
        href: "/violations",
      },
      {
        id: "coverage",
        count: compliance.atRisk,
        label: plural(
          compliance.atRisk,
          `system below ${AT_RISK_RATE}% coverage`,
          `systems below ${AT_RISK_RATE}% coverage`,
        ),
        detail: "Asset pass rate under the assurance threshold",
        hub: "Compliance",
        tone: "warn" as Tone,
        href: "/compliance",
      },
      {
        id: "cadence",
        count: eventStats.next7,
        label: plural(eventStats.next7, "event inside the next 7 days", "events inside the next 7 days"),
        detail: "Audits, training and deadlines coming up",
        hub: "Events",
        tone: "primary" as Tone,
        href: "/events",
      },
    ].filter((item) => item.count > 0);

    /* ── Headline posture ───────────────────────────────────────────────── */
    const posture: { label: string; tone: Tone; note: string } =
      compliance.score < AT_RISK_RATE || remediation.overdue > 0
        ? { label: "Critical", tone: "danger", note: "Overdue work on the record" }
        : remediation.critical > 0 || violations.open > 0 || compliance.atRisk > 0
          ? { label: "Elevated", tone: "warn", note: "Open items need a decision" }
          : { label: "Stable", tone: "good", note: "No item breaching threshold" };

    return { violations, remediation, compliance, events: eventStats, tasks: taskStats, attention, posture };
  }, [violationList, remediationItems, complianceSystems, events, tasks]);
}

export type CommandMetrics = ReturnType<typeof useCommandMetrics>;
