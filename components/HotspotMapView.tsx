'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { HotspotMap, HotspotSpot, WikiPage } from '@/types/wiki';
import { withBasePath } from '@/lib/assets';
import { useWikiAuth } from '@/lib/auth-context';
import { MediaPickerModal } from './MediaPickerModal';
import {
  ArrowRight,
  Check,
  Image as ImageIcon,
  Layers,
  Lock,
  MapPin,
  Maximize2,
  Minimize2,
  MousePointerClick,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

interface HotspotMapViewProps {
  hotspotMaps?: HotspotMap[];
  hotspotMap: HotspotMap;
  pages: WikiPage[];
  onNavigatePage: (slug: string) => void;
  onSaveMap?: (updatedMap: HotspotMap) => void;
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 4;

export function HotspotMapView({
  hotspotMaps,
  hotspotMap,
  pages,
  onNavigatePage,
  onSaveMap,
}: HotspotMapViewProps) {
  const { permissions } = useWikiAuth();
  const canEditMap = permissions.canManageHotspots && !!onSaveMap;

  const availableMaps = useMemo(
    () => (hotspotMaps && hotspotMaps.length > 0 ? hotspotMaps : [hotspotMap]),
    [hotspotMaps, hotspotMap]
  );

  const [activeMapId, setActiveMapId] = useState<string>(
    availableMaps[0]?.id || hotspotMap.id
  );
  const currentMap = useMemo(
    () =>
      availableMaps.find((m) => m.id === activeMapId) ||
      availableMaps[0] ||
      hotspotMap,
    [availableMaps, activeMapId, hotspotMap]
  );

  const [isEditing, setIsEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(currentMap.title);
  const [draftDescription, setDraftDescription] = useState(currentMap.description);
  const [draftImageUrl, setDraftImageUrl] = useState(currentMap.imageUrl);
  const [draftSpots, setDraftSpots] = useState<HotspotSpot[]>(currentMap.spots);
  const [clickMode, setClickMode] = useState<'select' | 'add' | 'move'>('select');
  const [selectedSpotId, setSelectedSpotId] = useState<string | null>(
    currentMap.spots[0]?.id || null
  );
  const [imagePickerOpen, setImagePickerOpen] = useState(false);

  // Zoom & Pan state
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [wheelZoomEnabled, setWheelZoomEnabled] = useState(false);

  const viewportRef = useRef<HTMLDivElement>(null);
  const mapLayerRef = useRef<HTMLDivElement>(null);
  const panDragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origPanX: number;
    origPanY: number;
    moved: boolean;
  } | null>(null);
  const didPanRecentlyRef = useRef(false);
  const pinchRef = useRef<{
    initialDistance: number;
    initialZoom: number;
  } | null>(null);

  const clampPan = useCallback(
    (nextPan: { x: number; y: number }, targetZoom: number) => {
      if (targetZoom <= 1 || !viewportRef.current) {
        return { x: 0, y: 0 };
      }
      const rect = viewportRef.current.getBoundingClientRect();
      const maxX = Math.max(0, ((targetZoom - 1) * rect.width) / 2);
      const maxY = Math.max(0, ((targetZoom - 1) * rect.height) / 2);
      return {
        x: Math.max(-maxX, Math.min(maxX, nextPan.x)),
        y: Math.max(-maxY, Math.min(maxY, nextPan.y)),
      };
    },
    []
  );

  const applyZoom = useCallback(
    (
      nextZoomRaw: number,
      focalClient?: { clientX: number; clientY: number }
    ) => {
      const nextZoom = Number(
        Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, nextZoomRaw)).toFixed(2)
      );
      if (nextZoom <= 1) {
        setZoom(1);
        setPan({ x: 0, y: 0 });
        return;
      }

      if (focalClient && viewportRef.current) {
        const rect = viewportRef.current.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const offsetX = focalClient.clientX - cx;
        const offsetY = focalClient.clientY - cy;
        const ratio = nextZoom / zoom;
        const nextPan = {
          x: pan.x * ratio + offsetX * (1 - ratio),
          y: pan.y * ratio + offsetY * (1 - ratio),
        };
        setZoom(nextZoom);
        setPan(clampPan(nextPan, nextZoom));
      } else {
        setZoom(nextZoom);
        setPan((prev) => clampPan(prev, nextZoom));
      }
    },
    [clampPan, pan.x, pan.y, zoom]
  );

  const resetZoom = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  useEffect(() => {
    if (!isFullscreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsFullscreen(false);
        setZoom(1);
        setPan({ x: 0, y: 0 });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isFullscreen]);

  const handleSwitchMap = (targetMap: HotspotMap) => {
    setActiveMapId(targetMap.id);
    setIsEditing(false);
    setClickMode('select');
    setDraftTitle(targetMap.title);
    setDraftDescription(targetMap.description);
    setDraftImageUrl(targetMap.imageUrl);
    setDraftSpots(structuredClone(targetMap.spots));
    setSelectedSpotId(targetMap.spots[0]?.id || null);
    resetZoom();
  };

  const activeSpots = isEditing ? draftSpots : currentMap.spots;
  const activeImageUrl = isEditing ? draftImageUrl : currentMap.imageUrl;
  const selectedSpot =
    activeSpots.find((s) => s.id === selectedSpotId) || activeSpots[0] || null;

  const startEditing = () => {
    setDraftTitle(currentMap.title);
    setDraftDescription(currentMap.description);
    setDraftImageUrl(currentMap.imageUrl);
    setDraftSpots(structuredClone(currentMap.spots));
    setClickMode('select');
    setIsEditing(true);
  };

  const cancelEditing = () => {
    setIsEditing(false);
    setClickMode('select');
  };

  const commitEditing = () => {
    if (!onSaveMap) return;
    onSaveMap({
      ...currentMap,
      title: draftTitle.trim() || currentMap.title,
      description: draftDescription.trim(),
      imageUrl: draftImageUrl || currentMap.imageUrl,
      spots: draftSpots,
      updatedAt: new Date().toISOString(),
    });
    setIsEditing(false);
    setClickMode('select');
  };

  const handleMapClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (didPanRecentlyRef.current) {
      didPanRecentlyRef.current = false;
      return;
    }
    if (!isEditing || clickMode === 'select' || !mapLayerRef.current) return;
    if ((e.target as HTMLElement).closest('button[data-pin="true"]')) return;
    if ((e.target as HTMLElement).closest('[data-zoom-control="true"]')) return;

    const rect = mapLayerRef.current.getBoundingClientRect();
    const x = Math.max(
      2,
      Math.min(98, Number((((e.clientX - rect.left) / rect.width) * 100).toFixed(1)))
    );
    const y = Math.max(
      3,
      Math.min(97, Number((((e.clientY - rect.top) / rect.height) * 100).toFixed(1)))
    );

    if (clickMode === 'add') {
      const newSpot: HotspotSpot = {
        id: `spot-${Date.now().toString(36)}`,
        x,
        y,
        label: 'Neuer Schauplatz',
        summary: 'Kurzbeschreibung des neuen Gebiets oder Bauwerks.',
        targetSlug: pages[0]?.slug || 'rodriguez-sanchez',
        kind:
          currentMap.realm === 'underworld'
            ? 'Unterwelt-Sektor'
            : 'Sektor & Schauplatz',
      };
      setDraftSpots((prev) => [...prev, newSpot]);
      setSelectedSpotId(newSpot.id);
      setClickMode('select');
    } else if (clickMode === 'move' && selectedSpot) {
      setDraftSpots((prev) =>
        prev.map((s) => (s.id === selectedSpot.id ? { ...s, x, y } : s))
      );
      setClickMode('select');
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest('[data-zoom-control="true"]')) return;
    if ((e.target as HTMLElement).closest('button[data-pin="true"]')) return;
    if (zoom <= 1) return;

    panDragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origPanX: pan.x,
      origPanY: pan.y,
      moved: false,
    };
    setIsPanning(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!panDragRef.current || panDragRef.current.pointerId !== e.pointerId) return;
    const dx = e.clientX - panDragRef.current.startX;
    const dy = e.clientY - panDragRef.current.startY;
    if (Math.hypot(dx, dy) > 5) {
      panDragRef.current.moved = true;
    }
    setPan(
      clampPan(
        {
          x: panDragRef.current.origPanX + dx,
          y: panDragRef.current.origPanY + dy,
        },
        zoom
      )
    );
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!panDragRef.current || panDragRef.current.pointerId !== e.pointerId) return;
    didPanRecentlyRef.current = panDragRef.current.moved;
    panDragRef.current = null;
    setIsPanning(false);
  };

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      const canWheelZoom =
        isFullscreen || wheelZoomEnabled || e.ctrlKey || e.metaKey;
      if (!canWheelZoom) return;
      e.preventDefault();
      e.stopPropagation();
      const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
      applyZoom(zoom * factor, { clientX: e.clientX, clientY: e.clientY });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [applyZoom, isFullscreen, wheelZoomEnabled, zoom]);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchRef.current = {
        initialDistance: Math.hypot(dx, dy),
        initialZoom: zoom,
      };
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && pinchRef.current) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      if (pinchRef.current.initialDistance > 0) {
        const scaleRatio = dist / pinchRef.current.initialDistance;
        const midX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
        const midY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
        applyZoom(pinchRef.current.initialZoom * scaleRatio, {
          clientX: midX,
          clientY: midY,
        });
      }
    }
  };

  const handleTouchEnd = () => {
    pinchRef.current = null;
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isEditing && clickMode !== 'select') return;
    if ((e.target as HTMLElement).closest('button[data-pin="true"]')) return;
    if ((e.target as HTMLElement).closest('[data-zoom-control="true"]')) return;
    if (zoom >= 2.5) {
      resetZoom();
    } else {
      applyZoom(zoom === 1 ? 2 : Math.min(MAX_ZOOM, zoom + 1), {
        clientX: e.clientX,
        clientY: e.clientY,
      });
    }
  };

  const updateSelectedSpot = (patch: Partial<HotspotSpot>) => {
    if (!selectedSpot) return;
    setDraftSpots((prev) =>
      prev.map((s) => (s.id === selectedSpot.id ? { ...s, ...patch } : s))
    );
  };

  const deleteSelectedSpot = () => {
    if (!selectedSpot) return;
    const remaining = draftSpots.filter((s) => s.id !== selectedSpot.id);
    setDraftSpots(remaining);
    setSelectedSpotId(remaining[0]?.id || null);
  };

  const renderMapViewport = (inFullscreenModal: boolean) => (
    <div
      ref={viewportRef}
      onClick={handleMapClick}
      onDoubleClick={handleDoubleClick}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      className={`relative overflow-hidden rounded-xl bg-[#0A0908] select-none overscroll-contain ${
        inFullscreenModal ? 'h-full w-full' : 'aspect-[16/9] w-full'
      } ${
        isEditing && clickMode !== 'select'
          ? 'border border-[#4AB91E] cursor-crosshair'
          : zoom > 1
          ? isPanning
            ? 'aap-shadow-inset cursor-grabbing touch-none'
            : 'aap-shadow-inset cursor-grab touch-none'
          : 'aap-shadow-inset'
      }`}
    >
      {/* Transformed Map + Pin Layer */}
      <div
        ref={mapLayerRef}
        style={{
          transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
          transformOrigin: 'center center',
          transition: isPanning ? 'none' : 'transform 160ms ease-out',
        }}
        className="relative h-full w-full"
      >
        <img
          src={withBasePath(activeImageUrl)}
          alt={currentMap.title}
          referrerPolicy="no-referrer"
          className="h-full w-full object-contain sm:object-cover select-none"
          draggable={false}
        />

        {activeSpots.map((spot, index) => {
          const isSelected = selectedSpot?.id === spot.id;
          return (
            <button
              key={spot.id}
              data-pin="true"
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setSelectedSpotId(spot.id);
                setClickMode('select');
              }}
              style={{
                left: `${spot.x}%`,
                top: `${spot.y}%`,
                transform: `translate(-50%, -50%) scale(${1 / zoom})`,
              }}
              className={`group absolute transition-transform duration-150 cursor-pointer ${
                isSelected ? 'z-20' : 'z-10'
              }`}
              aria-label={spot.label}
            >
              <span
                className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold tabular-nums shadow-md ring-1 ring-black/70 transition-transform ${
                  isSelected
                    ? 'aap-gradient-bg border border-[#4AB91E] text-white scale-115'
                    : 'aap-shadow-control bg-[#0A0908]/95 text-[#F2EDE8] group-hover:scale-115 group-hover:bg-[#C4170A]'
                }`}
              >
                {index + 1}
              </span>
              <span className="aap-shadow-control pointer-events-none absolute top-full left-1/2 mt-1 -translate-x-1/2 rounded bg-[#0A0908]/95 px-1.5 py-[1px] text-[10px] font-medium leading-tight whitespace-nowrap text-[#F2EDE8]">
                {spot.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Floating Zoom & Fullscreen Controls */}
      <div
        data-zoom-control="true"
        className="aap-shadow-panel absolute top-3 right-3 z-30 flex items-center gap-1 rounded-xl bg-[#0A0908]/92 p-1 backdrop-blur-md"
      >
        <button
          type="button"
          onClick={() => applyZoom(zoom - 0.5)}
          disabled={zoom <= MIN_ZOOM}
          title="Herauszoomen"
          aria-label="Herauszoomen"
          className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#F2EDE8] hover:bg-white/10 disabled:opacity-35 cursor-pointer"
        >
          <ZoomOut className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={resetZoom}
          title="Zoom zurücksetzen (100%)"
          className="min-w-[44px] rounded-lg px-1.5 py-1 text-center font-mono text-[11px] font-semibold text-[#5CD62E] hover:bg-white/10 tabular-nums cursor-pointer"
        >
          {Math.round(zoom * 100)}%
        </button>

        <button
          type="button"
          onClick={() => applyZoom(zoom + 0.5)}
          disabled={zoom >= MAX_ZOOM}
          title="Hineinzoomen"
          aria-label="Hineinzoomen"
          className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#F2EDE8] hover:bg-white/10 disabled:opacity-35 cursor-pointer"
        >
          <ZoomIn className="h-3.5 w-3.5" />
        </button>

        {(zoom > 1 || pan.x !== 0 || pan.y !== 0) && (
          <button
            type="button"
            onClick={resetZoom}
            title="Ansicht zurücksetzen"
            aria-label="Ansicht zurücksetzen"
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#F0715E] hover:bg-white/10 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        )}

        {!inFullscreenModal && (
          <button
            type="button"
            onClick={() => setWheelZoomEnabled((v) => !v)}
            title={
              wheelZoomEnabled
                ? 'Mausrad-Lock aktiv: Scrollen zoomt nur die Karte (Klicken zum Deaktivieren)'
                : 'Mausrad-Zoom & Seiten-Scroll-Lock aktivieren (sonst Strg + Mausrad)'
            }
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-semibold cursor-pointer ${
              wheelZoomEnabled
                ? 'bg-[#4AB91E]/25 text-[#5CD62E] ring-1 ring-[#4AB91E]/60'
                : 'text-[#F2EDE8]/65 hover:bg-white/10 hover:text-white'
            }`}
          >
            {wheelZoomEnabled ? (
              <Lock className="h-3 w-3" />
            ) : (
              <MousePointerClick className="h-3 w-3" />
            )}
            <span>{wheelZoomEnabled ? 'Mausrad-Lock' : 'Mausrad'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            if (inFullscreenModal) {
              setIsFullscreen(false);
              resetZoom();
            } else {
              setIsFullscreen(true);
            }
          }}
          title={inFullscreenModal ? 'Vollbild schließen' : 'Karte vergrößern'}
          aria-label={inFullscreenModal ? 'Vollbild schließen' : 'Karte vergrößern'}
          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border-l border-white/10 text-[#F2EDE8] hover:bg-white/10 cursor-pointer"
        >
          {inFullscreenModal ? (
            <Minimize2 className="h-3.5 w-3.5" />
          ) : (
            <Maximize2 className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      {/* Bottom Hint Pill */}
      <div
        data-zoom-control="true"
        className="pointer-events-none absolute bottom-2.5 left-3 z-20 rounded-lg bg-[#0A0908]/80 px-2.5 py-1 text-[10px] text-[#F2EDE8]/65 backdrop-blur-sm"
      >
        {zoom > 1
          ? wheelZoomEnabled
            ? 'Ziehen zum Verschieben · Mausrad-Lock aktiv · Doppelklick zum Zurücksetzen'
            : 'Ziehen zum Verschieben · Doppelklick zum Zurücksetzen'
          : inFullscreenModal
          ? 'Mausrad-Lock aktiv · Mausrad oder Doppelklick zum Zoomen'
          : wheelZoomEnabled
          ? 'Mausrad-Lock aktiv · Scrollen zoomt nur die Karte'
          : 'Doppelklick, Buttons oder Strg + Mausrad zum Zoomen'}
      </div>
    </div>
  );

  return (
    <section className="aap-top-accent aap-shadow-panel overflow-hidden rounded-2xl bg-[#131110]">
      {/* Header + Right-Side Realm Switch (Oberwelt / Unterwelt) */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/80 bg-[#0A0908]/45 px-4 py-3">
        <div className="min-w-0 flex-1">
          {isEditing ? (
            <div className="space-y-1.5 max-w-xl">
              <input
                type="text"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                className="aap-shadow-inset w-full rounded-lg bg-[#131110] px-3 py-1 font-display text-lg font-semibold text-[#F2EDE8]"
              />
              <input
                type="text"
                value={draftDescription}
                onChange={(e) => setDraftDescription(e.target.value)}
                placeholder="Kartenbeschreibung..."
                className="aap-shadow-inset w-full rounded-lg bg-[#131110] px-3 py-1 text-xs text-[#F2EDE8]/75"
              />
            </div>
          ) : (
            <>
              <h3 className="font-display text-xl font-semibold text-[#F2EDE8]">
                {currentMap.title}
              </h3>
              {currentMap.description && (
                <p className="mt-0.5 text-xs text-[#F2EDE8]/60">
                  {currentMap.description}
                </p>
              )}
            </>
          )}
        </div>

        {/* Right Side Controls & Oberwelt / Unterwelt Switch */}
        <div className="flex flex-wrap items-center justify-end gap-2.5">
          {availableMaps.length > 1 && (
            <div
              role="tablist"
              aria-label="Welt-Ebene umschalten"
              className="aap-shadow-inset flex items-center gap-1 rounded-xl bg-[#0A0908] p-1"
            >
              {availableMaps.map((m) => {
                const active = m.id === currentMap.id;
                const label =
                  m.realm === 'underworld'
                    ? 'Unterwelt'
                    : m.realm === 'overworld'
                    ? 'Oberwelt'
                    : m.title;
                return (
                  <button
                    key={m.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleSwitchMap(m)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      active
                        ? 'aap-gradient-bg text-white shadow'
                        : 'text-[#F2EDE8]/65 hover:text-[#F2EDE8]'
                    }`}
                  >
                    <Layers className="h-3.5 w-3.5" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          )}

          <span className="text-xs font-semibold text-[#5CD62E] tabular-nums">
            {activeSpots.length} Schauplätze
          </span>

          {canEditMap && !isEditing && (
            <button
              type="button"
              onClick={startEditing}
              className="aap-shadow-control inline-flex items-center gap-1.5 rounded-full bg-[#0A0908] px-3.5 py-1.5 text-xs font-medium text-[#5CD62E] hover:border-[#4AB91E] whitespace-nowrap cursor-pointer"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>Ebene bearbeiten</span>
            </button>
          )}

          {isEditing && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setImagePickerOpen(true)}
                className="aap-shadow-control inline-flex items-center gap-1 rounded-full bg-[#0A0908] px-3 py-1.5 text-xs font-medium text-[#F2EDE8] hover:border-[#4AB91E] cursor-pointer"
              >
                <ImageIcon className="h-3.5 w-3.5 text-[#5CD62E]" />
                <span>Kartenbild ändern</span>
              </button>
              <button
                type="button"
                onClick={() => setClickMode((m) => (m === 'add' ? 'select' : 'add'))}
                className={`aap-shadow-control inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer ${
                  clickMode === 'add'
                    ? 'aap-gradient-bg border-transparent text-white'
                    : 'bg-[#0A0908] text-[#F2EDE8] hover:border-[#4AB91E]'
                }`}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Neuer Pin</span>
              </button>
              <button
                type="button"
                onClick={cancelEditing}
                className="aap-shadow-control inline-flex items-center gap-1 rounded-full bg-[#0A0908] px-3 py-1.5 text-xs font-medium text-[#F2EDE8]/75 hover:text-white cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
                <span>Abbrechen</span>
              </button>
              <button
                type="button"
                onClick={commitEditing}
                className="aap-gradient-bg aap-shadow-control inline-flex items-center gap-1 rounded-full px-4 py-1.5 text-xs font-semibold text-white cursor-pointer"
              >
                <Check className="h-3.5 w-3.5" />
                <span>Speichern</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Main Split */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] xl:grid-cols-[1fr_300px]">
        <div className="p-2 sm:p-3">
          {isEditing && clickMode !== 'select' && (
            <p className="mb-2 text-xs font-medium text-[#5CD62E]">
              {clickMode === 'add'
                ? 'Klicke jetzt auf die Karte, um einen neuen Pin zu setzen (auch im Zoom möglich).'
                : 'Klicke auf die Karte, um den ausgewählten Pin hierhin zu verschieben.'}
            </p>
          )}
          {!isFullscreen && renderMapViewport(false)}
          {isFullscreen && (
            <div className="aap-shadow-inset flex aspect-[16/9] w-full items-center justify-center rounded-xl bg-[#0A0908] text-xs text-[#F2EDE8]/55">
              Karte wird im Vollbild angezeigt...
            </div>
          )}
        </div>

        {/* Right Info / Edit Panel */}
        <div className="flex flex-col justify-between border-t border-black/80 bg-[#0A0908]/60 p-4 lg:border-t-0 lg:border-l">
          {isEditing && selectedSpot ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#5CD62E] uppercase tracking-wider">
                  Pin bearbeiten
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setClickMode((m) => (m === 'move' ? 'select' : 'move'))
                    }
                    className={`aap-shadow-control rounded-lg px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                      clickMode === 'move'
                        ? 'border-[#4AB91E] bg-[#4AB91E]/20 text-[#5CD62E]'
                        : 'bg-[#131110] text-[#F2EDE8]/75'
                    }`}
                  >
                    {clickMode === 'move' ? 'Klicke auf Karte...' : 'Position ändern'}
                  </button>
                  <button
                    type="button"
                    onClick={deleteSelectedSpot}
                    title="Pin löschen"
                    className="rounded-lg border border-[#C4170A]/40 p-1.5 text-[#F0715E] hover:bg-[#C4170A] hover:text-white cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] text-[#F2EDE8]/60">
                  Bezeichnung
                </label>
                <input
                  type="text"
                  value={selectedSpot.label}
                  onChange={(e) => updateSelectedSpot({ label: e.target.value })}
                  className="aap-shadow-inset w-full rounded-lg bg-[#131110] px-3 py-1.5 text-xs text-[#F2EDE8]"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] text-[#F2EDE8]/60">
                  Typ / Kategorie
                </label>
                <input
                  type="text"
                  value={selectedSpot.kind}
                  onChange={(e) => updateSelectedSpot({ kind: e.target.value })}
                  className="aap-shadow-inset w-full rounded-lg bg-[#131110] px-3 py-1.5 text-xs text-[#F2EDE8]"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] text-[#F2EDE8]/60">
                  Kurzbeschreibung
                </label>
                <textarea
                  rows={3}
                  value={selectedSpot.summary}
                  onChange={(e) => updateSelectedSpot({ summary: e.target.value })}
                  className="aap-shadow-inset w-full rounded-lg bg-[#131110] px-3 py-1.5 text-xs text-[#F2EDE8]"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] text-[#F2EDE8]/60">
                  Verknüpfter Wiki-Artikel
                </label>
                <select
                  value={selectedSpot.targetSlug}
                  onChange={(e) => updateSelectedSpot({ targetSlug: e.target.value })}
                  className="aap-shadow-inset w-full rounded-lg bg-[#131110] px-3 py-1.5 text-xs text-[#F2EDE8]"
                >
                  <option value="">Kein Artikellink</option>
                  {pages.map((p) => (
                    <option key={p.slug} value={p.slug}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ) : selectedSpot ? (
            <div className="space-y-4">
              <div>
                <p className="text-xs font-semibold tracking-[0.14em] uppercase text-[#4AB91E]">
                  {selectedSpot.kind}
                </p>
                <h4 className="mt-1 font-display text-2xl font-semibold text-[#F2EDE8]">
                  {selectedSpot.label}
                </h4>
              </div>
              <p className="text-sm leading-relaxed text-[#F2EDE8]/70">
                {selectedSpot.summary}
              </p>
              {selectedSpot.targetSlug && (
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => onNavigatePage(selectedSpot.targetSlug)}
                    className="aap-gradient-bg inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Artikel im Wiki öffnen</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-10 text-center text-sm text-[#F2EDE8]/55">
              <MapPin className="mb-2 h-5 w-5" />
              <span>
                {isEditing
                  ? 'Setze mit "Neuer Pin" den ersten Marker auf dieser Ebene.'
                  : 'Auf dieser Ebene sind noch keine Schauplätze markiert.'}
              </span>
            </div>
          )}

          <div className="mt-6 border-t border-black/80 pt-4">
            <span className="mb-2 block text-xs font-semibold text-[#F2EDE8]/60">
              Markierte Schauplätze ({activeSpots.length})
            </span>
            <div className="flex flex-wrap gap-1.5">
              {activeSpots.map((spot, i) => (
                <button
                  key={spot.id}
                  type="button"
                  onClick={() => setSelectedSpotId(spot.id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium tabular-nums transition-colors cursor-pointer ${
                    selectedSpot?.id === spot.id
                      ? 'aap-gradient-bg aap-shadow-control text-white'
                      : 'aap-shadow-control bg-[#131110] text-[#F2EDE8]/80 hover:border-[#4AB91E]'
                  }`}
                >
                  {i + 1}. {spot.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Fullscreen Zoomable Map Modal */}
      {isFullscreen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={currentMap.title}
            onClick={() => {
              setIsFullscreen(false);
              resetZoom();
            }}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-[#050403]/90 p-3 backdrop-blur-md sm:p-6"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="aap-top-accent aap-shadow-panel flex h-[94vh] w-full max-w-[96vw] flex-col overflow-hidden rounded-2xl bg-[#131110]"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/80 px-5 py-3">
                <div>
                  <h3 className="font-display text-xl font-semibold text-[#F2EDE8]">
                    {currentMap.title}
                  </h3>
                  {selectedSpot && (
                    <p className="text-xs text-[#5CD62E]">
                      Ausgewählt: {selectedSpot.label}
                      {selectedSpot.targetSlug && (
                        <button
                          type="button"
                          onClick={() => {
                            setIsFullscreen(false);
                            resetZoom();
                            onNavigatePage(selectedSpot.targetSlug);
                          }}
                          className="ml-2 underline cursor-pointer"
                        >
                          Artikel öffnen →
                        </button>
                      )}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsFullscreen(false);
                    resetZoom();
                  }}
                  aria-label="Vollbild schließen"
                  className="aap-shadow-control inline-flex items-center gap-1.5 rounded-full bg-[#0A0908] px-3.5 py-1.5 text-xs font-semibold text-[#F2EDE8] hover:bg-[#C4170A] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>Schließen</span>
                </button>
              </div>
              <div className="min-h-0 flex-1 p-3 sm:p-4">
                {renderMapViewport(true)}
              </div>
            </div>
          </div>,
          document.body
        )}

      <MediaPickerModal
        isOpen={imagePickerOpen}
        initialCategory="map"
        selectedUrl={draftImageUrl}
        onClose={() => setImagePickerOpen(false)}
        onSelect={(asset) => {
          setDraftImageUrl(asset.url);
          setImagePickerOpen(false);
        }}
      />
    </section>
  );
}
