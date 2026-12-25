import { useEffect, useRef } from 'react';

/**
 * Interactive electronics/PCB-style cursor background effect.
 * Illuminates nearby circuit pads and draws orthogonal/45-degree PCB traces
 * around the cursor as it moves across the page.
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

    const spacing = 46;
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
          // Deterministic slight offset so the grid looks like real PCB vias
          const jitterX = ((Math.sin(x * 0.13 + y * 0.07) + 1) * 0.5 - 0.5) * 10;
          const jitterY = ((Math.cos(y * 0.11 - x * 0.05) + 1) * 0.5 - 0.5) * 10;
          nodes.push({ x: x + jitterX, y: y + jitterY });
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

    const drawPcbTrace = (x1, y1, x2, y2) => {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const absDx = Math.abs(dx);
      const absDy = Math.abs(dy);
      const step = Math.min(absDx, absDy);
      const midX = x1 + Math.sign(dx) * step;
      const midY = y1 + Math.sign(dy) * step;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(midX, midY);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    };

    const render = () => {
      currentX += (targetX - currentX) * 0.16;
      currentY += (targetY - currentY) * 0.16;

      el.style.setProperty('--cx', `${currentX.toFixed(1)}px`);
      el.style.setProperty('--cy', `${currentY.toFixed(1)}px`);

      ctx.clearRect(0, 0, width, height);

      if (active) {
        const radius = 175;
        const nearby = [];

        for (let i = 0; i < nodes.length; i += 1) {
          const n = nodes[i];
          const dx = n.x - currentX;
          const dy = n.y - currentY;
          const dist = Math.hypot(dx, dy);
          if (dist < radius) {
            nearby.push({ n, dist, strength: 1 - dist / radius });
          }
        }

        // Draw PCB traces from cursor to nearest nodes
        for (let i = 0; i < nearby.length; i += 1) {
          const { n, strength } = nearby[i];
          if (strength > 0.22) {
            ctx.strokeStyle =
              i % 3 === 0
                ? `rgba(13, 148, 136, ${(strength * 0.34).toFixed(3)})`
                : `rgba(29, 99, 237, ${(strength * 0.32).toFixed(3)})`;
            ctx.lineWidth = 1.25;
            drawPcbTrace(currentX, currentY, n.x, n.y);
          }

          // Draw solder pad / via ring
          ctx.fillStyle =
            i % 3 === 0
              ? `rgba(13, 148, 136, ${(strength * 0.55).toFixed(3)})`
              : `rgba(29, 99, 237, ${(strength * 0.5).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(n.x, n.y, 1.6 + strength * 1.6, 0, Math.PI * 2);
          ctx.fill();
        }

        // Subtle glowing cursor ring
        ctx.strokeStyle = 'rgba(29, 99, 237, 0.28)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(currentX, currentY, 12, 0, Math.PI * 2);
        ctx.stroke();
      }

      if (active && (Math.abs(targetX - currentX) > 0.4 || Math.abs(targetY - currentY) > 0.4)) {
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
      className="pointer-events-none fixed inset-0 z-30 opacity-0 transition-opacity duration-300"
      style={{
        '--cx': '50vw',
        '--cy': '35vh',
      }}
    >
      {/* Electric-blue & teal ambient cursor glow */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(520px circle at var(--cx) var(--cy), rgba(29, 99, 237, 0.14), rgba(13, 148, 136, 0.07) 40%, transparent 72%)',
        }}
      />
      {/* Interactive PCB trace & via canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 block" />
    </div>
  );
}
