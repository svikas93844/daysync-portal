import { useEffect, useRef, useState } from 'react';
import type { UserRole } from '../../shared/types';

interface TomJerryCinemaBackdropProps {
  role: UserRole;
  enabled: boolean;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawCheeseWedge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  angle = 0
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  // Top slice
  ctx.fillStyle = '#FCD34D';
  ctx.beginPath();
  ctx.moveTo(-26, 4);
  ctx.lineTo(18, -14);
  ctx.lineTo(28, 2);
  ctx.lineTo(-12, 16);
  ctx.closePath();
  ctx.fill();

  // Front depth
  ctx.fillStyle = '#F59E0B';
  ctx.beginPath();
  ctx.moveTo(-26, 4);
  ctx.lineTo(-12, 16);
  ctx.lineTo(-12, 26);
  ctx.lineTo(-26, 14);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#D97706';
  ctx.beginPath();
  ctx.moveTo(-12, 16);
  ctx.lineTo(28, 2);
  ctx.lineTo(28, 12);
  ctx.lineTo(-12, 26);
  ctx.closePath();
  ctx.fill();

  // Swiss holes
  ctx.fillStyle = '#92400E';
  ctx.beginPath();
  ctx.arc(0, 4, 3.2, 0, Math.PI * 2);
  ctx.arc(13, 0, 2.5, 0, Math.PI * 2);
  ctx.arc(6, 14, 2.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawJerry(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number,
  opts: { flip?: boolean; holdingCheese?: boolean; waving?: boolean; scale?: number } = {}
) {
  const { flip = false, holdingCheese = false, waving = false, scale = 1 } = opts;
  const bob = Math.sin(time * 9) * 3;
  const legSwing = Math.sin(time * 14) * 6;

  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(flip ? -scale : scale, scale);

  // Soft shadow on floor
  ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
  ctx.beginPath();
  ctx.ellipse(0, 28 - bob, 20, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tail
  ctx.strokeStyle = '#92400E';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-12, 12);
  ctx.quadraticCurveTo(-30, 6 + Math.sin(time * 7) * 6, -34, -4);
  ctx.stroke();

  // Legs
  ctx.strokeStyle = '#78350F';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-6, 14);
  ctx.lineTo(-8 + legSwing, 26);
  ctx.moveTo(6, 14);
  ctx.lineTo(8 - legSwing, 26);
  ctx.stroke();

  // Torso
  ctx.fillStyle = '#B45309';
  ctx.beginPath();
  ctx.ellipse(0, 4, 15, 18, 0, 0, Math.PI * 2);
  ctx.fill();

  // Belly patch
  ctx.fillStyle = '#FDE68A';
  ctx.beginPath();
  ctx.ellipse(3, 6, 8, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  // Big round ears
  ctx.fillStyle = '#B45309';
  ctx.beginPath();
  ctx.arc(-11, -22, 12, 0, Math.PI * 2);
  ctx.arc(12, -21, 11, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FDA4AF';
  ctx.beginPath();
  ctx.arc(-11, -22, 7, 0, Math.PI * 2);
  ctx.arc(12, -21, 6.5, 0, Math.PI * 2);
  ctx.fill();

  // Head
  ctx.fillStyle = '#B45309';
  ctx.beginPath();
  ctx.arc(2, -13, 14, 0, Math.PI * 2);
  ctx.fill();

  // Muzzle
  ctx.fillStyle = '#FEF3C7';
  ctx.beginPath();
  ctx.ellipse(9, -10, 9, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Blinking eye
  const blink = Math.sin(time * 2.1) > 0.96;
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.ellipse(8, -16, 4.2, blink ? 0.8 : 5, 0, 0, Math.PI * 2);
  ctx.fill();
  if (!blink) {
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(9.2, -16, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Nose
  ctx.fillStyle = '#1E293B';
  ctx.beginPath();
  ctx.arc(17, -11, 2.5, 0, Math.PI * 2);
  ctx.fill();

  // Whiskers
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(15, -9);
  ctx.lineTo(26, -12);
  ctx.moveTo(15, -8);
  ctx.lineTo(26, -6);
  ctx.stroke();

  // Arm + waving/cheese
  ctx.strokeStyle = '#B45309';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(8, -1);
  if (waving) {
    ctx.lineTo(21, -13 + Math.sin(time * 12) * 5);
  } else {
    ctx.lineTo(20, 4);
  }
  ctx.stroke();

  if (holdingCheese) {
    drawCheeseWedge(ctx, 25, -4, 0.55, -0.15);
  }

  ctx.restore();
}

function drawTom(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number,
  opts: { flip?: boolean; dizzy?: boolean; pounce?: boolean; scale?: number } = {}
) {
  const { flip = false, dizzy = false, pounce = false, scale = 1 } = opts;
  const bob = pounce ? -Math.abs(Math.sin(time * 8)) * 14 : Math.sin(time * 7) * 3;
  const stride = Math.sin(time * 11) * 10;

  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(flip ? -scale : scale, scale);
  if (pounce) ctx.rotate(0.14);

  // Floor shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 56 - bob, 36, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Long expressive tail
  ctx.strokeStyle = '#64748B';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-22, 22);
  ctx.quadraticCurveTo(-52, 8 + Math.sin(time * 5) * 14, -56, -16);
  ctx.stroke();
  ctx.strokeStyle = '#F8FAFC';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-54, -10);
  ctx.lineTo(-56, -17);
  ctx.stroke();

  // Legs
  ctx.strokeStyle = '#64748B';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(-10, 26);
  ctx.lineTo(-14 + stride, 50);
  ctx.moveTo(10, 26);
  ctx.lineTo(14 - stride, 50);
  ctx.stroke();

  // White paws
  ctx.fillStyle = '#F8FAFC';
  ctx.beginPath();
  ctx.ellipse(-12 + stride, 52, 9, 5, 0, 0, Math.PI * 2);
  ctx.ellipse(16 - stride, 52, 9, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Torso
  ctx.fillStyle = '#64748B';
  ctx.beginPath();
  ctx.ellipse(0, 8, 25, 32, 0, 0, Math.PI * 2);
  ctx.fill();

  // White chest fur
  ctx.fillStyle = '#F1F5F9';
  ctx.beginPath();
  ctx.ellipse(7, 10, 14, 23, 0, 0, Math.PI * 2);
  ctx.fill();

  // Pointed ears
  ctx.fillStyle = '#475569';
  ctx.beginPath();
  ctx.moveTo(-18, -32);
  ctx.lineTo(-22, -62);
  ctx.lineTo(-2, -40);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(4, -40);
  ctx.lineTo(16, -63);
  ctx.lineTo(22, -30);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#FDA4AF';
  ctx.beginPath();
  ctx.moveTo(-16, -34);
  ctx.lineTo(-19, -52);
  ctx.lineTo(-6, -39);
  ctx.closePath();
  ctx.fill();

  // Head
  ctx.fillStyle = '#64748B';
  ctx.beginPath();
  ctx.arc(0, -24, 22, 0, Math.PI * 2);
  ctx.fill();

  // White muzzle cheeks
  ctx.fillStyle = '#F8FAFC';
  ctx.beginPath();
  ctx.ellipse(12, -16, 13, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Yellow eyes
  ctx.fillStyle = '#FEF08A';
  ctx.beginPath();
  ctx.ellipse(1, -28, 5.5, 7, 0, 0, Math.PI * 2);
  ctx.ellipse(13, -28, 5, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#0F172A';
  const pupilOffset = dizzy ? Math.sin(time * 18) * 2.5 : 1.5;
  ctx.beginPath();
  ctx.arc(2 + pupilOffset, -28, 2.3, 0, Math.PI * 2);
  ctx.arc(14 + pupilOffset, -28, 2.2, 0, Math.PI * 2);
  ctx.fill();

  // Dark eyebrows
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-5, -36);
  ctx.lineTo(6, dizzy ? -33 : -38);
  ctx.moveTo(9, dizzy ? -33 : -38);
  ctx.lineTo(19, -35);
  ctx.stroke();

  // Nose
  ctx.fillStyle = '#1E293B';
  ctx.beginPath();
  ctx.ellipse(21, -20, 4, 3, 0, 0, Math.PI * 2);
  ctx.fill();

  // Dizzy cartoon stars when Tom slips
  if (dizzy) {
    for (let i = 0; i < 3; i++) {
      const a = time * 5 + (i * Math.PI * 2) / 3;
      const sx = Math.cos(a) * 24;
      const sy = -58 + Math.sin(a) * 7;
      ctx.fillStyle = '#FBBF24';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText('★', sx - 5, sy);
    }
  }

  ctx.restore();
}

export function JerryMascotBadge({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <rect width="48" height="48" rx="14" fill="#FEF3C7" />
      <circle cx="15" cy="14" r="7.5" fill="#B45309" />
      <circle cx="33" cy="14" r="7.5" fill="#B45309" />
      <circle cx="15" cy="14" r="4.5" fill="#FDA4AF" />
      <circle cx="33" cy="14" r="4.5" fill="#FDA4AF" />
      <circle cx="24" cy="25" r="12" fill="#B45309" />
      <ellipse cx="24" cy="29" rx="8.5" ry="5.5" fill="#FEF3C7" />
      <circle cx="20" cy="22.5" r="2" fill="#0F172A" />
      <circle cx="28" cy="22.5" r="2" fill="#0F172A" />
      <circle cx="24" cy="27.5" r="2.2" fill="#1E293B" />
      <path d="M31 35L42 31L44 37L33 41Z" fill="#F59E0B" />
    </svg>
  );
}

export function TomMascotBadge({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <rect width="48" height="48" rx="14" fill="#E0F2FE" />
      <polygon points="10,20 12,7 22,16" fill="#475569" />
      <polygon points="38,20 36,7 26,16" fill="#475569" />
      <polygon points="12.5,18 14,10 19.5,16" fill="#FDA4AF" />
      <polygon points="35.5,18 34,10 28.5,16" fill="#FDA4AF" />
      <circle cx="24" cy="26" r="12.5" fill="#64748B" />
      <ellipse cx="24" cy="31" rx="9" ry="5.5" fill="#F8FAFC" />
      <ellipse cx="19.5" cy="23.5" rx="2.6" ry="3.2" fill="#FEF08A" />
      <ellipse cx="28.5" cy="23.5" rx="2.6" ry="3.2" fill="#FEF08A" />
      <circle cx="20" cy="23.5" r="1.3" fill="#0F172A" />
      <circle cx="28" cy="23.5" r="1.3" fill="#0F172A" />
      <ellipse cx="24" cy="28" rx="2.5" ry="1.8" fill="#1E293B" />
    </svg>
  );
}

/**
 * Generates a continuous 60fps original Tom & Jerry Cartoon Chase Studio loop
 * onto an offscreen canvas and pipes it into a real HTML5 <video> element via captureStream.
 */
export function TomJerryCinemaBackdrop({ role, enabled }: TomJerryCinemaBackdropProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [videoLive, setVideoLive] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Stream the rendered studio animation into a real looping <video> element when supported
    const videoEl = videoRef.current;
    let stream: MediaStream | null = null;
    if (videoEl && typeof canvas.captureStream === 'function') {
      try {
        stream = canvas.captureStream(30);
        videoEl.srcObject = stream;
        void videoEl.play().then(() => setVideoLive(true)).catch(() => setVideoLive(false));
      } catch {
        setVideoLive(false);
      }
    }

    let rafId = 0;
    const startMs = performance.now();

    const particles = Array.from({ length: 28 }, (_, i) => ({
      x: ((i * 197) % 1280),
      y: ((i * 113) % 520),
      r: 1.5 + (i % 3),
      speed: 8 + (i % 5) * 4,
    }));

    const renderFrame = (nowMs: number) => {
      const elapsed = (nowMs - startMs) / 1000;
      const loopT = elapsed % 24;
      const W = 1280;
      const H = 720;

      // 1. Deep Cartoon Studio Twilight Wall
      const wallGrad = ctx.createLinearGradient(0, 0, 0, H);
      if (role === 'editor') {
        wallGrad.addColorStop(0, '#0F172A');
        wallGrad.addColorStop(0.55, '#1E1B4B');
        wallGrad.addColorStop(1, '#292018');
      } else {
        wallGrad.addColorStop(0, '#09111E');
        wallGrad.addColorStop(0.55, '#0F2442');
        wallGrad.addColorStop(1, '#111827');
      }
      ctx.fillStyle = wallGrad;
      ctx.fillRect(0, 0, W, H);

      // 2. Arched Cartoon Moonlight Window (center-right)
      ctx.save();
      drawRoundedRect(ctx, 790, 75, 290, 290, 145);
      ctx.clip();
      const skyGrad = ctx.createLinearGradient(0, 75, 0, 365);
      skyGrad.addColorStop(0, '#020617');
      skyGrad.addColorStop(1, '#1E3A8A');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(790, 75, 290, 290);
      // Glowing Moon
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(985, 165, 36, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      // Window frame
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 8;
      drawRoundedRect(ctx, 790, 75, 290, 290, 145);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(935, 75);
      ctx.lineTo(935, 365);
      ctx.moveTo(790, 240);
      ctx.lineTo(1080, 240);
      ctx.stroke();

      // 3. Hardwood Studio Floor + Baseboard
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(0, 565, W, 18);
      const floorGrad = ctx.createLinearGradient(0, 583, 0, H);
      floorGrad.addColorStop(0, '#451A03');
      floorGrad.addColorStop(1, '#1C0D02');
      ctx.fillStyle = floorGrad;
      ctx.fillRect(0, 583, W, H - 583);

      // Planks
      ctx.strokeStyle = 'rgba(0,0,0,0.28)';
      ctx.lineWidth = 2;
      for (let i = -4; i <= 14; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 110, 583);
        ctx.lineTo(i * 145 - 120, H);
        ctx.stroke();
      }

      // 4. Arched Mouse Hole on Left Baseboard
      ctx.fillStyle = '#020617';
      ctx.beginPath();
      ctx.arc(118, 583, 38, Math.PI, 0);
      ctx.lineTo(156, 583);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 4;
      ctx.stroke();

      // 5. Sweeping Theatrical Spotlights
      const beamX = 640 + Math.sin(elapsed * 0.7) * 320;
      const beamGrad = ctx.createRadialGradient(beamX, 40, 20, beamX, 420, 540);
      beamGrad.addColorStop(
        0,
        role === 'editor' ? 'rgba(251, 191, 36, 0.22)' : 'rgba(56, 189, 248, 0.20)'
      );
      beamGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = beamGrad;
      ctx.fillRect(0, 0, W, H);

      // Floating dust motes + ambient cheese wedges
      for (const p of particles) {
        const py = (p.y - elapsed * p.speed + 720) % 580;
        ctx.fillStyle = role === 'editor' ? 'rgba(253, 224, 71, 0.25)' : 'rgba(125, 211, 252, 0.25)';
        ctx.beginPath();
        ctx.arc(p.x, py, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      drawCheeseWedge(ctx, 240, 175 + Math.sin(elapsed * 1.4) * 14, 1.1, -0.15 + Math.sin(elapsed) * 0.08);
      drawCheeseWedge(ctx, 1140, 440 + Math.cos(elapsed * 1.2) * 12, 0.95, 0.2);

      // 6. Three-Act Animated Tom & Jerry Story Loop
      if (loopT < 8) {
        // ACT 1: Jerry Tip-Toes with Cheese; Tom Creeps Behind
        const p = loopT / 8;
        const jx = 135 + p * 820;
        const tx = -70 + p * 740;
        drawJerry(ctx, jx, 608, elapsed, { holdingCheese: true, scale: 1.1 });
        drawTom(ctx, tx, 594, elapsed, { scale: 1.15 });
      } else if (loopT < 16) {
        // ACT 2: Jerry Surfs on Floating Cheese; Tom Pounces & Gets Dizzy
        const p = (loopT - 8) / 8;
        const jx = 955 - p * 720;
        const jy = 460 + Math.sin(elapsed * 4) * 24;
        drawCheeseWedge(ctx, jx - 4, jy + 32, 1.45, -0.06);
        drawJerry(ctx, jx, jy, elapsed, { flip: true, waving: true, scale: 1.12 });

        const tx = 670 - Math.min(1, p * 1.3) * 320;
        drawTom(ctx, tx, 595, elapsed, {
          flip: true,
          pounce: p < 0.45,
          dizzy: p >= 0.45,
          scale: 1.15,
        });
      } else {
        // ACT 3: Studio Truce & Projector Reel Beam
        const tx = 350;
        const jx = 1090;
        // Cartoon cinema projector
        ctx.fillStyle = '#334155';
        ctx.fillRect(425, 558, 64, 42);
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(438, 548, 16, 0, Math.PI * 2);
        ctx.arc(474, 548, 16, 0, Math.PI * 2);
        ctx.fill();
        // Spinning projector cone
        const cone = ctx.createLinearGradient(490, 568, 1120, 320);
        cone.addColorStop(0, 'rgba(253, 224, 71, 0.35)');
        cone.addColorStop(1, 'rgba(253, 224, 71, 0.02)');
        ctx.fillStyle = cone;
        ctx.beginPath();
        ctx.moveTo(490, 566);
        ctx.lineTo(1180, 210);
        ctx.lineTo(1180, 560);
        ctx.closePath();
        ctx.fill();

        drawTom(ctx, tx, 596, elapsed, { scale: 1.12 });
        drawCheeseWedge(ctx, jx, 608, 1.4, 0);
        drawJerry(ctx, jx, 564, elapsed, { flip: true, waving: true, scale: 1.1 });
      }

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      cancelAnimationFrame(rafId);
      if (stream) {
        for (const track of stream.getTracks()) track.stop();
      }
      if (videoEl) {
        videoEl.srcObject = null;
      }
    };
  }, [enabled, role]);

  if (!enabled) {
    return (
      <div
        className={`pointer-events-none fixed inset-0 -z-10 ${
          role === 'editor'
            ? 'bg-gradient-to-br from-slate-950 via-indigo-950 to-amber-950/60'
            : 'bg-gradient-to-br from-slate-950 via-slate-900 to-sky-950'
        }`}
      />
    );
  }

  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-slate-950 select-none">
      {/* Canvas generating original animated Tom & Jerry frames */}
      <canvas
        ref={canvasRef}
        width={1280}
        height={720}
        className={`h-full w-full object-cover transition-opacity duration-500 ${
          videoLive ? 'opacity-0' : 'opacity-100'
        }`}
      />
      {/* Real HTML5 Video playing the live synthesized cartoon stream */}
      <video
        ref={videoRef}
        autoPlay
        muted
        loop
        playsInline
        className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${
          videoLive ? 'opacity-100' : 'opacity-0'
        }`}
      />
      {/* Soft cinematic vignette so foreground workspace cards pop with crisp contrast */}
      <div className="absolute inset-0 bg-gradient-to-b from-slate-950/35 via-slate-950/20 to-slate-950/55" />
    </div>
  );
}
