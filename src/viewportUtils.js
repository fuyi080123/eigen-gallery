/**
 * Shared Viewport, Touch, Apple Pencil & Mobile GPU Utility Layer
 * Guarantees desktop (>= 1024px, fine pointer) behavior remains 100% untouched
 * while giving iOS / iPadOS / Android surgical touch ergonomics and 120fps headroom.
 */

export function isCoarsePointer() {
  return Boolean(
    window.matchMedia?.('(pointer: coarse)').matches ||
    window.matchMedia?.('(hover: none)').matches
  );
}

export function isCompactViewport() {
  return window.innerWidth < 1024;
}

export function isPhoneViewport() {
  return window.innerWidth < 768;
}

/**
 * Three-tier Exhibition Gallery Layout Mode:
 * - 'pinned'   (>= 1024px): Desktop & iPad Landscape pinned horizontal corridor
 * - 'snap'     (768..1023px): iPad Portrait native horizontal scroll-snap carousel
 * - 'vertical' (< 768px): Phone vertical architectural monograph flow
 */
export function getGalleryLayoutMode() {
  const w = window.innerWidth;
  if (w >= 1024) return 'pinned';
  if (w >= 768) return 'snap';
  return 'vertical';
}

/**
 * Tiered WebGL DPR cap to prevent thermal throttling on 3x Retina phones
 * while keeping Desktop DPR identical to the original specification.
 */
export function getWebGLDpr(desktopCap = 1.5, mobileCap = 1.15) {
  const raw = window.devicePixelRatio || 1;
  const cap = isCompactViewport() || isCoarsePointer() ? mobileCap : desktopCap;
  return Math.min(raw, cap);
}

/**
 * Safari-safe Resize Observer helper:
 * - Desktop: fires on every resize (identical to native window resize).
 * - Touch devices: ignores minor height-only resizes caused by iOS/Android URL bar
 *   collapsing/expanding during scroll, firing immediately on width or orientation change.
 */
export function onStableResize(callback) {
  let lastW = window.innerWidth;
  let lastH = window.innerHeight;
  let orientTimer = null;

  const handleResize = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (isCoarsePointer() && Math.abs(w - lastW) < 2 && Math.abs(h - lastH) < 160) {
      return;
    }
    lastW = w;
    lastH = h;
    callback();
  };

  const handleOrientation = () => {
    if (orientTimer) clearTimeout(orientTimer);
    orientTimer = setTimeout(() => {
      lastW = window.innerWidth;
      lastH = window.innerHeight;
      callback();
    }, 140);
  };

  window.addEventListener('resize', handleResize, { passive: true });
  window.addEventListener('orientationchange', handleOrientation, { passive: true });

  return () => {
    window.removeEventListener('resize', handleResize);
    window.removeEventListener('orientationchange', handleOrientation);
    if (orientTimer) clearTimeout(orientTimer);
  };
}

/**
 * Invisible touch hit-target enlargement:
 * Visual handle dots stay crisp & delicate, while touch hit radius expands to >= 40px.
 */
export function getHitRadius(event, desktopRadius = 24) {
  if (!event) return desktopRadius;
  if (event.pointerType === 'touch') return Math.max(42, Math.round(desktopRadius * 1.75));
  if (event.pointerType === 'pen') return Math.max(22, desktopRadius);
  return desktopRadius;
}

/**
 * Apple Pencil / Stylus Palm-Rejection Guard:
 * Suppresses accidental palm touch events for 650ms after active pen input.
 */
export function createPenGuard(windowMs = 650) {
  let lastPenAt = -Infinity;
  return {
    record(event) {
      if (event?.pointerType === 'pen') {
        lastPenAt = performance.now();
      }
    },
    shouldIgnore(event) {
      if (!event) return false;
      if (event.pointerType === 'pen') {
        lastPenAt = performance.now();
        return false;
      }
      if (event.pointerType === 'touch') {
        return performance.now() - lastPenAt < windowMs;
      }
      return false;
    },
  };
}
