import { useEffect, useRef } from 'react';

/**
 * Refined, crisp electronics/PCB-style cursor background effect.
 * Uses a clean orthogonal grid, a compact spotlight, and a well-defined
 * pointer ring that responds cleanly without visual clutter.
 * Automatically disabled on touch devices and when prefers-reduced-motion is enabled.
 */
export default function CursorGlow() {
  const layerRef = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    const finePointer = window.matchMedia('(pointer: fine)').matches;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!finePointer || reducedMotion) return;

    const el = layerRef.current;
    const canvas = canvasRef.current;
    if (!el || !canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const spacing = 56;
    let nodes = [];

    const buildNodes = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      nodes = [];
      for (let x = spacing * 0.5; x < width; x += spacing) {
        for (let y = spacing * 0.5; y < height; y += spacing) {
          nodes.push({ x, y });
        }
      }
    };

    buildNodes();

    let targetX = width * 0.5;
    let targetY = height * 0.35;
    let currentX = targetX;
    let currentY = targetY;
    let rafId = 0;
    let active = false;
    let hoveringInteractive = false;

    const drawPcbTrace = (x1, y1, x2, y2) => {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const step = Math.min(Math.abs(dx), Math.abs(dy));
      const midX = x1 + Math.sign(dx) * step;
      const midY = y1 + Math.sign(dy) * step;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(midX, midY);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    };

    const render = () => {
      currentX += (targetX - currentX) * 0.38;
      currentY += (targetY - currentY) * 0.38;

      el.style.setProperty('--cx', `${currentX.toFixed(1)}px`);
      el.style.setProperty('--cy', `${currentY.toFixed(1)}px`);

      ctx.clearRect(0, 0, width, height);

      if (active) {
        const radius = 120;
        const nearby = [];

        for (let i = 0; i < nodes.length; i += 1) {
          const n = nodes[i];
          const dist = Math.hypot(n.x - currentX, n.y - currentY);
          if (dist < radius) {
            nearby.push({ n, dist, strength: 1 - dist / radius });
          }
        }

        nearby.sort((a, b) => a.dist - b.dist);
        const closest = nearby.slice(0, 4);

        for (let i = 0; i < closest.length; i += 1) {
          const { n, strength } = closest[i];
          if (strength > 0.25) {
            ctx.strokeStyle =
              i % 2 === 0
                ? `rgba(29, 99, 237, ${(strength * 0.22).toFixed(3)})`
                : `rgba(13, 148, 136, ${(strength * 0.22).toFixed(3)})`;
            ctx.lineWidth = 1;
            drawPcbTrace(currentX, currentY, n.x, n.y);
          }

          ctx.fillStyle =
            i % 2 === 0
              ? `rgba(29, 99, 237, ${(strength * 0.45).toFixed(3)})`
              : `rgba(13, 148, 136, ${(strength * 0.45).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(n.x, n.y, 1.4 + strength * 0.9, 0, Math.PI * 2);
          ctx.fill();
        }

        // Crisp, well-defined pointer ring
        const ringRadius = hoveringInteractive ? 13 : 9;
        ctx.strokeStyle = hoveringInteractive
          ? 'rgba(13, 148, 136, 0.72)'
          : 'rgba(29, 99, 237, 0.55)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(currentX, currentY, ringRadius, 0, Math.PI * 2);
        ctx.stroke();

        // Subtle inner precision dot
        ctx.fillStyle = hoveringInteractive
          ? 'rgba(13, 148, 136, 0.85)'
          : 'rgba(29, 99, 237, 0.7)';
        ctx.beginPath();
        ctx.arc(currentX, currentY, 1.6, 0, Math.PI * 2);
        ctx.fill();
      }

      if (active && (Math.abs(targetX - currentX) > 0.25 || Math.abs(targetY - currentY) > 0.25)) {
        rafId = requestAnimationFrame(render);
      } else {
        rafId = 0;
      }
    };

    const onMove = (e) => {
      targetX = e.clientX;
      targetY = e.clientY;
      const targetEl = e.target instanceof Element ? e.target : null;
      hoveringInteractive = Boolean(
        targetEl?.closest('a, button, input, select, textarea, [role="button"]')
      );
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
      ctx.clearRect(0, 0, width, height);
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('resize', buildNodes, { passive: true });
    document.addEventListener('mouseleave', onLeave);

    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('resize', buildNodes);
      document.removeEventListener('mouseleave', onLeave);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      ref={layerRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-30 opacity-0 transition-opacity duration-200"
      style={{
        '--cx': '50vw',
        '--cy': '35vh',
      }}
    >
      {/* Compact, subtle electric-blue & teal spotlight */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(280px circle at var(--cx) var(--cy), rgba(29, 99, 237, 0.08), rgba(13, 148, 136, 0.035) 45%, transparent 72%)',
        }}
      />
      {/* Crisp orthogonal PCB trace & precision ring canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 block" />
    </div>
  );
}
