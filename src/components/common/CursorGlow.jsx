import { useEffect, useRef } from 'react';

/**
 * Subtle cursor-following electric-blue/teal glow and PCB dot-grid spotlight.
 * Automatically disabled on touch devices and when prefers-reduced-motion is enabled.
 */
export default function CursorGlow() {
  const layerRef = useRef(null);

  useEffect(() => {
    const finePointer = window.matchMedia('(pointer: fine)').matches;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!finePointer || reducedMotion) return;

    const el = layerRef.current;
    if (!el) return;

    let targetX = window.innerWidth * 0.5;
    let targetY = window.innerHeight * 0.35;
    let currentX = targetX;
    let currentY = targetY;
    let rafId = 0;
    let active = false;

    const render = () => {
      currentX += (targetX - currentX) * 0.14;
      currentY += (targetY - currentY) * 0.14;
      el.style.setProperty('--cx', `${currentX.toFixed(1)}px`);
      el.style.setProperty('--cy', `${currentY.toFixed(1)}px`);

      if (Math.abs(targetX - currentX) > 0.3 || Math.abs(targetY - currentY) > 0.3) {
        rafId = requestAnimationFrame(render);
      } else {
        rafId = 0;
      }
    };

    const onMove = (e) => {
      targetX = e.clientX;
      targetY = e.clientY;
      if (!active) {
        active = true;
        el.style.opacity = '1';
      }
      if (!rafId) {
        rafId = requestAnimationFrame(render);
      }
    };

    const onLeave = () => {
      active = false;
      el.style.opacity = '0';
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('mouseleave', onLeave);

    return () => {
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('mouseleave', onLeave);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      ref={layerRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-30 opacity-0 transition-opacity duration-300"
      style={{
        '--cx': '50vw',
        '--cy': '35vh',
      }}
    >
      {/* Soft electric-blue & teal ambient cursor glow */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(520px circle at var(--cx) var(--cy), rgba(29, 99, 237, 0.09), rgba(13, 148, 136, 0.045) 42%, transparent 72%)',
        }}
      />
      {/* Subtle PCB dot-grid illuminated near the cursor */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: 'radial-gradient(rgba(11, 31, 58, 0.14) 1px, transparent 1px)',
          backgroundSize: '22px 22px',
          WebkitMaskImage:
            'radial-gradient(230px circle at var(--cx) var(--cy), rgba(0,0,0,0.85), transparent 75%)',
          maskImage:
            'radial-gradient(230px circle at var(--cx) var(--cy), rgba(0,0,0,0.85), transparent 75%)',
        }}
      />
    </div>
  );
}
