"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { RotateCcw, RotateCw, Undo2, X, ZoomIn, ZoomOut } from "lucide-react";

/*
 * Recadrage d'une photo avant envoi : on choisit la zone gardée.
 * - glisser (souris ou doigt) pour déplacer, molette / curseur / pincement pour zoomer ;
 * - rotation par quart de tour ; flèches du clavier pour ajuster, Échap pour annuler.
 * Le résultat est dessiné sur un canvas (JPEG) à la taille de sortie demandée.
 */

type Props = {
  file: File;
  /** Largeur / hauteur de la zone gardée (1 pour une photo de profil, 4/3 pour un produit). */
  aspect: number;
  round?: boolean;
  /** Largeur de l'image produite, en pixels. */
  outputWidth?: number;
  title?: string;
  onCancel: () => void;
  onConfirm: (file: File) => void;
};

const MAX_ZOOM = 5;

export function ImageCropper({ file, aspect, round = false, outputWidth = 1200, title = "Recadrer la photo", onCancel, onConfirm }: Props) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rotation, setRotation] = useState(0); // 0, 90, 180, 270
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [saving, setSaving] = useState(false);
  const frame = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 360, h: 360 / aspect });
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ dist: number; zoom: number } | null>(null);

  // Chargement de l'image choisie.
  useEffect(() => {
    // « alive » : un chargement annulé (démontage, double montage en dev) ne doit rien afficher.
    let alive = true;
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      if (!alive) return;
      if (image.naturalWidth < 100 || image.naturalHeight < 100) setError("Image trop petite (100 × 100 pixels minimum).");
      else setImg(image);
    };
    image.onerror = () => alive && setError("Cette image est illisible ou endommagée.");
    image.src = url;
    return () => {
      alive = false;
      image.onload = image.onerror = null;
      URL.revokeObjectURL(url);
    };
  }, [file]);

  // Taille de la zone de recadrage : s'adapte à l'écran.
  useEffect(() => {
    const measure = () => {
      const max = Math.min(440, window.innerWidth - 64);
      const w = Math.min(max, (window.innerHeight * 0.5) * aspect);
      setSize({ w, h: w / aspect });
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [aspect]);

  const turned = rotation % 180 !== 0;
  const natW = img ? (turned ? img.naturalHeight : img.naturalWidth) : 1;
  const natH = img ? (turned ? img.naturalWidth : img.naturalHeight) : 1;
  // Échelle minimale : l'image couvre toujours toute la zone.
  const base = Math.max(size.w / natW, size.h / natH);
  const scale = base * zoom;

  /** Empêche de faire apparaître du vide autour de l'image. */
  const clamp = useCallback(
    (o: { x: number; y: number }, s = scale) => {
      const mx = Math.max(0, (natW * s - size.w) / 2);
      const my = Math.max(0, (natH * s - size.h) / 2);
      return { x: Math.min(mx, Math.max(-mx, o.x)), y: Math.min(my, Math.max(-my, o.y)) };
    },
    [natW, natH, scale, size.w, size.h],
  );

  const setZoomClamped = (z: number) => {
    const next = Math.min(MAX_ZOOM, Math.max(1, z));
    setZoom(next);
    setOffset((o) => clamp({ x: (o.x * next) / zoom, y: (o.y * next) / zoom }, base * next));
  };

  const rotate = (dir: 1 | -1) => {
    setRotation((r) => (r + (dir === 1 ? 90 : 270)) % 360);
    setOffset({ x: 0, y: 0 });
    setZoom(1);
  };

  const reset = () => {
    setRotation(0);
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  };

  // Clavier : Échap, flèches, + / −.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
      const step = e.shiftKey ? 30 : 8;
      const moves: Record<string, [number, number]> = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
      if (moves[e.key]) {
        e.preventDefault();
        setOffset((o) => clamp({ x: o.x + moves[e.key][0], y: o.y + moves[e.key][1] }));
      }
      if (e.key === "+" || e.key === "=") setZoomClamped(zoom + 0.2);
      if (e.key === "-") setZoomClamped(zoom - 0.2);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Glisser / pincer.
  const onPointerDown = (e: React.PointerEvent) => {
    (e.target as Element).setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), zoom };
      drag.current = null;
    } else {
      drag.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
    }
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch.current && pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      setZoomClamped((pinch.current.zoom * Math.hypot(a.x - b.x, a.y - b.y)) / pinch.current.dist);
    } else if (drag.current) {
      setOffset(clamp({ x: drag.current.ox + e.clientX - drag.current.x, y: drag.current.oy + e.clientY - drag.current.y }));
    }
  };
  const onPointerUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
    if (pointers.current.size === 0) drag.current = null;
  };

  // Molette : zoom (listener non passif pour bloquer le défilement de la page).
  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      setZoomClamped(zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  });

  async function confirm() {
    if (!img) return;
    setSaving(true);
    // Pas d'agrandissement inutile : au plus la résolution réelle de la zone choisie.
    const outW = Math.round(Math.max(200, Math.min(outputWidth, size.w / scale)));
    const outH = Math.round(outW / aspect);
    const k = outW / size.w;

    const canvas = document.createElement("canvas");
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, outW, outH);
    ctx.imageSmoothingQuality = "high";
    ctx.translate(outW / 2 + offset.x * k, outH / 2 + offset.y * k);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.scale(scale * k, scale * k);
    ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.88));
    setSaving(false);
    if (!blob) {
      setError("Impossible de préparer l'image.");
      return;
    }
    onConfirm(new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }));
  }

  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-black/55 p-4" role="dialog" aria-modal="true" aria-label={title} onMouseDown={(e) => e.target === e.currentTarget && onCancel()}>
      <div className="w-full max-w-[520px] rounded-3xl bg-white p-5 shadow-2xl sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
            <p className="text-[13px] text-muted">Glissez pour choisir la zone, zoomez avec la molette ou le curseur.</p>
          </div>
          <button type="button" onClick={onCancel} className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full hover:bg-paper" aria-label="Fermer">
            <X size={18} />
          </button>
        </div>

        {error ? (
          <p className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>
        ) : (
          <div className="grid place-items-center rounded-2xl bg-[#1d2523] p-4">
            <div
              ref={frame}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              className="relative cursor-grab touch-none overflow-hidden select-none active:cursor-grabbing"
              style={{ width: size.w, height: size.h }}
              tabIndex={0}
              aria-label="Zone de recadrage : flèches pour déplacer, + et − pour zoomer"
            >
              {img && (
                // eslint-disable-next-line @next/next/no-img-element -- aperçu local (objet Blob)
                <img
                  src={img.src}
                  alt=""
                  draggable={false}
                  className="pointer-events-none absolute top-1/2 left-1/2 max-w-none origin-center"
                  style={{
                    width: img.naturalWidth,
                    height: img.naturalHeight,
                    transform: `translate(-50%, -50%) translate(${offset.x}px, ${offset.y}px) rotate(${rotation}deg) scale(${scale})`,
                  }}
                />
              )}
              {/* Masque : assombrit hors de la zone gardée (cercle pour un profil) + grille des tiers */}
              <div className={`pointer-events-none absolute inset-0 ring-2 ring-white/90 ring-inset ${round ? "rounded-full shadow-[0_0_0_9999px_rgba(0,0,0,0.5)]" : ""}`} />
              <div className="pointer-events-none absolute inset-0 opacity-40">
                <div className="absolute inset-y-0 left-1/3 w-px bg-white" />
                <div className="absolute inset-y-0 left-2/3 w-px bg-white" />
                <div className="absolute inset-x-0 top-1/3 h-px bg-white" />
                <div className="absolute inset-x-0 top-2/3 h-px bg-white" />
              </div>
              {!img && <div className="absolute inset-0 animate-pulse bg-white/10" />}
            </div>
          </div>
        )}

        {!error && (
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => setZoomClamped(zoom - 0.25)} className="grid size-9 cursor-pointer place-items-center rounded-full border border-line hover:bg-paper" aria-label="Dézoomer">
              <ZoomOut size={16} />
            </button>
            <input
              type="range"
              min={1}
              max={MAX_ZOOM}
              step={0.01}
              value={zoom}
              onChange={(e) => setZoomClamped(Number(e.target.value))}
              className="min-w-0 flex-1 accent-brand"
              aria-label="Zoom"
            />
            <button type="button" onClick={() => setZoomClamped(zoom + 0.25)} className="grid size-9 cursor-pointer place-items-center rounded-full border border-line hover:bg-paper" aria-label="Zoomer">
              <ZoomIn size={16} />
            </button>
            <span className="mx-1 h-6 w-px bg-line" />
            <button type="button" onClick={() => rotate(-1)} className="grid size-9 cursor-pointer place-items-center rounded-full border border-line hover:bg-paper" aria-label="Tourner à gauche">
              <RotateCcw size={16} />
            </button>
            <button type="button" onClick={() => rotate(1)} className="grid size-9 cursor-pointer place-items-center rounded-full border border-line hover:bg-paper" aria-label="Tourner à droite">
              <RotateCw size={16} />
            </button>
            <button type="button" onClick={reset} className="grid size-9 cursor-pointer place-items-center rounded-full border border-line hover:bg-paper" aria-label="Réinitialiser">
              <Undo2 size={16} />
            </button>
          </div>
        )}

        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onCancel} className="btn btn-ghost">
            Annuler
          </button>
          <button type="button" onClick={confirm} disabled={!img || saving || !!error} className="btn btn-primary">
            {saving ? "Préparation…" : "Valider le recadrage"}
          </button>
        </div>
      </div>
    </div>
  );
}
