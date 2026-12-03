import { useEffect, useRef, useState } from 'react';
import { SEGMENTS, STATIONS, stationById } from '@/sim/network';
import type { SimSnapshot, Train } from '@/sim/types';

const PAD = 40;

interface Props {
  snap: SimSnapshot;
  selectedTrainId: string | null;
  selectedStationId: string | null;
  onSelectTrain: (id: string | null) => void;
  onSelectStation: (id: string | null) => void;
}

interface HoverInfo {
  x: number;
  y: number;
  label: string;
  sub: string;
}

export function NetworkMap({
  snap,
  selectedTrainId,
  selectedStationId,
  onSelectTrain,
  onSelectStation,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<HoverInfo | null>(null);
  const snapRef = useRef(snap);
  snapRef.current = snap;
  const hoverRef = useRef<HoverInfo | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let raf = 0;

    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      canvas.width = wrap.clientWidth * dpr;
      canvas.height = wrap.clientHeight * dpr;
      canvas.style.width = `${wrap.clientWidth}px`;
      canvas.style.height = `${wrap.clientHeight}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    const lineColorFor = (segId: string): string => {
      if (segId.startsWith('n')) return '#38bdf8';
      if (segId.startsWith('c')) return '#f59e0b';
      return '#34d399';
    };

    const draw = () => {
      const s = snapRef.current;
      const W = wrap.clientWidth;
      const H = wrap.clientHeight;
      const px = (x: number) => PAD + x * (W - PAD * 2);
      const py = (y: number) => PAD + y * (H - PAD * 2);

      ctx.clearRect(0, 0, W, H);

      // background grid
      ctx.strokeStyle = 'rgba(59, 74, 114, 0.15)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx <= 10; gx++) {
        ctx.beginPath();
        ctx.moveTo((gx / 10) * W, 0);
        ctx.lineTo((gx / 10) * W, H);
        ctx.stroke();
      }
      for (let gy = 0; gy <= 10; gy++) {
        ctx.beginPath();
        ctx.moveTo(0, (gy / 10) * H);
        ctx.lineTo(W, (gy / 10) * H);
        ctx.stroke();
      }

      // segments (occupancy tinting)
      for (const seg of SEGMENTS) {
        const from = stationById(seg.fromStation);
        const to = stationById(seg.toStation);
        if (!from || !to) continue;
        const occ = s.segmentOccupancy[seg.id] ?? 0;
        const congested = occ >= seg.capacity;
        ctx.strokeStyle = congested ? 'rgba(239, 68, 68, 0.65)' : lineColorFor(seg.id);
        ctx.globalAlpha = congested ? 1 : occ > 0 ? 0.75 : 0.3;
        ctx.lineWidth = congested ? 3 : 2;
        ctx.beginPath();
        ctx.moveTo(px(from.x), py(from.y));
        ctx.lineTo(px(to.x), py(to.y));
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // signals
      for (const sig of s.signals) {
        const seg = SEGMENTS.find((g) => g.id === sig.segmentId);
        if (!seg) continue;
        const from = stationById(seg.fromStation);
        const to = stationById(seg.toStation);
        if (!from || !to) continue;
        const sx = px(from.x + (to.x - from.x) * sig.position);
        const sy = py(from.y + (to.y - from.y) * sig.position);
        const color = sig.state === 'green' ? '#34d399' : sig.state === 'yellow' ? '#fbbf24' : '#f87171';
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(sx, sy, sig.held ? 4 : 2.6, 0, Math.PI * 2);
        ctx.fill();
        if (sig.state === 'red') {
          ctx.strokeStyle = color;
          ctx.globalAlpha = 0.4;
          ctx.beginPath();
          ctx.arc(sx, sy, 6.5, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
      }

      // trains
      for (const t of s.trains) {
        if (t.status !== 'running' && t.status !== 'dwelling' && t.status !== 'held') continue;
        const from = stationById(t.route[t.legIndex]);
        const to = stationById(t.route[t.legIndex + 1]);
        if (!from || !to) continue;
        const p = Math.min(1, Math.max(0, t.progress));
        const tx = px(from.x + (to.x - from.x) * p);
        const ty = py(from.y + (to.y - from.y) * p);
        const selected = t.id === selectedTrainId;
        const delayed = t.delayS > 300;

        if (selected) {
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(tx, ty, 10, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = delayed ? '#f87171' : t.status === 'held' ? '#fbbf24' : '#e2f2ff';
        ctx.beginPath();
        ctx.arc(tx, ty, selected ? 6 : 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(10, 15, 26, 0.8)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // stations
      for (const st of STATIONS) {
        const x = px(st.x);
        const y = py(st.y);
        const selected = st.id === selectedStationId;
        ctx.fillStyle = st.hub ? '#0ea5e9' : '#243256';
        ctx.strokeStyle = selected ? '#38bdf8' : st.hub ? '#7dd3fc' : '#3a4a72';
        ctx.lineWidth = selected ? 3 : 1.5;
        ctx.beginPath();
        ctx.arc(x, y, st.hub ? 8 : 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'var(--text-300)' as unknown as string;
        ctx.fillStyle = '#b6c2dc';
        ctx.font = `${st.hub ? '600 ' : ''}11px Inter, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(st.name, x, y + (st.hub ? 22 : 18));
      }

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [selectedStationId, selectedTrainId]);

  const findTrainAt = (mx: number, my: number, W: number, H: number): Train | null => {
    const px = (x: number) => PAD + x * (W - PAD * 2);
    const py = (y: number) => PAD + y * (H - PAD * 2);
    let best: Train | null = null;
    let bestD = 14;
    for (const t of snapRef.current.trains) {
      if (t.status !== 'running' && t.status !== 'dwelling' && t.status !== 'held') continue;
      const from = stationById(t.route[t.legIndex]);
      const to = stationById(t.route[t.legIndex + 1]);
      if (!from || !to) continue;
      const p = Math.min(1, Math.max(0, t.progress));
      const tx = px(from.x + (to.x - from.x) * p);
      const ty = py(from.y + (to.y - from.y) * p);
      const d = Math.hypot(mx - tx, my - ty);
      if (d < bestD) {
        bestD = d;
        best = t;
      }
    }
    return best;
  };

  const findStationAt = (mx: number, my: number, W: number, H: number): string | null => {
    const px = (x: number) => PAD + x * (W - PAD * 2);
    const py = (y: number) => PAD + y * (H - PAD * 2);
    for (const st of STATIONS) {
      if (Math.hypot(mx - px(st.x), my - py(st.y)) < 12) return st.id;
    }
    return null;
  };

  const handleMove = (e: React.MouseEvent) => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const train = findTrainAt(mx, my, wrap.clientWidth, wrap.clientHeight);
    if (train) {
      const info = {
        x: mx,
        y: my,
        label: `${train.serviceCode} (${train.id})`,
        sub: `${train.status} · ${Math.round(train.speedKmh)} km/h · delay ${Math.round(train.delayS / 60)} min`,
      };
      hoverRef.current = info;
      setHover(info);
      canvas.style.cursor = 'pointer';
      return;
    }
    const sid = findStationAt(mx, my, wrap.clientWidth, wrap.clientHeight);
    if (sid) {
      const st = stationById(sid)!;
      const info = { x: mx, y: my, label: st.name, sub: `${st.platforms} platforms` };
      hoverRef.current = info;
      setHover(info);
      canvas.style.cursor = 'pointer';
      return;
    }
    hoverRef.current = null;
    setHover(null);
    canvas.style.cursor = 'default';
  };

  const handleClick = (e: React.MouseEvent) => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const rect = canvasRef.current!.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const train = findTrainAt(mx, my, wrap.clientWidth, wrap.clientHeight);
    if (train) {
      onSelectTrain(train.id);
      return;
    }
    const sid = findStationAt(mx, my, wrap.clientWidth, wrap.clientHeight);
    if (sid) {
      onSelectStation(sid);
      return;
    }
    onSelectTrain(null);
    onSelectStation(null);
  };

  return (
    <div ref={wrapRef} className="relative w-full h-full min-h-[420px]">
      <canvas
        ref={canvasRef}
        onMouseMove={handleMove}
        onClick={handleClick}
        className="rounded-xl"
        style={{ background: 'var(--bg-850)' }}
      />
      {hover && (
        <div
          className="absolute pointer-events-none card px-3 py-2 text-xs z-10"
          style={{
            left: Math.min(hover.x + 12, (wrapRef.current?.clientWidth ?? 400) - 190),
            top: hover.y + 12,
          }}
        >
          <div className="font-semibold text-[var(--text-100)]">{hover.label}</div>
          <div className="text-[var(--text-400)] mt-0.5">{hover.sub}</div>
        </div>
      )}
    </div>
  );
}
