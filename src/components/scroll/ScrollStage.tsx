/**
 * ScrollStage — the scroll-as-timeline engine.
 *
 * The page is modelled as an assessment timeline: each <Scene> is one frame of
 * that timeline, and scroll position is the playhead. Two channels of state:
 *
 *  1. High-frequency (every scroll frame) — written straight to the DOM as CSS
 *     custom properties (`--sp` per scene, `--stage-p` on <html>). No React
 *     re-render, so scrubbed visuals stay cheap even with live KPI widgets and
 *     the calendar mounted.
 *  2. Low-frequency (a handful of times per page) — the active frame index and
 *     the scene registry, kept in React state for the rail and the ledger.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

export interface Reading {
  /** Short control key, shown uppercase in the ledger. */
  k: string;
  v: string | number;
}

export interface Attestation {
  /** Control identifier this frame evidences, e.g. "CTL-VIO-01". */
  control: string;
  readings: Reading[];
}

export interface SceneDef {
  id: string;
  /** Two-digit frame number on the timeline rail. */
  frame: string;
  /** Phase name, e.g. "EXPOSURE". */
  phase: string;
  attestation?: Attestation;
}

interface StageContextValue {
  scenes: SceneDef[];
  activeIndex: number;
  register: (def: SceneDef, el: HTMLElement) => () => void;
  goTo: (id: string) => void;
}

const StageContext = createContext<StageContextValue | null>(null);

export function useStage(): StageContextValue {
  const ctx = useContext(StageContext);
  if (!ctx) throw new Error("useStage must be used within <ScrollStage>");
  return ctx;
}

const clamp01 = (n: number) => (n < 0 ? 0 : n > 1 ? 1 : n);

export function ScrollStage({ children }: { children: ReactNode }) {
  const entriesRef = useRef<{ def: SceneDef; el: HTMLElement }[]>([]);
  const [scenes, setScenes] = useState<SceneDef[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);

  const sync = useCallback(() => {
    entriesRef.current.sort((a, b) =>
      a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
    );
    setScenes(entriesRef.current.map((e) => e.def));
  }, []);

  const register = useCallback(
    (def: SceneDef, el: HTMLElement) => {
      entriesRef.current.push({ def, el });
      sync();
      return () => {
        entriesRef.current = entriesRef.current.filter((e) => e.el !== el);
        sync();
      };
    },
    [sync],
  );

  const goTo = useCallback((id: string) => {
    const target = entriesRef.current.find((e) => e.def.id === id);
    target?.el.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;

    const measure = () => {
      raf = 0;
      const vh = window.innerHeight || 1;
      const list = entriesRef.current;
      let nextActive = 0;
      let bestDistance = Infinity;

      for (let i = 0; i < list.length; i++) {
        const { el } = list[i];
        const rect = el.getBoundingClientRect();

        // Playhead position inside this frame: 0 as it enters from below,
        // 1 once it has travelled ~85% of a viewport upward.
        const raw = clamp01((vh - rect.top) / (vh * 0.85));
        const sp = reduced ? (rect.top < vh * 0.9 ? 1 : 0) : raw;
        el.style.setProperty("--sp", sp.toFixed(4));

        // One-way: once a frame has been reached its reveal never re-runs.
        if (sp > 0.02 && !el.hasAttribute("data-seen")) el.setAttribute("data-seen", "");

        const distance = Math.abs(rect.top + rect.height / 2 - vh / 2);
        if (distance < bestDistance) {
          bestDistance = distance;
          nextActive = i;
        }
      }

      const scrollable = root.scrollHeight - vh;
      root.style.setProperty(
        "--stage-p",
        clamp01(scrollable > 0 ? window.scrollY / scrollable : 0).toFixed(4),
      );

      setActiveIndex((prev) => (prev === nextActive ? prev : nextActive));
    };

    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };

    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      root.style.removeProperty("--stage-p");
    };
  }, [scenes.length]);

  const value = useMemo<StageContextValue>(
    () => ({ scenes, activeIndex, register, goTo }),
    [scenes, activeIndex, register, goTo],
  );

  return <StageContext.Provider value={value}>{children}</StageContext.Provider>;
}

interface SceneProps {
  id: string;
  frame: string;
  phase: string;
  /** Evidence this frame contributes to the attestation ledger. */
  attestation?: Attestation;
  className?: string;
  children: ReactNode;
}

export function Scene({ id, frame, phase, attestation, className = "", children }: SceneProps) {
  const ref = useRef<HTMLElement>(null);
  const { register } = useStage();
  const defRef = useRef<SceneDef>({ id, frame, phase, attestation });
  // Keep the readings live — the ledger reads them at observation time.
  defRef.current.attestation = attestation;

  useLayoutEffect(() => {
    if (!ref.current) return;
    return register(defRef.current, ref.current);
  }, [register]);

  return (
    <section ref={ref} id={id} data-scene aria-label={`Frame ${frame} — ${phase}`} className={`sc-scene ${className}`}>
      {children}
    </section>
  );
}

/**
 * Fires once, the first time the element clears the fold. Used for count-ups
 * and any animation that should play exactly one time per page load.
 */
export function useEnteredOnce<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || entered) return;
    if (typeof IntersectionObserver === "undefined") {
      setEntered(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setEntered(true);
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -18% 0px", threshold: 0.01 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [entered]);

  return { ref, entered };
}
