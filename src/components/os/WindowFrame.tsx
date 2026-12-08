import { Maximize2, Minimize2, Minus, X } from 'lucide-react';
import { ReactNode, useEffect, useRef, useState } from 'react';

interface WindowFrameProps {
  id: string;
  title: string;
  icon: ReactNode;
  zIndex: number;
  minimized: boolean;
  initialX: number;
  initialY: number;
  widthClass?: string;
  heightClass?: string;
  accent?: 'pane' | 'tux';
  onFocus: (id: string) => void;
  onMinimize: (id: string) => void;
  onClose: (id: string) => void;
  children: ReactNode;
}

export function WindowFrame({
  id,
  title,
  icon,
  zIndex,
  minimized,
  initialX,
  initialY,
  widthClass = 'w-[min(556px,calc(100%-148px))]',
  heightClass = 'h-[min(346px,calc(100%-14px))]',
  accent = 'pane',
  onFocus,
  onMinimize,
  onClose,
  children,
}: WindowFrameProps) {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState({ x: initialX, y: initialY });
  const [maximized, setMaximized] = useState(false);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    scaleX: number;
    scaleY: number;
    maxX: number;
    maxY: number;
  } | null>(null);

  // Clamp window inside its host desktop container whenever mounted or visible
  useEffect(() => {
    if (minimized || maximized) return;
    const el = frameRef.current;
    const parent = el?.offsetParent as HTMLElement | null;
    if (!el || !parent) return;

    const maxX = Math.max(8, parent.clientWidth - el.offsetWidth - 8);
    const maxY = Math.max(8, parent.clientHeight - el.offsetHeight - 8);
    setPos((prev) => ({
      x: Math.max(8, Math.min(maxX, prev.x)),
      y: Math.max(8, Math.min(maxY, prev.y)),
    }));
  }, [minimized, maximized]);

  if (minimized) return null;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    onFocus(id);
    if (maximized) return;
    if ((e.target as HTMLElement).closest('button')) return;

    const el = frameRef.current;
    const parent = el?.offsetParent as HTMLElement | null;
    let scaleX = 1;
    let scaleY = 1;
    let maxX = 560;
    let maxY = 340;

    if (el && parent) {
      const parentRect = parent.getBoundingClientRect();
      if (parent.clientWidth > 0 && parentRect.width > 0) {
        scaleX = parentRect.width / parent.clientWidth;
      }
      if (parent.clientHeight > 0 && parentRect.height > 0) {
        scaleY = parentRect.height / parent.clientHeight;
      }
      maxX = Math.max(8, parent.clientWidth - el.offsetWidth - 8);
      maxY = Math.max(8, parent.clientHeight - el.offsetHeight - 8);
    }

    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: pos.x,
      origY: pos.y,
      scaleX,
      scaleY,
      maxX,
      maxY,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current || maximized) return;
    const d = dragRef.current;
    const dx = (e.clientX - d.startX) / d.scaleX;
    const dy = (e.clientY - d.startY) / d.scaleY;
    setPos({
      x: Math.max(6, Math.min(d.maxX, d.origX + dx)),
      y: Math.max(6, Math.min(d.maxY, d.origY + dy)),
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current) {
      dragRef.current = null;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  return (
    <div
      ref={frameRef}
      onMouseDown={() => onFocus(id)}
      className={`absolute flex flex-col rounded-lg border shadow-2xl overflow-hidden ${
        accent === 'tux'
          ? 'bg-[#12141c] border-orange-400/30'
          : 'bg-[#101624] border-sky-400/25'
      } ${
        maximized
          ? 'inset-2 w-auto h-auto'
          : `${widthClass} max-w-[calc(100%-16px)] ${heightClass} max-h-[calc(100%-16px)]`
      }`}
      style={{
        zIndex,
        ...(maximized ? {} : { left: `${pos.x}px`, top: `${pos.y}px` }),
      }}
    >
      {/* Draggable Title Bar */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onDoubleClick={() => setMaximized((m) => !m)}
        className={`px-3 py-1.5 flex items-center justify-between gap-2 border-b cursor-grab active:cursor-grabbing select-none shrink-0 ${
          accent === 'tux'
            ? 'bg-[#1a1622] border-orange-400/20'
            : 'bg-[#141d30] border-white/10'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="shrink-0">{icon}</span>
          <span className="text-xs font-semibold text-white truncate">
            {title}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onMinimize(id)}
            title="Minimize"
            className="p-1 rounded hover:bg-white/10 text-slate-300 cursor-pointer"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setMaximized((m) => !m)}
            title={maximized ? 'Restore' : 'Maximize'}
            className="p-1 rounded hover:bg-white/10 text-slate-300 cursor-pointer"
          >
            {maximized ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={() => onClose(id)}
            title="Close"
            className="p-1 rounded hover:bg-rose-500/80 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Window Content */}
      <div className="flex-1 min-h-0 overflow-auto rig-scroll bg-[#0d121c]">
        {children}
      </div>
    </div>
  );
}
