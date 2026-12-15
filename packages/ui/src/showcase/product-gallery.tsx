"use client";

import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";

import { cn } from "../cn";
import { toFaDigits } from "@kmodern/contracts";
import { ShimmerImage } from "../components/shimmer-image";

/* Zoom affordance — one glyph, reused by the stage chip and the caption action. */
function ZoomGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden>
      <circle cx="8" cy="8" r="5.25" stroke="currentColor" strokeWidth="1.6" />
      <path d="M12 12l4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M8 5.5v5M5.5 8h5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

/* Every number is its own flex child: bidi would otherwise reorder a bare
   "۴ / ۱" string and the counter would read backwards on the RTL start edge. */
/* A slash between two Persian numerals is a bidi trap: digits run LTR inside an
   RTL line, so "۲ / ۴" renders as "۴ / ۲" and reads as "frame 4 of 2". A Persian
   word cannot be reordered under the reader. */
function FrameCounter({ index, count, className }: { index: number; count: number; className?: string }) {
  return (
    <span className={cn("flex items-center gap-1 tabular-nums", className)}>
      <span>{toFaDigits(index + 1)}</span>
      <span aria-hidden className="opacity-50">از</span>
      <span>{toFaDigits(count)}</span>
    </span>
  );
}

/* Hard ceiling for wheel/pinch zoom in the lightbox; click toggles to 2.5x. */
const MAX_ZOOM_SCALE = 4;

/*
 * ProductGallery — a square white stage (the aspect the catalog product shots
 * are authored at) on a hairline card, width-capped so it can never outgrow the
 * media column or leave a void beside it. Three deliberate cases: no image →
 * a framed photo-glyph placeholder; one image → the shot alone with a caption
 * action, no rail and no "۱ از ۱" chip; several → the shot plus a thumbnail
 * tab rail and a frame counter. The zoom affordance opens a fullscreen
 * lightbox: RTL-mirrored arrows and arrow keys, click/wheel/pinch zoom
 * anchored at the pointer with drag-to-pan while zoomed, Esc/backdrop
 * close, Persian counter.
 */
