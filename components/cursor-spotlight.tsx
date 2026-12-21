"use client";

import * as React from "react";

const GRID_SIZE = 24;
const SPOTLIGHT_RADIUS = 220;
const SPOTLIGHT_FALLOFF = 0.5;
const SPOTLIGHT_FADE_EASE = 0.1; // how quickly the spotlight fades in/out when toggled
// Spring that drags the spotlight towards the cursor. Lower stiffness = more
// lag, lower damping = more overshoot/wobble when the cursor stops.
const SPRING_STIFFNESS = 0.018;
const SPRING_DAMPING = 0.86;
// Droplet deformation: how much the spotlight stretches per px/frame of speed.
const STRETCH_PER_SPEED = 0.04;
const MAX_STRETCH = 2.2; // extra stretch on top of 1 (so 3.2x at most)
const HEAD_STRETCH = 0.25; // fraction of the stretch applied to the leading edge (the rest becomes the tail)
const RIPPLE_SPEED = 500; // px/s
const RIPPLE_MAX_RADIUS = SPOTLIGHT_RADIUS * 2 + 150; // a bit past the spotlight's diameter
const RIPPLE_LIFETIME = RIPPLE_MAX_RADIUS / RIPPLE_SPEED;
const RIPPLE_SIGMA = 40; // width of the traveling wavefront
const RIPPLE_SWELL = 0.5; // how much a dot grows at the peak of the wave
const RIPPLE_PUSH = 20; // px a dot is displaced outward at the peak of the wave
const RIPPLE_GLOW = 0.9; // how brightly the wavefront lights up the dots
const HOLD_TOGGLE_MS = 500;

type Ripple = { x: number; y: number; start: number };

