/**
 * TimelineRail — the scroll wheel rendered as an assessment timeline.
 *
 * The playhead is driven purely by the `--stage-p` custom property that
 * ScrollStage writes to <html>, so dragging through the page costs no renders.
 * Ticks are real navigation: click a phase to jump the playhead to it.
 */
import { useStage } from "./ScrollStage";

export function TimelineRail() {
  const { scenes, activeIndex, goTo } = useStage();
  if (scenes.length === 0) return null;

  return (
    <>
      {/* Global playhead hairline — visible at every breakpoint. */}
      <div className="sc-topline" aria-hidden>
        <i />
      </div>

      <nav className="sc-rail" aria-label="Assessment timeline">
        <span className="sc-rail-axis" aria-hidden />
        <span className="sc-rail-head" aria-hidden />
        <ol className="relative flex flex-col justify-between" style={{ height: "var(--rail-h)" }}>
          {scenes.map((scene, i) => {
            const state = i === activeIndex ? "on" : i < activeIndex ? "past" : "next";
            return (
              <li key={scene.id} className="flex">
                <button
                  type="button"
                  onClick={() => goTo(scene.id)}
                  data-state={state}
                  className="sc-rail-tick group"
                  aria-current={state === "on" ? "step" : undefined}
                >
                  <span className="sc-rail-dot" aria-hidden />
                  <span className="sc-mono sc-rail-frame">{scene.frame}</span>
                  <span className="sc-mono sc-rail-phase">{scene.phase}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>
    </>
  );
}
