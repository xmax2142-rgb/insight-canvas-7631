/**
 * AttestationLedger — the signature interaction.
 *
 * As the visitor scrolls, each frame of the timeline is *observed*: the ledger
 * appends one signed line recording the control it evidences, the live KPI
 * values read at that moment, and a checksum derived from those actual values.
 * It is append-only by design — scrolling back up dims earlier lines but never
 * rewrites them, the way an evidence log behaves under audit. Once every frame
 * has been observed the ledger seals with a root checksum folded from the line
 * hashes.
 *
 * It observes; it never computes or alters a KPI.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown, Fingerprint } from "lucide-react";
import { useStage } from "./ScrollStage";

const COLLAPSE_KEY = "grc-ledger-collapsed";

/** FNV-1a — small, deterministic, and derived from the real readings. */
function checksum(input: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0").slice(0, 6);
}

const stamp = (d: Date) =>
  [d.getHours(), d.getMinutes(), d.getSeconds()].map((n) => String(n).padStart(2, "0")).join(":");

interface LedgerLine {
  sceneId: string;
  time: string;
  control: string;
  body: string;
  hash: string;
}

export function AttestationLedger() {
  const { scenes, activeIndex, goTo } = useStage();
  const [lines, setLines] = useState<LedgerLine[]>([]);
  const [collapsed, setCollapsed] = useState(false);
  const highWaterRef = useRef(-1);

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem(COLLAPSE_KEY) === "1");
    } catch {
      /* storage unavailable — default to expanded */
    }
  }, []);

  const toggle = useCallback(() => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(COLLAPSE_KEY, next ? "1" : "0");
      } catch {
        /* non-fatal */
      }
      return next;
    });
  }, []);

  // Append every newly reached frame. Never rewrite, never remove.
  useEffect(() => {
    // Clamp to what is actually registered — the active index is measured
    // against live DOM and can briefly run ahead of the scene list.
    const reached = Math.min(activeIndex, scenes.length - 1);
    if (scenes.length === 0 || reached <= highWaterRef.current) return;
    const from = highWaterRef.current + 1;
    highWaterRef.current = reached;

    const appended: LedgerLine[] = [];
    for (let i = from; i <= reached; i++) {
      const scene = scenes[i];
      const att = scene.attestation;
      if (!att) continue;
      const body = att.readings.map((r) => `${r.k}=${r.v}`).join("  ");
      appended.push({
        sceneId: scene.id,
        time: stamp(new Date()),
        control: att.control,
        body,
        hash: checksum(`${scene.frame}|${att.control}|${body}`),
      });
    }
    if (appended.length) setLines((prev) => [...prev, ...appended]);
  }, [activeIndex, scenes]);

  const attestable = scenes.filter((s) => s.attestation).length;
  const sealed = attestable > 0 && lines.length >= attestable;
  const root = sealed ? checksum(lines.map((l) => l.hash).join(":")) : null;

  if (scenes.length === 0) return null;

  return (
    <aside
      className="sc-ledger"
      data-collapsed={collapsed ? "" : undefined}
      data-sealed={sealed ? "" : undefined}
      role="log"
      aria-live="off"
      aria-label="Attestation ledger"
    >
      <button type="button" onClick={toggle} className="sc-ledger-bar" aria-expanded={!collapsed}>
        <Fingerprint className="h-3.5 w-3.5 text-primary" strokeWidth={1.75} aria-hidden />
        <span className="sc-mono text-[10px] uppercase tracking-[0.24em]">Attestation ledger</span>
        <span className="sc-mono ml-auto text-[10px] tracking-[0.14em] text-muted-foreground">
          {lines.length}/{attestable} {sealed && root ? `· ⌗${root}` : "· append-only"}
        </span>
        <ChevronDown className="sc-ledger-chevron h-3.5 w-3.5 text-muted-foreground" strokeWidth={1.75} aria-hidden />
      </button>

      <div className="sc-ledger-body">
        <ol>
          {lines.map((line, i) => (
            <li key={`${line.sceneId}-${i}`}>
              <button type="button" onClick={() => goTo(line.sceneId)} className="sc-ledger-line">
                <span className="sc-ledger-time">{line.time}</span>
                <span className="sc-ledger-ctl">{line.control}</span>
                <span className="sc-ledger-body-text">{line.body}</span>
                <span className="sc-ledger-hash">⌗{line.hash}</span>
              </button>
            </li>
          ))}
          {lines.length === 0 && (
            <li className="sc-ledger-empty sc-mono">awaiting first observation…</li>
          )}
        </ol>
        {sealed && root && (
          <p className="sc-ledger-seal sc-mono">
            LEDGER SEALED · {attestable} controls observed · root ⌗{root}
          </p>
        )}
      </div>
    </aside>
  );
}
