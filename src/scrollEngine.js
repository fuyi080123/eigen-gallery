import { isCoarsePointer } from './viewportUtils.js';

/**
 * Frame-rate independent Exponential-Decay Damped Scroll Engine
 * Zero layout reads on wheel events; pure exponential chase:
 *   current += (target - current) * (1 - exp(-lambda * dt))
 * On coarse-pointer touch devices, defers to native 120Hz ProMotion momentum scrolling
 * and only engages damped chasing for explicit programmatic anchor jumps.
 */
export class DampedScrollEngine {
  constructor({ lambda = 7.6, wheelMultiplier = 1.1 } = {}) {
    this.lambda = lambda;
    this.wheelMultiplier = wheelMultiplier;
    this.current = window.scrollY || 0;
    this.target = this.current;
    this.velocity = 0;
    this.maxScroll = 0;
    this.listeners = new Set();
    this.lastTime = performance.now();
    this.lastAppliedY = this.current;
    this.isLocked = false;
    this.programmaticScroll = false;
    this.rafId = null;

    this.updateBounds();
    this.bindEvents();
    this.loop = this.loop.bind(this);
    this.rafId = requestAnimationFrame(this.loop);
  }

  updateBounds() {
    this.maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    this.target = this.clamp(this.target, 0, this.maxScroll);
    this.current = this.clamp(this.current, 0, this.maxScroll);
  }

  clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  setLocked(locked) {
    this.isLocked = locked;
  }

  onUpdate(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  scrollTo(yOrSelector) {
    this.updateBounds();
    let dest = 0;
    if (typeof yOrSelector === 'number') {
      dest = yOrSelector;
    } else if (typeof yOrSelector === 'string') {
      const el = document.querySelector(yOrSelector);
      if (el) {
        dest = el.getBoundingClientRect().top + (window.scrollY || this.current);
      }
    }
    this.target = this.clamp(dest, 0, this.maxScroll);
    this.programmaticScroll = true;
  }

  bindEvents() {
    window.addEventListener('resize', () => this.updateBounds(), { passive: true });
    window.addEventListener('orientationchange', () => setTimeout(() => this.updateBounds(), 160), { passive: true });
    window.addEventListener(
      'touchstart',
      () => {
        this.programmaticScroll = false;
      },
      { passive: true }
    );

    window.addEventListener(
      'wheel',
      (e) => {
        if (this.isLocked) {
          e.preventDefault();
          return;
        }
        const plateEditorial = e.target.closest?.('.plate-editorial');
        if (plateEditorial && plateEditorial.scrollHeight > plateEditorial.clientHeight + 2) {
          const atTop = plateEditorial.scrollTop <= 0 && e.deltaY < 0;
          const atBottom =
            plateEditorial.scrollTop + plateEditorial.clientHeight >= plateEditorial.scrollHeight - 1 &&
            e.deltaY > 0;
          if (!atTop && !atBottom) return;
        }

        e.preventDefault();

        let delta = e.deltaY;
        if (e.deltaMode === 1) delta *= 36;
        else if (e.deltaMode === 2) delta *= window.innerHeight * 0.85;
        if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) delta = e.deltaX;

        this.target = this.clamp(this.target + delta * this.wheelMultiplier, 0, this.maxScroll);
      },
      { passive: false }
    );

    // Sync when native scrollbar or touch momentum scrolls the viewport
    window.addEventListener(
      'scroll',
      () => {
        const nativeY = window.scrollY || 0;
        if ((isCoarsePointer() && !this.programmaticScroll) || Math.abs(nativeY - this.lastAppliedY) > 3) {
          this.current = nativeY;
          this.target = nativeY;
          this.lastAppliedY = nativeY;
        }
      },
      { passive: true }
    );

    window.addEventListener('keydown', (e) => {
      if (this.isLocked) return;
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      const step = window.innerHeight * 0.65;
      if (e.key === 'ArrowDown' || e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey)) {
        e.preventDefault();
        this.target = this.clamp(this.target + (e.key === 'ArrowDown' ? 140 : step), 0, this.maxScroll);
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp' || (e.key === ' ' && e.shiftKey)) {
        e.preventDefault();
        this.target = this.clamp(this.target - (e.key === 'ArrowUp' ? 140 : step), 0, this.maxScroll);
      } else if (e.key === 'Home') {
        e.preventDefault();
        this.target = 0;
      } else if (e.key === 'End') {
        e.preventDefault();
        this.target = this.maxScroll;
      }
    });
  }

  loop(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    const prev = this.current;
    const useNativeTouch = isCoarsePointer() && !this.programmaticScroll;

    if (useNativeTouch) {
      const nativeY = window.scrollY || 0;
      this.current = nativeY;
      this.target = nativeY;
      this.lastAppliedY = nativeY;
    } else {
      const diff = this.target - this.current;
      const alpha = 1 - Math.exp(-this.lambda * dt);
      if (Math.abs(diff) > 0.08) {
        this.current += diff * alpha;
        const rounded = Math.round(this.current * 2) / 2;
        if (Math.abs(rounded - this.lastAppliedY) >= 0.5) {
          this.lastAppliedY = rounded;
          window.scrollTo(0, rounded);
        }
      } else if (Math.abs(diff) > 0) {
        this.current = this.target;
        this.lastAppliedY = this.current;
        window.scrollTo(0, this.current);
        this.programmaticScroll = false;
      } else {
        this.programmaticScroll = false;
      }
    }

    const instantVel = (this.current - prev) / dt;
    this.velocity += (instantVel - this.velocity) * (1 - Math.exp(-14 * dt));

    const progress = this.maxScroll > 0 ? this.current / this.maxScroll : 0;
    const state = {
      scrollY: this.current,
      targetY: this.target,
      velocity: this.velocity,
      progress,
      maxScroll: this.maxScroll,
      dt,
    };

    for (const fn of this.listeners) {
      fn(state);
    }

    this.rafId = requestAnimationFrame(this.loop);
  }
}
