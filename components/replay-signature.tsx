"use client";

import * as React from "react";
import Signature from "@/components/icons/Signature";

const HIDDEN = 1.01; // 1 doesn't fully hide the signature, this does :)
const ERASE_MS = 1200; // time to erase the full main stroke
const DRAW_MS = 3000; // time to draw the full main stroke
const DOT_MS = 120; // delay for the dot on the i to appear
const EASING = "cubic-bezier(0.16, 1, 0.3, 1)";

export default function ReplaySignature() {
  const buttonRef = React.useRef<HTMLButtonElement>(null);
  const runRef = React.useRef(0);

  async function replay() {
    const button = buttonRef.current;
    if (!button) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    // Stroked paths only — the clipPath <path>s in <defs> have no stroke.
    const paths = Array.from(
      button.querySelectorAll<SVGPathElement>("path[stroke]"),
    );
    if (paths.length === 0) return;

    // Clicking mid-animation restarts from wherever each stroke currently is,
    // instead of snapping back to fully drawn.
    const run = ++runRef.current;
    for (const path of paths) {
      const current = parseFloat(getComputedStyle(path).strokeDashoffset) || 0;
      path.getAnimations().forEach((animation) => animation.cancel());
      path.style.strokeDasharray = `1 ${HIDDEN + 1}`;
      path.style.strokeDashoffset = String(current);
    }

    function animate(path: SVGPathElement, to: number, fullDuration: number) {
      const from = parseFloat(path.style.strokeDashoffset) || 0;
      // Scale by distance left so resuming from a partially drawn stroke
      // doesn't stretch the remainder over the full duration.
      const duration = (Math.abs(to - from) / HIDDEN) * fullDuration;
      path.style.strokeDashoffset = String(to);
      if (duration === 0) return Promise.resolve();
      return path
        .animate([{ strokeDashoffset: from }, { strokeDashoffset: to }], {
          duration,
          easing: EASING,
        })
        .finished.catch(() => {}); // cancelled by a newer click
    }

    const [main, ...rest] = paths;
    // Undo in reverse order (dot first, then the main stroke from its end
    // back to its start), then redraw in writing order.
    for (const path of [...rest].reverse()) {
      await animate(path, HIDDEN, DOT_MS);
      if (run !== runRef.current) return;
    }
    await animate(main, HIDDEN, ERASE_MS);
    if (run !== runRef.current) return;
    await animate(main, 0, DRAW_MS);
    if (run !== runRef.current) return;
    for (const path of rest) {
      await animate(path, 0, DOT_MS);
      if (run !== runRef.current) return;
    }
  }

  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={replay}
      aria-label="Replay signature"
      className="signature-draw relative w-24 cursor-pointer"
      style={
        {
          "--signature-draw-ms": `${DRAW_MS}ms`,
          "--signature-dot-ms": `${DOT_MS}ms`,
          "--signature-easing": EASING,
        } as React.CSSProperties
      }
    >
      <Signature className="w-full h-full hover:scale-95 text-foreground hover:text-accent-fun transition-all duration-300" />
    </button>
  );
}
