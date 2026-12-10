import {
  ArrowDownToLine,
  ArrowUp,
  Box,
  DoorOpen,
  Hand,
  MapPin,
  PackageOpen,
  RotateCw,
} from 'lucide-react';
import { PointerEvent as ReactPointerEvent, useRef, useState } from 'react';
import { FreeRoamActionState } from '../types/hardware';

interface FreeRoamControlsProps {
  actionState: FreeRoamActionState;
  joystickSize?: number;
  onMove: (forward: number, strafe: number) => void;
  onPickUp: () => void;
  onDrop: () => void;
  onOpen: () => void;
  onToggleDoor?: () => void;
  onRotate: () => void;
  onJump: () => void;
  onCrouch: () => void;
}

export function FreeRoamControls({
  actionState,
  joystickSize = 112,
  onMove,
  onPickUp,
  onDrop,
  onOpen,
  onToggleDoor,
  onRotate,
  onJump,
  onCrouch,
}: FreeRoamControlsProps) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const activePointerRef = useRef<number | null>(null);
  const centerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });
  const [stickActive, setStickActive] = useState(false);

  const padSize = Math.max(76, Math.min(160, joystickSize));
  const maxRadius = Math.round(padSize * 0.36);
  const innerSize = Math.round(padSize * 0.72);
  const knobSize = Math.round(padSize * 0.38);

  const updateStick = (clientX: number, clientY: number) => {
    const dx = clientX - centerRef.current.x;
    const dy = clientY - centerRef.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(maxRadius, dist);
    const angle = Math.atan2(dy, dx);
    const nx = dist > 0 ? Math.cos(angle) * clamped : 0;
    const ny = dist > 0 ? Math.sin(angle) * clamped : 0;
    setKnobOffset({ x: nx, y: ny });

    const strafe = Number((nx / maxRadius).toFixed(3));
    const forward = Number((-ny / maxRadius).toFixed(3));
    onMove(forward, strafe);
  };

  const handleStickDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.preventDefault();
    if (activePointerRef.current !== null) return;
    const pad = padRef.current;
    if (!pad) return;
    const rect = pad.getBoundingClientRect();
    centerRef.current = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
    activePointerRef.current = e.pointerId;
    setStickActive(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    updateStick(e.clientX, e.clientY);
  };

  const handleStickMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (activePointerRef.current !== e.pointerId) return;
    e.stopPropagation();
    updateStick(e.clientX, e.clientY);
  };

  const resetStick = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (activePointerRef.current !== e.pointerId) return;
    e.stopPropagation();
    activePointerRef.current = null;
    setStickActive(false);
    setKnobOffset({ x: 0, y: 0 });
    onMove(0, 0);
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
  };

  const dropVariantClass = actionState.dropLabel.startsWith('Install')
    ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 border-emerald-300'
    : actionState.dropLabel.startsWith('Sell')
    ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 border-emerald-300'
    : actionState.dropLabel.startsWith('Trash')
    ? 'bg-rose-500 hover:bg-rose-400 text-white border-rose-300'
    : 'bg-[#172030]/92 hover:bg-[#1f2c42] text-slate-100 border-white/15';

  return (
    <div className="absolute inset-0 pointer-events-none z-20 select-none">
      {/* Center Crosshair Reticle & Prompt */}
      <div className="absolute inset-0 flex items-center justify-center">
        <div
          className={`w-2.5 h-2.5 rounded-full border transition-transform ${
            actionState.canPickUp ||
            actionState.canOpen ||
            actionState.canToggleDoor ||
            actionState.dropLabel.startsWith('Install')
              ? 'border-amber-400 bg-amber-400/50 scale-125'
              : 'border-white/70 bg-white/15'
          }`}
        />
      </div>

      {(actionState.targetPrompt ||
        actionState.holdingLabel ||
        actionState.isOutdoors) && (
        <div className="absolute top-14 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 max-w-[82vw]">
          {actionState.isOutdoors && (
            <div className="bg-[#0b1322]/88 border border-emerald-400/35 rounded-lg px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300 flex items-center gap-1.5">
              <MapPin className="w-3 h-3 shrink-0" />
              <span>RigForge Town &amp; Commons Park</span>
            </div>
          )}
          {actionState.holdingLabel && (
            <div className="bg-[#0b0f17]/90 border border-amber-400/40 rounded-lg px-3 py-1 text-[11px] font-medium text-amber-200 flex items-center gap-1.5">
              <Box className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="truncate">{actionState.holdingLabel}</span>
            </div>
          )}
          {actionState.targetPrompt && (
            <div className="bg-[#0b0f17]/88 border border-white/12 rounded-lg px-3 py-1 text-[11px] text-slate-100 truncate max-w-full">
              {actionState.targetPrompt}
            </div>
          )}
        </div>
      )}

      {/* Bottom-Left Multi-Touch Virtual Joystick (Walk / Strafe simultaneously with Right-Side Look Drag) */}
      <div
        ref={padRef}
        onPointerDown={handleStickDown}
        onPointerMove={handleStickMove}
        onPointerUp={resetStick}
        onPointerCancel={resetStick}
        aria-label="Walk Joystick"
        className={`absolute bottom-4 left-4 pointer-events-auto rounded-full border-2 touch-none flex items-center justify-center transition-colors ${
          stickActive
            ? 'bg-[#101826]/85 border-emerald-400/80'
            : 'bg-[#0b0e14]/70 border-white/20'
        }`}
        style={{ width: padSize, height: padSize }}
      >
        <div
          style={{ width: innerSize, height: innerSize }}
          className="rounded-full border border-white/10 pointer-events-none flex items-center justify-center"
        >
          <div
            style={{
              width: knobSize,
              height: knobSize,
              transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
            }}
            className={`rounded-full border transition-colors ${
              stickActive
                ? 'bg-emerald-400 border-emerald-200 shadow-lg'
                : 'bg-slate-200/85 border-white/60'
            }`}
          />
        </div>
      </div>

      {/* Bottom-Right Contextual Action Buttons (Only Usable Actions Shown) */}
      <div className="absolute bottom-4 right-4 pointer-events-auto flex flex-col items-end gap-2">
        <div className="flex items-center gap-2">
          {actionState.canToggleDoor && onToggleDoor && (
            <button
              type="button"
              onClick={onToggleDoor}
              onPointerDown={(e) => e.stopPropagation()}
              className="h-11 px-3.5 bg-emerald-500 hover:bg-emerald-400 active:scale-95 border border-emerald-300 text-slate-950 font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-lg touch-none cursor-pointer"
            >
              <DoorOpen className="w-4 h-4 shrink-0" />
              <span>{actionState.doorLabel ?? 'Open Door'}</span>
            </button>
          )}

          {actionState.canOpen && (
            <button
              type="button"
              onClick={onOpen}
              onPointerDown={(e) => e.stopPropagation()}
              className="h-11 px-3.5 bg-amber-500 hover:bg-amber-400 active:scale-95 border border-amber-300 text-slate-950 font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-lg touch-none cursor-pointer"
            >
              <PackageOpen className="w-4 h-4 shrink-0" />
              <span>{actionState.openLabel}</span>
            </button>
          )}

          {actionState.canPickUp && (
            <button
              type="button"
              onClick={onPickUp}
              onPointerDown={(e) => e.stopPropagation()}
              className="h-11 px-3.5 bg-sky-500 hover:bg-sky-400 active:scale-95 border border-sky-300 text-slate-950 font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-lg touch-none cursor-pointer"
            >
              <Hand className="w-4 h-4 shrink-0" />
              <span>{actionState.pickUpLabel}</span>
            </button>
          )}

          {actionState.canDrop && (
            <button
              type="button"
              onClick={onDrop}
              onPointerDown={(e) => e.stopPropagation()}
              className={`h-11 px-3.5 active:scale-95 border font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-lg touch-none cursor-pointer ${dropVariantClass}`}
            >
              <ArrowDownToLine className="w-4 h-4 shrink-0" />
              <span>{actionState.dropLabel}</span>
            </button>
          )}

          {actionState.canRotate && (
            <button
              type="button"
              onClick={onRotate}
              onPointerDown={(e) => e.stopPropagation()}
              title="Rotate Held Item (R)"
              className="h-11 w-11 bg-[#141c2b]/90 hover:bg-[#1c283e] active:scale-95 border border-white/18 text-slate-100 rounded-xl flex items-center justify-center shadow-lg touch-none cursor-pointer"
            >
              <RotateCw className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          {actionState.canCrouch && (
            <button
              type="button"
              onClick={onCrouch}
              onPointerDown={(e) => e.stopPropagation()}
              className={`h-10 px-3.5 active:scale-95 border text-xs font-semibold rounded-xl shadow-lg touch-none cursor-pointer ${
                actionState.isCrouching
                  ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                  : 'bg-[#101622]/85 hover:bg-[#192234] border-white/15 text-slate-200'
              }`}
            >
              {actionState.isCrouching ? 'Stand' : 'Crouch'}
            </button>
          )}

          {actionState.canJump && (
            <button
              type="button"
              onClick={onJump}
              onPointerDown={(e) => e.stopPropagation()}
              className="h-10 px-3.5 bg-[#101622]/85 hover:bg-[#192234] active:scale-95 border border-white/15 text-slate-100 text-xs font-semibold rounded-xl flex items-center gap-1 shadow-lg touch-none cursor-pointer"
            >
              <ArrowUp className="w-3.5 h-3.5" />
              <span>Jump</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