export default function CursorSpotlight() {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);

  React.useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    // iOS/Android fire synthetic mousemove/mousedown/mouseup after a tap for
    // web compatibility, so checking the event type alone isn't enough to
    // keep this off touch devices — gate on the actual input capability.
    const isTouchPrimary = window.matchMedia(
      "(hover: none) and (pointer: coarse)",
    ).matches;
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const skipInteractive = reduceMotion || isTouchPrimary;

    const target = { x: -9999, y: -9999 };
    const current = { x: -9999, y: -9999 };
    const velocity = { x: 0, y: 0 };
    let lastFrameTime = performance.now();
    let hasMoved = false;
    let disabled = false;
    let holdTimeout: number | null = null;
    let ripples: Ripple[] = [];
    let hoveringPointer = false;
    let spotlightIntensity = 1;
    let frame: number | null = null;
    let width = 0;
    let height = 0;

    function resize() {
      const dpr = window.devicePixelRatio || 1;
      width = window.innerWidth;
      height = window.innerHeight;
      canvas!.width = width * dpr;
      canvas!.height = height * dpr;
      canvas!.style.width = `${width}px`;
      canvas!.style.height = `${height}px`;
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      // Changing canvas.width/height clears the bitmap, and when the
      // animation loop isn't running (skipInteractive) nothing would ever
      // repaint it otherwise, so force an immediate redraw here.
      draw();
    }

    function readColor(name: string) {
      return getComputedStyle(document.documentElement)
        .getPropertyValue(name)
        .trim();
    }

    function isClickable(element: EventTarget | null) {
      // `cursor` is inherited, so this also catches icons/spans inside a button.
      return (
        element instanceof Element &&
        getComputedStyle(element).cursor === "pointer"
      );
    }

    function handleMove(event: MouseEvent) {
      target.x = event.clientX;
      target.y = event.clientY;
      // Snap on the very first move so the spotlight doesn't crawl in from
      // its off-screen park position.
      if (!hasMoved) {
        hasMoved = true;
        current.x = event.clientX;
        current.y = event.clientY;
      }
      // Hide the spotlight over interactive elements so it doesn't fight
      // with the native pointer cursor.
      hoveringPointer = isClickable(
        document.elementFromPoint(event.clientX, event.clientY),
      );
    }

    function handleDown(event: MouseEvent) {
      // Left button only — otherwise a right-click spawns a ripple and,
      // since the context menu swallows the mouseup, its hold-timer fires
      // uninterrupted and toggles the effect off behind the menu.
      if (event.button !== 0) return;
      // Clicking a button/link (e.g. the theme switcher) is its own action, so
      // don't ripple or start the hold-to-toggle timer there. Check the event
      // target rather than `hoveringPointer`, which only updates on mousemove.
      if (isClickable(event.target)) return;
      if (!disabled) {
        ripples.push({
          x: event.clientX,
          y: event.clientY,
          start: performance.now(),
        });
      }
      holdTimeout = window.setTimeout(() => {
        disabled = !disabled;
        holdTimeout = null;
      }, HOLD_TOGGLE_MS);
    }

    function handleUp(event: MouseEvent) {
      if (event.button !== 0) return;
      // A quick tap should only spawn a ripple; only a hold past the
      // threshold toggles the spotlight, and releasing never changes it.
      if (holdTimeout !== null) {
        clearTimeout(holdTimeout);
        holdTimeout = null;
      }
    }

    function draw() {
      const now = performance.now();
      // Normalise to 60fps frames so the spring feels the same on 120Hz
      // displays; clamp so a backgrounded tab doesn't launch the spotlight.
      const dt = Math.min((now - lastFrameTime) / (1000 / 60), 3);
      lastFrameTime = now;

      velocity.x += (target.x - current.x) * SPRING_STIFFNESS * dt;
      velocity.y += (target.y - current.y) * SPRING_STIFFNESS * dt;
      const damping = Math.pow(SPRING_DAMPING, dt);
      velocity.x *= damping;
      velocity.y *= damping;
      current.x += velocity.x * dt;
      current.y += velocity.y * dt;

      // Droplet shape: stretch along the direction of travel (mostly as a
      // trailing tail) and squeeze sideways so the area stays roughly equal.
      const speed = Math.hypot(velocity.x, velocity.y);
      const stretch = 1 + Math.min(speed * STRETCH_PER_SPEED, MAX_STRETCH);
      const dirX = speed > 0.001 ? velocity.x / speed : 1;
      const dirY = speed > 0.001 ? velocity.y / speed : 0;
      const headStretch = 1 + (stretch - 1) * HEAD_STRETCH;
      const sideSqueeze = Math.sqrt(stretch);

      ripples = ripples.filter(
        (ripple) => (now - ripple.start) / 1000 < RIPPLE_LIFETIME,
      );

      const spotlightColor = readColor("--foreground");
      const targetIntensity = disabled || hoveringPointer ? 0 : 1;
      spotlightIntensity +=
        (targetIntensity - spotlightIntensity) * SPOTLIGHT_FADE_EASE;
      if (Math.abs(targetIntensity - spotlightIntensity) < 0.001)
        spotlightIntensity = targetIntensity;

      ctx!.clearRect(0, 0, width, height);

      const cols = Math.ceil(width / GRID_SIZE) + 1;
      const rows = Math.ceil(height / GRID_SIZE) + 1;

      // Without a cursor (touch / reduced motion) nothing would ever light
      // the dots up, so fall back to a static, always-visible grid there.
      if (skipInteractive) {
        ctx!.fillStyle = readColor("--dot-grid");
        for (let row = 0; row < rows; row++) {
          for (let col = 0; col < cols; col++) {
            ctx!.beginPath();
            ctx!.arc(col * GRID_SIZE, row * GRID_SIZE, 1, 0, Math.PI * 2);
            ctx!.fill();
          }
        }
        return;
      }

      ctx!.fillStyle = spotlightColor;
      const spotlightReach = SPOTLIGHT_RADIUS * SPOTLIGHT_FALLOFF;

      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          const x = col * GRID_SIZE;
          const y = row * GRID_SIZE;

          let radiusScale = 1;
          let offsetX = 0;
          let offsetY = 0;
          let glow = 0;

          for (const ripple of ripples) {
            const elapsed = (now - ripple.start) / 1000;
            const waveRadius = elapsed * RIPPLE_SPEED;
            const dx = x - ripple.x;
            const dy = y - ripple.y;
            const dist = Math.sqrt(dx * dx + dy * dy) || 0.0001;
            const wavefront = Math.exp(
              -((dist - waveRadius) ** 2) / (2 * RIPPLE_SIGMA ** 2),
            );
            const decay = 1 - elapsed / RIPPLE_LIFETIME;
            const strength = wavefront * decay;
            radiusScale += strength * RIPPLE_SWELL;
            offsetX += (dx / dist) * strength * RIPPLE_PUSH;
            offsetY += (dy / dist) * strength * RIPPLE_PUSH;
            glow += strength * RIPPLE_GLOW;
          }

          let spot = 0;
          if (spotlightIntensity > 0.001) {
            const sdx = x - current.x;
            const sdy = y - current.y;
            // Project into the droplet's local frame (along / across travel).
            const along = sdx * dirX + sdy * dirY;
            const across = -sdx * dirY + sdy * dirX;
            const localAlong = along / (along >= 0 ? headStretch : stretch);
            const localAcross = across * sideSqueeze;
            const sdist = Math.sqrt(
              localAlong * localAlong + localAcross * localAcross,
            );
            if (sdist < spotlightReach) {
              spot = (1 - sdist / spotlightReach) * spotlightIntensity;
            }
          }

          const alpha = Math.min(1, spot + glow);
          if (alpha < 0.01) continue;

          ctx!.globalAlpha = alpha;
          ctx!.beginPath();
          ctx!.arc(x + offsetX, y + offsetY, radiusScale * 1.5, 0, Math.PI * 2);
          ctx!.fill();
        }
      }
      ctx!.globalAlpha = 1;
    }

    function drawFrame() {
      draw();
      frame = requestAnimationFrame(drawFrame);
    }

    resize();
    window.addEventListener("resize", resize);

    // When the loop isn't running (skipInteractive), nothing else would
    // notice next-themes flipping the "dark" class and repaint with the
    // new --dot-grid/--foreground colors, so watch for it explicitly.
    const themeObserver = new MutationObserver(() => draw());
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    if (skipInteractive) {
      return () => {
        window.removeEventListener("resize", resize);
        themeObserver.disconnect();
      };
    }

    window.addEventListener("mousemove", handleMove, { passive: true });
    window.addEventListener("mousedown", handleDown, { passive: true });
    window.addEventListener("mouseup", handleUp, { passive: true });
    lastFrameTime = performance.now();
    frame = requestAnimationFrame(drawFrame);

    return () => {
      window.removeEventListener("resize", resize);
      window.removeEventListener("mousemove", handleMove);
      window.removeEventListener("mousedown", handleDown);
      window.removeEventListener("mouseup", handleUp);
      if (frame !== null) cancelAnimationFrame(frame);
      if (holdTimeout !== null) clearTimeout(holdTimeout);
      themeObserver.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10"
    />
  );
}
