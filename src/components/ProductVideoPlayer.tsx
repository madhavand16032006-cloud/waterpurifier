import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import type { Product } from '../types';

interface ProductVideoPlayerProps {
  product: Product;
  primaryImageUrl: string;
  secondaryImageUrl: string;
}

const TOTAL_DURATION_SEC = 15;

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
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  zoom = 1,
  panX = 0,
  panY = 0
) {
  if (!img.complete || img.naturalWidth === 0) return;
  const imgRatio = img.naturalWidth / img.naturalHeight;
  const targetRatio = dw / dh;

  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;

  if (imgRatio > targetRatio) {
    sw = img.naturalHeight * targetRatio;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = img.naturalWidth / targetRatio;
    sy = (img.naturalHeight - sh) / 2;
  }

  const zoomedW = sw / zoom;
  const zoomedH = sh / zoom;
  const maxPanX = (sw - zoomedW) / 2;
  const maxPanY = (sh - zoomedH) / 2;
  const cropX = sx + maxPanX + panX * maxPanX;
  const cropY = sy + maxPanY + panY * maxPanY;

  ctx.drawImage(img, cropX, cropY, zoomedW, zoomedH, dx, dy, dw, dh);
}

export const ProductVideoPlayer: React.FC<ProductVideoPlayerProps> = ({
  product,
  primaryImageUrl,
  secondaryImageUrl,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const img1Ref = useRef<HTMLImageElement | null>(null);
  const img2Ref = useRef<HTMLImageElement | null>(null);

  const [playing, setPlaying] = useState(true);
  const [elapsedSec, setElapsedSec] = useState(0);
  const elapsedRef = useRef(0);
  const playingRef = useRef(true);
  const lastUiTickRef = useRef(-1);

  useEffect(() => {
    playingRef.current = playing;
  }, [playing]);

  useEffect(() => {
    elapsedRef.current = 0;
    lastUiTickRef.current = 0;
    setElapsedSec(0);
    setPlaying(true);

    const i1 = new Image();
    i1.crossOrigin = 'anonymous';
    i1.src = primaryImageUrl;
    img1Ref.current = i1;

    const i2 = new Image();
    i2.crossOrigin = 'anonymous';
    i2.src = secondaryImageUrl;
    img2Ref.current = i2;
  }, [product.id, primaryImageUrl, secondaryImageUrl]);

  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const renderFrame = (now: number) => {
      const dt = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;

      if (playingRef.current) {
        let next = elapsedRef.current + dt;
        if (next >= TOTAL_DURATION_SEC) {
          next = 0;
        }
        elapsedRef.current = next;
        const tick = Math.floor(next * 10);
        if (tick !== lastUiTickRef.current) {
          lastUiTickRef.current = tick;
          setElapsedSec(next);
        }
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const targetW = Math.max(320, Math.round(rect.width * dpr));
        const targetH = Math.max(240, Math.round(rect.height * dpr));
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          const t = elapsedRef.current;

          // Deep AquaPure Studio Gradient Backdrop
          const bg = ctx.createLinearGradient(0, 0, w, h);
          bg.addColorStop(0, '#071733');
          bg.addColorStop(0.55, '#0B2559');
          bg.addColorStop(1, '#083776');
          ctx.fillStyle = bg;
          ctx.fillRect(0, 0, w, h);

          // Soft atmospheric water aura
          const aura = ctx.createRadialGradient(w * 0.72, h * 0.35, 10, w * 0.72, h * 0.35, w * 0.6);
          aura.addColorStop(0, 'rgba(41, 165, 255, 0.28)');
          aura.addColorStop(1, 'rgba(41, 165, 255, 0)');
          ctx.fillStyle = aura;
          ctx.fillRect(0, 0, w, h);

          const scaleFactor = w / 800;

          if (t < 5) {
            // SCENE 1 (0-5s): Studio Product Hero Reveal
            const p = t / 5;
            const zoom = reducedMotion ? 1.04 : 1.0 + p * 0.12;
            const img = img1Ref.current;

            if (img && img.complete && img.naturalWidth > 0) {
              ctx.save();
              drawCoverImage(ctx, img, 0, 0, w, h, zoom, (p - 0.5) * 0.35, 0);
              ctx.restore();
            }

            // Bottom editorial scrim for crisp typography
            const scrim = ctx.createLinearGradient(0, h * 0.45, 0, h);
            scrim.addColorStop(0, 'rgba(7, 23, 51, 0)');
            scrim.addColorStop(0.5, 'rgba(7, 23, 51, 0.58)');
            scrim.addColorStop(1, 'rgba(7, 23, 51, 0.92)');
            ctx.fillStyle = scrim;
            ctx.fillRect(0, 0, w, h);

            ctx.fillStyle = '#38BDF8';
            ctx.font = `700 ${Math.round(14 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
            ctx.fillText(
              `${(product.categoryName || 'AQUAPURE').toUpperCase()}  ·  ${product.sku}`,
              28 * scaleFactor,
              h - 84 * scaleFactor
            );

            ctx.fillStyle = '#FFFFFF';
            ctx.font = `700 ${Math.round(28 * scaleFactor)}px "Outfit", sans-serif`;
            const titleText =
              product.name.length > 42 ? `${product.name.slice(0, 41)}...` : product.name;
            ctx.fillText(titleText, 28 * scaleFactor, h - 50 * scaleFactor);

            ctx.fillStyle = 'rgba(226, 232, 240, 0.9)';
            ctx.font = `500 ${Math.round(14 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
            ctx.fillText(
              `${product.specifications.purificationStages}  ·  ${product.warrantyMonths} Mo Warranty`,
              28 * scaleFactor,
              h - 24 * scaleFactor
            );
          } else if (t < 10) {
            // SCENE 2 (5-10s): Animated Water Purification Flow Demo
            const p = (t - 5) / 5;
            const pad = 28 * scaleFactor;

            // Left mini framed product thumbnail
            const cardW = w * 0.36;
            const cardH = h * 0.62;
            const cardX = pad;
            const cardY = (h - cardH) / 2 - 10 * scaleFactor;

            ctx.save();
            drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 16 * scaleFactor);
            ctx.clip();
            if (img1Ref.current && img1Ref.current.complete && img1Ref.current.naturalWidth > 0) {
              drawCoverImage(ctx, img1Ref.current, cardX, cardY, cardW, cardH, 1.05);
            }
            ctx.restore();

            ctx.strokeStyle = 'rgba(125, 211, 252, 0.35)';
            ctx.lineWidth = 2;
            drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 16 * scaleFactor);
            ctx.stroke();

            // Right animated multi-stage water stream
            const rightX = cardX + cardW + 28 * scaleFactor;
            const rightW = w - rightX - pad;

            ctx.fillStyle = '#38BDF8';
            ctx.font = `700 ${Math.round(13 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
            ctx.fillText('MULTI-STAGE PURIFICATION FLOW', rightX, cardY + 18 * scaleFactor);

            ctx.fillStyle = '#FFFFFF';
            ctx.font = `700 ${Math.round(22 * scaleFactor)}px "Outfit", sans-serif`;
            ctx.fillText('Engineered Water Clarity', rightX, cardY + 46 * scaleFactor);

            // Animated horizontal water pipe track
            const pipeY = cardY + 84 * scaleFactor;
            ctx.fillStyle = 'rgba(255,255,255,0.12)';
            drawRoundedRect(ctx, rightX, pipeY, rightW, 12 * scaleFactor, 6 * scaleFactor);
            ctx.fill();

            // Flowing cyan gradient stream
            const streamGrad = ctx.createLinearGradient(rightX, pipeY, rightX + rightW, pipeY);
            streamGrad.addColorStop(0, '#0284C7');
            streamGrad.addColorStop(0.5, '#38BDF8');
            streamGrad.addColorStop(1, '#7DD3FC');
            ctx.fillStyle = streamGrad;
            const streamW = rightW * (0.25 + 0.75 * p);
            drawRoundedRect(ctx, rightX, pipeY, streamW, 12 * scaleFactor, 6 * scaleFactor);
            ctx.fill();

            // Animated water droplets along stream
            if (!reducedMotion) {
              for (let d = 0; d < 6; d++) {
                const phase = (p * 2.2 + d / 6) % 1;
                const dotX = rightX + phase * rightW;
                ctx.beginPath();
                ctx.arc(dotX, pipeY + 6 * scaleFactor, 4.5 * scaleFactor, 0, Math.PI * 2);
                ctx.fillStyle = '#FFFFFF';
                ctx.fill();
              }
            }

            // Stage cards
            const stages = [
              { title: 'Technology', val: product.specifications.purificationStages },
              { title: 'TDS Handling', val: product.specifications.tdsRange },
              { title: 'Pure Output', val: `${product.specifications.flowRate} · Verified Pure` },
            ];
            stages.forEach((st, idx) => {
              const rowY = pipeY + (34 + idx * 54) * scaleFactor;
              const active = p >= idx * 0.25;
              ctx.fillStyle = active ? 'rgba(255, 255, 255, 0.12)' : 'rgba(255, 255, 255, 0.05)';
              drawRoundedRect(ctx, rightX, rowY, rightW, 44 * scaleFactor, 10 * scaleFactor);
              ctx.fill();

              ctx.fillStyle = '#7DD3FC';
              ctx.font = `600 ${Math.round(11 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
              ctx.fillText(st.title.toUpperCase(), rightX + 12 * scaleFactor, rowY + 17 * scaleFactor);

              ctx.fillStyle = '#FFFFFF';
              ctx.font = `600 ${Math.round(13 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
              const clipped = st.val.length > 34 ? `${st.val.slice(0, 33)}...` : st.val;
              ctx.fillText(clipped, rightX + 12 * scaleFactor, rowY + 34 * scaleFactor);
            });
          } else {
            // SCENE 3 (10-15s): Secondary Installation/Hardware View + Specs Summary
            const p = (t - 10) / 5;
            const zoom = reducedMotion ? 1.03 : 1.02 + p * 0.1;
            const img = img2Ref.current || img1Ref.current;

            if (img && img.complete && img.naturalWidth > 0) {
              ctx.save();
              drawCoverImage(ctx, img, 0, 0, w, h, zoom, (0.5 - p) * 0.35, 0);
              ctx.restore();
            }

            const scrim = ctx.createLinearGradient(0, h * 0.38, 0, h);
            scrim.addColorStop(0, 'rgba(7, 23, 51, 0.08)');
            scrim.addColorStop(0.5, 'rgba(7, 23, 51, 0.65)');
            scrim.addColorStop(1, 'rgba(7, 23, 51, 0.94)');
            ctx.fillStyle = scrim;
            ctx.fillRect(0, 0, w, h);

            ctx.fillStyle = '#7DD3FC';
            ctx.font = `700 ${Math.round(13 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
            ctx.fillText('BUILT FOR EVERYDAY RELIABILITY', 28 * scaleFactor, h - 106 * scaleFactor);

            // 3 compact spec cards at bottom
            const specs = [
              { label: 'Capacity', val: product.specifications.storageCapacity },
              { label: 'Flow Rate', val: product.specifications.flowRate },
              { label: 'Warranty', val: `${product.warrantyMonths} Months` },
            ];
            const gap = 12 * scaleFactor;
            const boxW = (w - 56 * scaleFactor - gap * 2) / 3;
            specs.forEach((s, idx) => {
              const bx = 28 * scaleFactor + idx * (boxW + gap);
              const by = h - 88 * scaleFactor;
              ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
              drawRoundedRect(ctx, bx, by, boxW, 60 * scaleFactor, 12 * scaleFactor);
              ctx.fill();

              ctx.fillStyle = '#93C5FD';
              ctx.font = `600 ${Math.round(11 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
              ctx.fillText(s.label, bx + 12 * scaleFactor, by + 22 * scaleFactor);

              ctx.fillStyle = '#FFFFFF';
              ctx.font = `700 ${Math.round(14 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
              const v = s.val.length > 18 ? `${s.val.slice(0, 17)}...` : s.val;
              ctx.fillText(v, bx + 12 * scaleFactor, by + 44 * scaleFactor);
            });
          }
        }
      }

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [product]);

  const seekTo = (sec: number) => {
    const clamped = Math.max(0, Math.min(TOTAL_DURATION_SEC - 0.05, sec));
    elapsedRef.current = clamped;
    setElapsedSec(clamped);
  };

  const activeChapter = elapsedSec < 5 ? 0 : elapsedSec < 10 ? 1 : 2;
  const formatSec = (s: number) => `0:${Math.floor(s).toString().padStart(2, '0')}`;

  return (
    <div className="relative w-full h-full bg-[#071733] select-none flex flex-col">
      <div
        className="relative flex-1 min-h-0 cursor-pointer"
        onClick={() => setPlaying((p) => !p)}
      >
        <canvas
          ref={canvasRef}
          aria-label={`Product demonstration video for ${product.name}`}
          className="w-full h-full block"
        />

        {/* Top Chapter Switcher */}
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-auto"
        >
          <div className="flex items-center gap-1 bg-slate-950/65 backdrop-blur-xs p-1 rounded-xl border border-white/15">
            {[
              { label: 'Overview', sec: 0 },
              { label: 'Filtration', sec: 5.1 },
              { label: 'Specs', sec: 10.1 },
            ].map((chap, idx) => (
              <button
                key={chap.label}
                type="button"
                onClick={() => {
                  seekTo(chap.sec);
                  setPlaying(true);
                }}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  activeChapter === idx
                    ? 'bg-[#0066E6] text-white'
                    : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                {chap.label}
              </button>
            ))}
          </div>

          <span className="px-2.5 py-1 rounded-lg bg-slate-950/65 text-[11px] font-mono text-sky-200 border border-white/10">
            Product Demo
          </span>
        </div>

        {/* Center Play indicator when paused */}
        {!playing && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-950/25">
            <span className="w-14 h-14 rounded-full bg-[#0066E6] text-white flex items-center justify-center shadow-xl border-2 border-white/40">
              <Play className="w-6 h-6 fill-white ml-0.5" />
            </span>
          </div>
        )}
      </div>

      {/* Bottom Video Controls Bar */}
      <div className="bg-[#06132B] border-t border-white/10 px-3 py-2 flex items-center gap-2.5 text-white shrink-0">
        <button
          type="button"
          onClick={() => setPlaying((p) => !p)}
          aria-label={playing ? 'Pause product video' : 'Play product video'}
          className="w-8 h-8 rounded-lg bg-white/10 hover:bg-[#0066E6] flex items-center justify-center transition-colors shrink-0"
        >
          {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
        </button>

        <button
          type="button"
          onClick={() => {
            seekTo(0);
            setPlaying(true);
          }}
          aria-label="Restart product video"
          className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>

        <input
          type="range"
          min={0}
          max={TOTAL_DURATION_SEC}
          step={0.1}
          value={elapsedSec}
          aria-label="Video playback timeline"
          onChange={(e) => seekTo(parseFloat(e.target.value))}
          className="flex-1 h-1.5 accent-[#38BDF8] cursor-pointer"
        />

        <span className="text-[11px] font-mono tabular-nums text-sky-200 whitespace-nowrap shrink-0">
          {formatSec(elapsedSec)} / {formatSec(TOTAL_DURATION_SEC)}
        </span>
      </div>
    </div>
  );
};
