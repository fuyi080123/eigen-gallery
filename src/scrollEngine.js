/**
 * Frame-rate independent Exponential-Decay Damped Scroll Engine
 * Formula: current += (target - current) * (1 - exp(-lambda * dt))
 * Produces a heavy, silky, chase-like inertia across 60Hz / 120Hz / 144Hz displays.
 */
export class DampedScrollEngine {
  constructor({ lambda = 7.2, wheelMultiplier = 1.08 } = {}) {
    this.lambda = lambda;
    this.wheelMultiplier = wheelMultiplier;
    this.current = window.scrollY || 0;
    this.target = this.current;
    this.velocity = 0;
    this.maxScroll = 0;
    this.listeners = new Set();
    this.lastTime = performance.now();
    this.isProgrammatic = false;
    this.isLocked = false;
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
        dest = el.getBoundingClientRect().top + this.current;
      }
    }
    this.target = this.clamp(dest, 0, this.maxScroll);
  }

  bindEvents() {
    window.addEventListener('resize', () => this.updateBounds(), { passive: true });

    // Intercept wheel for exponential-decay damped chasing
    window.addEventListener(
      'wheel',
      (e) => {
        if (this.isLocked) {
          e.preventDefault();
          return;
        }
        // Allow native scroll inside scrollable sub-panels if needed
        const plateEditorial = e.target.closest?.('.plate-editorial');
        if (plateEditorial && plateEditorial.scrollHeight > plateEditorial.clientHeight + 2) {
          const atTop = plateEditorial.scrollTop <= 0 && e.deltaY < 0;
          const atBottom =
            plateEditorial.scrollTop + plateEditorial.clientHeight >= plateEditorial.scrollHeight - 1 &&
            e.deltaY > 0;
          if (!atTop && !atBottom) return;
        }

        e.preventDefault();
        this.updateBounds();

        // Normalize deltaMode (pixels vs lines vs pages)
        let delta = e.deltaY;
        if (e.deltaMode === 1) delta *= 36;
        else if (e.deltaMode === 2) delta *= window.innerHeight * 0.85;

        // Also respect horizontal trackpad swipe inside horizontal corridor
        if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
          delta = e.deltaX;
        }

        this.target = this.clamp(this.target + delta * this.wheelMultiplier, 0, this.maxScroll);
      },
      { passive: false }
    );

    // Sync if user drags native scrollbar or uses touch scrolling
    window.addEventListener(
      'scroll',
      () => {
        if (this.isProgrammatic) return;
        const nativeY = window.scrollY || 0;
        if (Math.abs(nativeY - this.current) > 2) {
          this.current = nativeY;
          this.target = nativeY;
        }
      },
      { passive: true }
    );

    // Keyboard navigation with same damped feel
    window.addEventListener('keydown', (e) => {
      if (this.isLocked) return;
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      const step = window.innerHeight * 0.65;
      if (e.key === 'ArrowDown' || e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey)) {
        e.preventDefault();
        this.updateBounds();
        this.target = this.clamp(this.target + (e.key === 'ArrowDown' ? 140 : step), 0, this.maxScroll);
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp' || (e.key === ' ' && e.shiftKey)) {
        e.preventDefault();
        this.updateBounds();
        this.target = this.clamp(this.target - (e.key === 'ArrowUp' ? 140 : step), 0, this.maxScroll);
      } else if (e.key === 'Home') {
        e.preventDefault();
        this.target = 0;
      } else if (e.key === 'End') {
        e.preventDefault();
        this.updateBounds();
        this.target = this.maxScroll;
      }
    });
  }

  loop(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    const prev = this.current;
    const diff = this.target - this.current;

    // Exact frame-rate independent exponential decay
    const alpha = 1 - Math.exp(-this.lambda * dt);
    if (Math.abs(diff) > 0.04) {
      this.current += diff * alpha;
      this.isProgrammatic = true;
      window.scrollTo(0, this.current);
      // Clear programmatic flag on next microtask so native scrollbar drag stays detected
      queueMicrotask(() => {
        this.isProgrammatic = false;
      });
    } else if (Math.abs(diff) > 0) {
      this.current = this.target;
    }

    const instantVel = (this.current - prev) / dt;
    this.velocity += (instantVel - this.velocity) * (1 - Math.exp(-12 * dt));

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
