import {
  CheckCircle2,
  Cpu,
  Eye,
  Footprints,
  Maximize2,
  Minimize2,
  Monitor,
  Pause,
  Power,
  RotateCcw,
  Settings,
} from 'lucide-react';
import { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { BootStage, NavigationMode } from '../../types/hardware';

interface MonitorViewportShellProps {
  bootStage: BootStage;
  hasMonitor: boolean;
  monitorLabel: string;
  portalEl: HTMLDivElement | null;
  flatPopout: boolean;
  dockOpen: boolean;
  navigationMode?: NavigationMode;
  onChangeNavigationMode?: (mode: NavigationMode) => void;
  onToggleFlatPopout: () => void;
  onFocusMonitorCamera: () => void;
  onOpenDeskParts: () => void;
  onReboot: () => void;
  onEnterBios: () => void;
  onPowerOff: () => void;
  onPause: () => void;
  contractBrief?: string;
  jobAction?: { label: string; ready: boolean; onSubmit: () => void };
  children: ReactNode;
}

const STAGE_TITLES: Record<BootStage, string> = {
  off: 'Standby',
  post: 'POST Check',
  bios: 'UEFI BIOS',
  'boot-menu': 'RigBoot Manager',
  installer: 'OS Installer',
  'pane-os': 'Pane OS 12',
  'tux-lab': 'Tux Lab 24.04',
  crash: 'Kernel Crash',
};

export function MonitorViewportShell({
  bootStage,
  hasMonitor,
  monitorLabel,
  portalEl,
  flatPopout,
  dockOpen,
  navigationMode = 'build',
  onChangeNavigationMode,
  onToggleFlatPopout,
  onFocusMonitorCamera,
  onOpenDeskParts,
  onReboot,
  onEnterBios,
  onPowerOff,
  onPause,
  contractBrief,
  jobAction,
  children,
}: MonitorViewportShellProps) {
  if (bootStage === 'off' || !hasMonitor) return null;

  // Flat pop-out accessibility view (only when explicitly toggled by player)
  if (flatPopout) {
    return (
      <div className="absolute inset-0 z-30 flex items-center justify-center p-2 sm:p-4 bg-black/55 backdrop-blur-xs">
        <div
          className="w-full max-w-5xl bg-[#0b0e14] border-2 border-slate-700/80 rounded-xl shadow-2xl flex flex-col overflow-hidden"
          style={{ height: 'min(84vh, 700px)' }}
        >
          <div className="bg-[#121620] border-b border-white/10 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2.5 min-w-0">
              <Monitor className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="font-semibold text-white truncate">
                {STAGE_TITLES[bootStage]} · {monitorLabel}
              </span>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {jobAction && (
                <button
                  type="button"
                  onClick={jobAction.onSubmit}
                  className={`px-2.5 py-1 rounded font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 ${
                    jobAction.ready
                      ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                      : 'bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/40 text-amber-200'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{jobAction.label}</span>
                </button>
              )}

              <button
                type="button"
                onClick={onEnterBios}
                className="px-2.5 py-1 bg-[#181e2c] hover:bg-[#232b3f] border border-white/10 rounded text-slate-200 flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Settings className="w-3.5 h-3.5 text-amber-400" />
                <span>BIOS</span>
              </button>

              <button
                type="button"
                onClick={onReboot}
                className="px-2.5 py-1 bg-[#181e2c] hover:bg-[#232b3f] border border-white/10 rounded text-slate-200 flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reboot</span>
              </button>

              <button
                type="button"
                onClick={onPowerOff}
                className="px-2.5 py-1 bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 rounded text-rose-200 flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Power className="w-3.5 h-3.5" />
                <span>Power Off</span>
              </button>

              <button
                type="button"
                onClick={onToggleFlatPopout}
                className="px-2.5 py-1 bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 rounded text-sky-200 flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Minimize2 className="w-3.5 h-3.5" />
                <span>Back to 3D Monitor</span>
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 relative overflow-hidden">
            {children}
          </div>
        </div>
      </div>
    );
  }

  // Default: Project live OS directly onto the actual 3D monitor bezel via CSS3D portal
  return (
    <>
      {portalEl && createPortal(children, portalEl)}

      {/* Slim perimeter control bar (replaces top-right HUD when dock is hidden so there is zero overlap) */}
      {!dockOpen ? (
        <div className="absolute top-2.5 inset-x-3 z-20 pointer-events-none flex items-start justify-between gap-2">
          {/* Top-Left Live Monitor Readout */}
          <div className="pointer-events-auto bg-[#11151d]/92 border border-white/10 rounded-lg px-3 py-1.5 max-w-[44vw] space-y-0.5">
            <div className="flex items-center gap-2 text-xs whitespace-nowrap">
              <span className="font-bold tracking-tight text-white">
                RIG<span className="text-amber-400">FORGE</span>
              </span>
              <span className="text-slate-600" aria-hidden="true">
                ·
              </span>
              <span className="text-amber-300 font-semibold">
                {STAGE_TITLES[bootStage]}
              </span>
              <span className="text-slate-600 hidden lg:inline" aria-hidden="true">
                ·
              </span>
              <span className="text-slate-400 font-mono-tabular hidden lg:inline truncate">
                {monitorLabel}
              </span>
            </div>
            {contractBrief && (
              <div
                title={contractBrief}
                className="text-[11px] text-sky-300 truncate"
              >
                {contractBrief}
              </div>
            )}
          </div>

          {/* Top-Right Monitor Controls */}
          <div className="pointer-events-auto flex items-center gap-1.5 justify-end">
            {jobAction && (
              <button
                type="button"
                onClick={jobAction.onSubmit}
                className={`h-8 px-2.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                  jobAction.ready
                    ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                    : 'bg-[#11151d]/92 hover:bg-[#1a2232] border border-amber-400/45 text-amber-300'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{jobAction.label}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onFocusMonitorCamera}
              title="Center 3D Camera on Monitor"
              className="h-8 px-2.5 bg-[#11151d]/92 hover:bg-[#1a2232] border border-white/10 rounded-lg text-xs font-medium text-sky-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Eye className="w-3.5 h-3.5 text-sky-400" />
              <span className="hidden sm:inline">Monitor</span>
            </button>

            {onChangeNavigationMode && (
              <button
                type="button"
                onClick={() =>
                  onChangeNavigationMode(
                    navigationMode === 'freeroam' ? 'build' : 'freeroam',
                  )
                }
                title={
                  navigationMode === 'freeroam'
                    ? 'Return to Build Orbit'
                    : 'Walk Around Workshop (Free Roam)'
                }
                className={`h-8 px-2.5 border rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                  navigationMode === 'freeroam'
                    ? 'bg-emerald-500 text-slate-950 border-emerald-400 font-semibold'
                    : 'bg-[#11151d]/92 hover:bg-[#1a2232] border-white/10 text-slate-200'
                }`}
              >
                <Footprints className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">
                  {navigationMode === 'freeroam' ? 'Back to Orbit' : 'Roam'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenDeskParts}
              title="Open Build Panel & Orbit Desk"
              className="h-8 px-2.5 bg-[#11151d]/92 hover:bg-[#1a2232] border border-white/10 rounded-lg text-xs font-medium text-slate-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Cpu className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">Build Panel</span>
            </button>

            <button
              type="button"
              onClick={onEnterBios}
              title="Enter UEFI BIOS"
              className="h-8 px-2 bg-[#11151d]/92 hover:bg-[#1a2232] border border-white/10 rounded-lg text-xs font-medium text-slate-200 flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Settings className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden md:inline">BIOS</span>
            </button>

            <button
              type="button"
              onClick={onReboot}
              title="Reboot PC"
              className="h-8 px-2 bg-[#11151d]/92 hover:bg-[#1a2232] border border-white/10 rounded-lg text-xs font-medium text-slate-200 flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={onToggleFlatPopout}
              title="Expand Flat Fullscreen View"
              className="h-8 px-2 bg-[#11151d]/92 hover:bg-[#1a2232] border border-white/10 rounded-lg text-xs font-medium text-slate-300 flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={onPowerOff}
              title="Power Off PC"
              className="h-8 px-2.5 bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/35 rounded-lg text-xs font-medium text-rose-200 flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Power className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Off</span>
            </button>

            <button
              type="button"
              onClick={onPause}
              title="Menu (Esc)"
              className="h-8 px-2 bg-[#11151d]/92 hover:bg-[#1a2232] border border-white/10 rounded-lg text-xs font-medium text-slate-200 flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Pause className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ) : (
        /* Quick return chip placed outside the right drawer */
        <div className="absolute bottom-3 left-3 z-20 pointer-events-auto">
          <button
            type="button"
            onClick={onFocusMonitorCamera}
            className="flex items-center gap-2 px-3 py-1.5 bg-sky-500 hover:bg-sky-400 text-slate-950 rounded-lg text-xs font-semibold shadow-lg cursor-pointer whitespace-nowrap shrink-0"
          >
            <Monitor className="w-3.5 h-3.5" />
            <span>Focus 3D Monitor ({STAGE_TITLES[bootStage]})</span>
          </button>
        </div>
      )}

      {/* Subtle Bottom Helper */}
      {!dockOpen && navigationMode !== 'freeroam' && (
        <div className="absolute bottom-2.5 left-3 z-15 pointer-events-none text-[11px] font-mono-tabular text-slate-400/85 bg-[#0b0e14]/75 border border-white/8 rounded px-2.5 py-1 hidden sm:block">
          Navigate inside the 3D monitor · Drag outside screen to orbit · Scroll outside to zoom
        </div>
      )}
    </>
  );
}