export function ProductGallery({ images, alt, initialImage, initialIndex, className }: {
  images: string[];
  alt: string;
  initialImage?: string;
  initialIndex?: number;
  className?: string;
}) {
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  // Transform transitions animate click/keyboard zooms and resets, but must
  // stay off during direct manipulation (drag, pinch, wheel) or the image
  // chases the pointer a frame behind.
  const [smoothZoom, setSmoothZoom] = useState(true);
  const stageRef = useRef<HTMLDivElement>(null);
  const transformRef = useRef({ scale: 1, x: 0, y: 0 });
  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const panRef = useRef<{ id: number; startX: number; startY: number; baseX: number; baseY: number } | null>(null);
  const pinchRef = useRef<{ dist: number } | null>(null);
  const suppressClickRef = useRef(false);
  const suppressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // A touch gesture ends with a synthesized click at the release point.
  // When the gesture was consumed here (tap to open/zoom, swipe to step),
  // that click must not also fire — on the stage button it would re-open
  // or toggle zoom a second time, and right after opening it lands on the
  // just-mounted lightbox image and zooms it anchored at the *stage* tap
  // (the cropped, off-center "default" view). Arm the suppressor and
  // auto-clear it so a click that never comes cannot eat a later real one.
  const suppressNextClick = useCallback(() => {
    suppressClickRef.current = true;
    if (suppressTimerRef.current) clearTimeout(suppressTimerRef.current);
    suppressTimerRef.current = setTimeout(() => { suppressClickRef.current = false; }, 700);
  }, []);
  const galleryId = useId().replace(/:/g, "");
  const panelId = `${galleryId}-panel`;
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const tabListRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const hasMountedRef = useRef(false);
  const touchStartRef = useRef<{ x: number; y: number; time: number } | null>(null);

  // Re-sync when the selected variant changes (its shot becomes the stage if present);
  // Never cycle through arbitrary angles of a shared shot!
  useEffect(() => {
    if (initialImage) {
      const i = images.indexOf(initialImage);
      if (i >= 0) {
        setIndex(i);
        return;
      }
    }
    if (typeof initialIndex === "number" && initialIndex >= 0 && initialIndex < images.length) {
      setIndex(initialIndex);
    }
  }, [initialImage, initialIndex, images]);

  const safeIndex = images.length ? Math.min(index, images.length - 1) : 0;
  const count = images.length;

  // Keep the active thumbnail centered in the horizontal strip without scrolling
  // the outer page vertically (and skip on initial mount).
  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }
    const strip = tabListRef.current;
    const tab = tabRefs.current[safeIndex];
    if (!strip || !tab || typeof strip.scrollTo !== "function") return;
    const stripRect = strip.getBoundingClientRect();
    const tabRect = tab.getBoundingClientRect();
    const deltaX = tabRect.left + tabRect.width / 2 - (stripRect.left + stripRect.width / 2);
    if (Math.abs(deltaX) < 1) return;
    strip.scrollTo({
      left: strip.scrollLeft + deltaX,
      behavior: "smooth",
    });
  }, [safeIndex]);

  /* Zoom geometry lives here, anchored at the stage centre (0,0): the image
     box is scaled about the centre and then translated, so a point p from
     the centre shows content (p - offset)/scale. Zooming keeps the content
     under the pointer fixed: offset' = p - content * scale'. The offset is
     clamped so the scaled image can never be panned past leaving a void —
     at most half the overflow on each axis (0 at scale 1). transformRef is
     the synchronous mirror the native wheel/pointer handlers read, so a
     burst of wheel ticks never races stale state. */
  const applyTransform = useCallback((nextScale: number, nextX: number, nextY: number, smooth: boolean) => {
    const s = Math.min(MAX_ZOOM_SCALE, Math.max(1, nextScale));
    let x = nextX;
    let y = nextY;
    const rect = stageRef.current?.getBoundingClientRect();
    if (rect) {
      const maxX = Math.max(0, (rect.width * s - rect.width) / 2);
      const maxY = Math.max(0, (rect.height * s - rect.height) / 2);
      x = Math.min(maxX, Math.max(-maxX, x));
      y = Math.min(maxY, Math.max(-maxY, y));
    }
    if (s === 1) { x = 0; y = 0; }
    transformRef.current = { scale: s, x, y };
    setSmoothZoom(smooth);
    setScale(s);
    setOffset({ x, y });
  }, []);

  const zoomAtPoint = useCallback((clientX: number, clientY: number, nextScale: number, smooth: boolean) => {
    const rect = stageRef.current?.getBoundingClientRect();
    const cur = transformRef.current;
    if (!rect) { applyTransform(nextScale, cur.x, cur.y, smooth); return; }
    const px = clientX - (rect.left + rect.width / 2);
    const py = clientY - (rect.top + rect.height / 2);
    const s = Math.min(MAX_ZOOM_SCALE, Math.max(1, nextScale));
    if (s === cur.scale) { applyTransform(s, cur.x, cur.y, smooth); return; }
    const contentX = (px - cur.x) / cur.scale;
    const contentY = (py - cur.y) / cur.scale;
    applyTransform(s, px - contentX * s, py - contentY * s, smooth);
  }, [applyTransform]);

  const resetZoom = useCallback(() => applyTransform(1, 0, 0, true), [applyTransform]);

  const toggleZoomAt = useCallback((clientX: number, clientY: number) => {
    zoomAtPoint(clientX, clientY, transformRef.current.scale > 1 ? 1 : 2.5, true);
  }, [zoomAtPoint]);

  const close = useCallback(() => { setOpen(false); resetZoom(); }, [resetZoom]);
  const step = useCallback(
    (dir: 1 | -1) => { resetZoom(); setIndex((i) => (count ? (i + dir + count) % count : 0)); },
    [count, resetZoom],
  );

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      touchStartRef.current = {
        x: e.touches[0].clientX,
        y: e.touches[0].clientY,
        time: Date.now(),
      };
    }
  };

  const handleTouchEnd = (e: React.TouchEvent, onShortTap?: (point: { x: number; y: number }) => void) => {
    if (!touchStartRef.current) return;
    const start = touchStartRef.current;
    touchStartRef.current = null;
    const touch = e.changedTouches[0];
    if (!touch) return;
    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;
    const deltaTime = Date.now() - start.time;

    // Horizontal swipe: threshold 35px, horizontal dominance. While zoomed
    // the drag belongs to panning (pointer handlers above), not navigation.
    if (transformRef.current.scale <= 1 && Math.abs(deltaX) > 35 && Math.abs(deltaX) > Math.abs(deltaY) * 1.2) {
      if (count > 1) {
        // Persian RTL: Swipe left (deltaX < 0) advances to next image (step(1))
        // Swipe right (deltaX > 0) goes back to previous image (step(-1))
        suppressNextClick();
        step(deltaX < 0 ? 1 : -1);
      }
    } else if (Math.abs(deltaX) < 10 && Math.abs(deltaY) < 10 && deltaTime < 350) {
      suppressNextClick();
      onShortTap?.({ x: touch.clientX, y: touch.clientY });
    }
  };

  /* Pan + pinch through Pointer Events (mouse and touch alike), active only
     while zoomed: at scale 1 the stage keeps its tap/swipe behavior. The
     pinch is incremental — each move zooms by the distance ratio since the
     previous move, anchored at the current midpoint — so no start snapshot
     can go stale mid-gesture. */
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (transformRef.current.scale <= 1) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setSmoothZoom(false);
    if (pointersRef.current.size === 1) {
      panRef.current = {
        id: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        baseX: transformRef.current.x,
        baseY: transformRef.current.y,
      };
    } else if (pointersRef.current.size === 2) {
      panRef.current = null;
      const [a, b] = [...pointersRef.current.values()];
      pinchRef.current = { dist: Math.hypot(a.x - b.x, a.y - b.y) };
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinchRef.current && pointersRef.current.size === 2) {
      const [a, b] = [...pointersRef.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (dist > 0 && pinchRef.current.dist > 0) {
        zoomAtPoint((a.x + b.x) / 2, (a.y + b.y) / 2, transformRef.current.scale * (dist / pinchRef.current.dist), false);
      }
      pinchRef.current = { dist };
      suppressClickRef.current = true;
      return;
    }
    const pan = panRef.current;
    if (pan && e.pointerId === pan.id) {
      const dx = e.clientX - pan.startX;
      const dy = e.clientY - pan.startY;
      if (Math.abs(dx) + Math.abs(dy) > 6) suppressClickRef.current = true;
      applyTransform(transformRef.current.scale, pan.baseX + dx, pan.baseY + dy, false);
    }
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (panRef.current?.id === e.pointerId) panRef.current = null;
    if (pointersRef.current.size < 2) pinchRef.current = null;
    // One finger left after a pinch: re-anchor the pan at the current
    // transform so the remaining finger continues without a jump.
    if (pointersRef.current.size === 1) {
      const [id, pt] = [...pointersRef.current.entries()][0];
      panRef.current = { id, startX: pt.x, startY: pt.y, baseX: transformRef.current.x, baseY: transformRef.current.y };
    }
    // A release with no following click (drag ended off-window) must not
    // leave the suppressor armed for the next genuine click.
    if (suppressClickRef.current) suppressNextClick();
  };

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, tabIndex: number) => {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      const direction = event.key === "ArrowLeft" ? 1 : -1;
      const nextIndex = (tabIndex + direction + count) % count;
      setIndex(nextIndex);
      tabRefs.current[nextIndex]?.focus();
      return;
    }
    if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      const nextIndex = event.key === "Home" ? 0 : count - 1;
      setIndex(nextIndex);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusFrame = window.requestAnimationFrame(() => closeButtonRef.current?.focus());
    return () => {
      window.cancelAnimationFrame(focusFrame);
      document.body.style.overflow = previousOverflow;
      previousFocusRef.current?.focus();
      previousFocusRef.current = null;
    };
  }, [open]);

  // Wheel zoom (a trackpad pinch arrives as wheel too): native non-passive
  // listener, because React's synthetic wheel listener at the root is
  // passive and cannot preventDefault the browser's own page zoom.
  useEffect(() => {
    if (!open) return;
    const el = stageRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const factor = Math.exp(-e.deltaY * 0.0015);
      zoomAtPoint(e.clientX, e.clientY, transformRef.current.scale * factor, false);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [open, zoomAtPoint]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
        return;
      }
      if (event.key === "+" || event.key === "=" || event.key === "-") {
        const rect = stageRef.current?.getBoundingClientRect();
        if (!rect) return;
        event.preventDefault();
        const factor = event.key === "-" ? 1 / 1.4 : 1.4;
        zoomAtPoint(rect.left + rect.width / 2, rect.top + rect.height / 2, transformRef.current.scale * factor, true);
        return;
      }
      // RTL: ArrowLeft advances (next), ArrowRight goes back
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        step(1);
        return;
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        step(-1);
        return;
      }
      if (event.key !== "Tab") return;

      const focusable = Array.from(
        dialogRef.current?.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      );
      if (focusable.length === 0) {
        event.preventDefault();
        dialogRef.current?.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!dialogRef.current?.contains(document.activeElement)) {
        event.preventDefault();
        first.focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close, step, zoomAtPoint]);

  if (count === 0) {
    return (
      <div className={cn("product-gallery", className)}>
        <div className="mx-auto w-full max-w-[560px] rounded-card bg-canvas p-3 shadow-sm ring-1 ring-plaster sm:p-4">
          <div className="flex aspect-square flex-col items-center justify-center gap-3 rounded-card bg-plaster/70 px-6 text-center">
            <svg width="44" height="44" viewBox="0 0 48 48" fill="none" aria-hidden className="text-ash">
              <rect x="7.5" y="13.5" width="33" height="27" rx="4" stroke="currentColor" strokeWidth="1.6" />
              <path d="M17 13.5 19.8 9h8.4L31 13.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              <circle cx="24" cy="27.5" r="6.5" stroke="currentColor" strokeWidth="1.6" />
              <path d="M33.5 19.8h.01" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
            <p className="max-w-[24ch] text-sm leading-6 text-ash">تصویری برای این محصول ثبت نشده است</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={cn("product-gallery flex flex-col gap-4", className)}>
      <div
        id={panelId}
        role={count > 1 ? "tabpanel" : undefined}
        aria-labelledby={count > 1 ? `${galleryId}-tab-${safeIndex}` : undefined}
        className="min-w-0"
      >
        <div className="mx-auto w-full max-w-[560px] overflow-hidden rounded-card bg-canvas shadow-sm ring-1 ring-plaster">
          {/* The whole stage is the zoom control and supports touch swipe:
              swipe left/right advances/rewinds in RTL, while tap opens lightbox. */}
          <div
            className="group relative block aspect-square w-full select-none"
            onTouchStart={handleTouchStart}
            onTouchEnd={(e) => handleTouchEnd(e, () => setOpen(true))}
          >
            <button
              type="button"
              onClick={() => {
                if (suppressClickRef.current) { suppressClickRef.current = false; return; }
                setOpen(true);
              }}
              aria-label="مشاهده تصویر بزرگتر"
              className="relative block h-full w-full cursor-zoom-in focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-flame-700"
            >
              <ShimmerImage
                key={safeIndex}
                src={images[safeIndex]}
                alt={alt}
                fill
                priority
                loading="eager"
                sizes="(max-width: 640px) 92vw, 560px"
                className="object-contain p-2 transition-all duration-300 group-hover:scale-[1.03] motion-reduce:transform-none sm:p-3"
              />
              {count > 1 && (
                <FrameCounter
                  index={safeIndex}
                  count={count}
                  className="pointer-events-none absolute bottom-4 end-4 rounded-card bg-plaster px-2.5 py-1 text-xs font-semibold text-graphite"
                />
              )}
              {count > 1 && (
                <span
                  aria-hidden
                  className="pointer-events-none absolute bottom-3 start-3 flex size-11 items-center justify-center rounded-pill bg-plaster text-ink transition group-hover:bg-fog"
                >
                  <ZoomGlyph />
                </span>
              )}
            </button>
          </div>
        </div>

        {/* A lone shot needs no counter and no chip row — the caption action is
            the whole secondary layer, centred under the stage. */}
        {count === 1 && (
          <div className="mt-3 flex justify-center">
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="inline-flex min-h-11 items-center gap-2 rounded-card bg-canvas px-4 py-2.5 text-sm font-semibold text-ink shadow-sm ring-1 ring-plaster transition hover:bg-plaster focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-flame-700"
            >
              <ZoomGlyph />
              مشاهده تصویر بزرگتر
            </button>
          </div>
        )}
      </div>

      {/* RTL filmstrip under the stage: the first frame sits on the start edge
          (the right), so the rail grows away from it as images are added.
          Extra spacing placed here so it sits comfortably beneath the main stage. */}
      {count > 1 && (
        <div className="mx-auto mt-4 w-full max-w-[560px] sm:mt-6">
          <div
            ref={tabListRef}
            role="tablist"
            aria-label="تصاویر محصول"
            aria-orientation="horizontal"
            className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1"
          >
            {images.map((src, i) => {
              const active = i === safeIndex;
              return (
                <button
                  key={`${src}-${i}`}
                  ref={(node) => { tabRefs.current[i] = node; }}
                  id={`${galleryId}-tab-${i}`}
                  type="button"
                  role="tab"
                  aria-controls={panelId}
                  aria-label={`${alt}، نمایش تصویر ${toFaDigits(i + 1)} از ${toFaDigits(count)}`}
                  aria-selected={active}
                  tabIndex={active ? 0 : -1}
                  onClick={() => { setIndex(i); resetZoom(); }}
                  onKeyDown={(event) => handleTabKeyDown(event, i)}
                  className={cn(
                    "relative size-20 shrink-0 overflow-hidden rounded-card border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-flame-700 sm:size-28",
                    active ? "border-flame-700 ring-2 ring-flame-200" : "border-plaster hover:border-fog",
                  )}
                >
                  <ShimmerImage src={src} alt="" fill sizes="(max-width: 640px) 80px, 112px" className="object-contain p-1" />
                  {/* shape cue beside the hue: the active frame is also marked,
                      so it survives a colour-blind or washed-out read */}
                  {active && <span aria-hidden className="absolute inset-x-2 bottom-1.5 h-1 rounded-full bg-flame-700" />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {open && createPortal(
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-label={`گالری تصاویر ${alt}`}
          tabIndex={-1}
          onClick={close}
          className="fixed inset-0 z-[100] flex flex-col bg-canvas lightbox-animate-in"
        >
          {/* header: counter + close */}
          <div className="flex items-center justify-between px-5 py-4 text-ink">
            <FrameCounter index={safeIndex} count={count} className="text-sm text-ash" />
            <button
              ref={closeButtonRef}
              type="button"
              onClick={close}
              aria-label="بستن"
              className="flex size-10 items-center justify-center rounded-pill bg-plaster text-ink transition hover:bg-fog"
            >
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden>
                <path d="M2 2l14 14M16 2L2 16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
          </div>

          {/* stage with swipe gesture support */}
          <div className="relative flex min-w-0 flex-1 items-center justify-between gap-2 px-2 pb-6 sm:px-6">
            {/* RTL: "previous" is the start-edge (right) control, so its chevron
                points back toward the right; "next" mirrors it on the left. */}
            {count > 1 && (
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); step(-1); }}
                aria-label="تصویر قبلی"
                className="absolute start-2 top-1/2 z-10 flex size-11 shrink-0 -translate-y-1/2 items-center justify-center rounded-pill bg-plaster/90 text-ink shadow-sm backdrop-blur transition hover:bg-fog sm:static sm:start-auto sm:translate-y-0"
              >
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden>
                  <path d="M8 4l6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            )}
            <div
              ref={stageRef}
              className={cn("relative h-full w-full min-w-0 flex-1 select-none", scale > 1 && "touch-none")}
              // Pointer capture during a pan retargets the release click to
              // this wrapper, ahead of the button below: swallow post-drag
              // clicks here (and toggle zoom for captured plain clicks) so
              // the event never reaches the dialog's backdrop-close handler.
              onClick={(e) => {
                if (suppressClickRef.current) {
                  suppressClickRef.current = false;
                  e.stopPropagation();
                  return;
                }
                if (transformRef.current.scale > 1) {
                  e.stopPropagation();
                  toggleZoomAt(e.clientX, e.clientY);
                }
              }}
              onTouchStart={handleTouchStart}
              onTouchEnd={(e) => handleTouchEnd(e, (point) => toggleZoomAt(point.x, point.y))}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerEnd}
              onPointerCancel={handlePointerEnd}
              onDragStart={(e) => e.preventDefault()}
            >
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  if (suppressClickRef.current) { suppressClickRef.current = false; return; }
                  toggleZoomAt(event.clientX, event.clientY);
                }}
                aria-label={scale > 1 ? "کوچک‌نمایی تصویر" : "بزرگ‌نمایی تصویر"}
                aria-pressed={scale > 1}
                className={cn(
                  "relative h-full w-full min-w-0 flex-1 overflow-hidden text-start",
                  scale > 1 ? "cursor-grab active:cursor-grabbing" : "cursor-zoom-in",
                )}
              >
                <div
                  className={cn(
                    "absolute inset-0 will-change-transform",
                    smoothZoom && "transition-transform duration-300 motion-reduce:transition-none",
                  )}
                  style={{ transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${scale})` }}
                >
                  <ShimmerImage
                    key={safeIndex}
                    src={images[safeIndex]}
                    alt=""
                    fill
                    draggable={false}
                    sizes="100vw"
                    className="object-contain p-2"
                  />
                </div>
              </button>
            </div>
            {count > 1 && (
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); step(1); }}
                aria-label="تصویر بعدی"
                className="absolute end-2 top-1/2 z-10 flex size-11 shrink-0 -translate-y-1/2 items-center justify-center rounded-pill bg-plaster/90 text-ink shadow-sm backdrop-blur transition hover:bg-fog sm:static sm:end-auto sm:translate-y-0"
              >
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden>
                  <path d="M12 4l-6 6 6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            )}
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
