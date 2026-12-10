import {
  AlertTriangle,
  ArrowRight,
  Cable,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Cpu,
  Eye,
  EyeOff,
  Footprints,
  Layers,
  Monitor,
  Orbit,
  PanelRightClose,
  PanelRightOpen,
  Pause,
  Phone,
  Play,
  Power,
  RotateCcw,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Unplug,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import { memo, useEffect, useRef, useState } from 'react';
import {
  CABLE_SPECS,
  CAMERA_PRESETS,
  CASE_FINISHES,
  CORE_SLOT_ORDER,
  HARDWARE_CATALOG,
  PERIPHERAL_SLOT_ORDER,
  PREBUILT_RIGS,
  RGB_PRESETS,
  SLOT_ORDER,
} from '../data/catalog';
import {
  AnyHardwarePart,
  BuildMetrics,
  CableConnections,
  CableId,
  CameraPresetId,
  CaseFinishId,
  ClientContract,
  FreeRoamActionState,
  GameMode,
  InstalledBuild,
  NavigationMode,
  PrebuiltRigPreset,
  RgbPresetId,
  SlotId,
} from '../types/hardware';
import { canInstallPart } from '../utils/simulation';
import { FreeRoamControls } from './FreeRoamControls';
import { RigForgePartsShop } from './os/RigForgePartsShop';

interface WorkbenchHUDProps {
  build: InstalledBuild;
  metrics: BuildMetrics;
  activeSlot: SlotId;
  hoveredSlot: SlotId | null;
  onSelectSlot: (slot: SlotId, shouldFocus?: boolean) => void;
  onInstallPart: (part: AnyHardwarePart) => void;
  onInstallParts?: (parts: AnyHardwarePart[]) => void;
  onRemoveSlot: (slot: SlotId) => void;
  dockOpen: boolean;
  onToggleDock: () => void;
  poweredOn: boolean;
  onTogglePower: () => void;
  onRunBenchmark: () => void;
  caseFinish: CaseFinishId;
  onChangeCaseFinish: (id: CaseFinishId) => void;
  rgbPreset: RgbPresetId;
  onChangeRgbPreset: (id: RgbPresetId) => void;
  explodedFactor: number;
  onChangeExploded: (val: number) => void;
  glassOpen: boolean;
  onToggleGlass: () => void;
  activeCamera: CameraPresetId;
  onSelectCamera: (id: CameraPresetId) => void;
  autoFrame: boolean;
  onToggleAutoFrame: () => void;
  muted: boolean;
  onToggleMute: () => void;
  onResetBuild: () => void;
  onLoadSampleRig: () => void;
  onLoadPrebuilt: (
    preset: PrebuiltRigPreset,
    includePeripherals: boolean,
    autoBoot: boolean,
  ) => void;
  onPause: () => void;
  mode: GameMode;
  activeContract: ClientContract | null;
  careerEarnings: number;
  jobReady?: boolean;
  onVerifyJob?: () => void;
  monitorModeActive?: boolean;
  navigationMode: NavigationMode;
  onChangeNavigationMode: (mode: NavigationMode) => void;
  onFreeRoamMove: (forward: number, strafe: number) => void;
  freeRoamAction: FreeRoamActionState;
  onFreeRoamPickUp: () => void;
  onFreeRoamDrop: () => void;
  onFreeRoamOpen: () => void;
  onFreeRoamRotate: () => void;
  onFreeRoamJump: () => void;
  onFreeRoamCrouch: () => void;
  onFreeRoamToggleDoor?: () => void;
  hideFreeRoamControls?: boolean;
  onOrderDelivery?: (parts: AnyHardwarePart[]) => void;
  looseParts?: { itemId: string; part: AnyHardwarePart }[];
  onSellLoosePart?: (itemId: string) => void;
  cables: CableConnections;
  selectedPlugCableId: CableId | null;
  onSelectPlugCable: (id: CableId | null) => void;
  onConnectCable: (id: CableId) => void;
  onDisconnectCable: (id: CableId) => void;
  onCableModeChange?: (active: boolean) => void;
  hudNotice?: string | null;
  onDismissNotice?: () => void;
  onOpenPhone?: () => void;
  joystickSize?: number;
}

function getPartFooterMetric(part: AnyHardwarePart): string {
  switch (part.slot) {
    case 'psu':
      return `${part.capacityW}W Rated`;
    case 'monitor':
      return `${part.refreshHz}Hz · ${part.panelType}`;
    case 'keyboard':
      return `${part.layoutTier.toUpperCase()} · ${part.switchType}`;
    case 'mouse':
      return `${part.weightGrams}g · ${Math.round(part.dpiMax / 1000)}K DPI`;
    case 'headset':
      return part.wireless ? '2.4GHz Wireless' : 'Wired Analog';
    case 'router':
      return `${part.speedMbps} Mbps${part.hasWifi ? ' · Wi-Fi' : ' · LAN'}`;
    default:
      return `${part.wattage}W TDP`;
  }
}

export const WorkbenchHUD = memo(function WorkbenchHUD({
  build,
  metrics,
  activeSlot,
  hoveredSlot,
  onSelectSlot,
  onInstallPart,
  onInstallParts,
  onRemoveSlot,
  dockOpen,
  onToggleDock,
  poweredOn,
  onTogglePower,
  onRunBenchmark,
  caseFinish,
  onChangeCaseFinish,
  rgbPreset,
  onChangeRgbPreset,
  explodedFactor,
  onChangeExploded,
  glassOpen,
  onToggleGlass,
  activeCamera,
  onSelectCamera,
  autoFrame,
  onToggleAutoFrame,
  muted,
  onToggleMute,
  onResetBuild,
  onLoadSampleRig,
  onLoadPrebuilt,
  onPause,
  mode,
  activeContract,
  careerEarnings,
  jobReady = false,
  onVerifyJob,
  monitorModeActive = false,
  navigationMode,
  onChangeNavigationMode,
  onFreeRoamMove,
  freeRoamAction,
  onFreeRoamPickUp,
  onFreeRoamDrop,
  onFreeRoamOpen,
  onFreeRoamRotate,
  onFreeRoamJump,
  onFreeRoamCrouch,
  onFreeRoamToggleDoor,
  hideFreeRoamControls = false,
  onOrderDelivery,
  looseParts = [],
  onSellLoosePart,
  cables,
  selectedPlugCableId,
  onSelectPlugCable,
  onConnectCable,
  onDisconnectCable,
  onCableModeChange,
  hudNotice,
  onDismissNotice,
  onOpenPhone,
  joystickSize,
}: WorkbenchHUDProps) {
  const initialTab = PERIPHERAL_SLOT_ORDER.some((s) => s.id === activeSlot)
    ? 'peripheral'
    : 'core';
  const [dockTab, setDockTab] = useState<
    'core' | 'peripheral' | 'cables' | 'prebuilts' | 'studio'
  >(initialTab);
  const [prebuiltIncludePeripherals, setPrebuiltIncludePeripherals] =
    useState(true);
  const [shopOpen, setShopOpen] = useState(false);
  const prevSlotRef = useRef<SlotId>(activeSlot);

  useEffect(() => {
    if (prevSlotRef.current !== activeSlot) {
      prevSlotRef.current = activeSlot;
      const isPeriph = PERIPHERAL_SLOT_ORDER.some((s) => s.id === activeSlot);
      setDockTab(isPeriph ? 'peripheral' : 'core');
    }
  }, [activeSlot]);

  useEffect(() => {
    onCableModeChange?.(navigationMode === 'build' && dockOpen && dockTab === 'cables');
  }, [navigationMode, dockOpen, dockTab, onCableModeChange]);

  // When looking straight at the 3D monitor OS with drawer collapsed, MonitorViewportShell renders the unified top bar
  if (monitorModeActive && !dockOpen && navigationMode === 'build') {
    return null;
  }

  const activeSlotMeta =
    SLOT_ORDER.find((s) => s.id === activeSlot) ?? SLOT_ORDER[0];
  const slotParts = HARDWARE_CATALOG.filter((p) => p.slot === activeSlot);
  const installedInSlot = build[activeSlot];

  const categorySlots =
    dockTab === 'peripheral' ? PERIPHERAL_SLOT_ORDER : CORE_SLOT_ORDER;
  const activeIdxInCategory = categorySlots.findIndex(
    (s) => s.id === activeSlot,
  );

  const nextMissingSlot =
    categorySlots.find((s) => !build[s.id]) ??
    CORE_SLOT_ORDER.find((s) => !build[s.id]) ??
    PERIPHERAL_SLOT_ORDER.find((s) => !build[s.id]) ??
    null;

  const hoveredLabel = hoveredSlot
    ? SLOT_ORDER.find((s) => s.id === hoveredSlot)?.label
    : null;

  const contractBudgetUsed =
    mode === 'career' && activeContract?.requiresPeripherals
      ? metrics.totalPrice
      : metrics.corePrice;

  const overBudget =
    mode === 'career' &&
    activeContract !== null &&
    contractBudgetUsed > activeContract.maxBudget;

  const handleOpenCategory = (target: 'core' | 'peripheral') => {
    setDockTab(target);
    const list = target === 'peripheral' ? PERIPHERAL_SLOT_ORDER : CORE_SLOT_ORDER;
    const alreadyInList = list.some((s) => s.id === activeSlot);
    if (!alreadyInList) {
      const nextTarget = list.find((s) => !build[s.id]) ?? list[0];
      onSelectSlot(nextTarget.id, true);
    } else if (autoFrame) {
      const currentMeta = list.find((s) => s.id === activeSlot);
      if (currentMeta) {
        onSelectCamera(currentMeta.cameraFocus);
      }
    }
  };

  const handleStepCategory = (delta: -1 | 1) => {
    const idx = activeIdxInCategory >= 0 ? activeIdxInCategory : 0;
    const nextIdx =
      (idx + delta + categorySlots.length) % categorySlots.length;
    onSelectSlot(categorySlots[nextIdx].id, true);
  };

  const applicableCables = CABLE_SPECS.filter((spec) =>
    spec.requiredSlots.every((s) => Boolean(build[s])),
  );
  const unpluggedCables = applicableCables.filter((s) => !cables[s.id]);
  const selectedPlugSpec = selectedPlugCableId
    ? CABLE_SPECS.find((s) => s.id === selectedPlugCableId) ?? null
    : null;

  return (
    <div className="absolute inset-0 z-10 pointer-events-none">
      {/* Slim Top Perimeter Bar (Leaves center & entire bottom/left open for 3D gameplay) */}
      {!(monitorModeActive && !dockOpen) && (
        <div className="absolute top-2.5 inset-x-3 flex items-start justify-between gap-2 pointer-events-none">
          {/* Top-Left Brand + Mode Switch + Inline Telemetry */}
          <div className="pointer-events-auto bg-[#11151d]/92 border border-white/10 rounded-lg px-3 py-1.5 max-w-[60vw] space-y-0.5">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-bold tracking-tight text-white text-sm">
                RIG<span className="text-amber-400">FORGE</span>
              </span>

              {/* Build Orbit <-> Free Roam Segmented Switch */}
              <div className="inline-flex bg-[#0b0e14] border border-white/10 rounded-md p-0.5">
                <button
                  type="button"
                  onClick={() => onChangeNavigationMode('build')}
                  title="Build Mode (Orbit Camera around PC & Desk)"
                  className={`flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    navigationMode === 'build'
                      ? 'bg-amber-500 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Orbit className="w-3 h-3" />
                  <span>Build Orbit</span>
                </button>
                <button
                  type="button"
                  onClick={() => onChangeNavigationMode('freeroam')}
                  title="Walk freely around the 3D RigForge Workshop (WASD + Drag)"
                  className={`flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    navigationMode === 'freeroam'
                      ? 'bg-emerald-500 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Footprints className="w-3 h-3" />
                  <span>Free Roam</span>
                </button>
              </div>

              <span className="font-mono-tabular text-slate-200 hidden sm:inline">
                {metrics.installedCount}/7 PC
              </span>
              <span className="text-slate-600 hidden md:inline" aria-hidden="true">
                ·
              </span>
              <span
                className={`font-mono-tabular font-medium hidden sm:inline ${
                  overBudget ? 'text-rose-400' : 'text-amber-400'
                }`}
              >
                ${contractBudgetUsed.toLocaleString()}
                {mode === 'career' && activeContract
                  ? ` / $${activeContract.maxBudget.toLocaleString()}`
                  : ''}
              </span>
              <span className="text-slate-600 hidden lg:inline" aria-hidden="true">
                ·
              </span>
              <span className="font-mono-tabular text-slate-300 hidden lg:inline">
                {metrics.estimatedDrawW}W
                {metrics.psuCapacityW > 0 ? ` / ${metrics.psuCapacityW}W` : ''}
              </span>
            </div>

            {mode === 'career' && activeContract && (
              <div className="text-[11px] text-slate-400 flex items-center gap-2 font-mono-tabular truncate">
                <span className="text-slate-200 font-sans font-medium shrink-0">
                  {activeContract.title}
                </span>
                <span aria-hidden="true">·</span>
                {activeContract.scenario === 'hardware-build' ? (
                  <span className="truncate">
                    {activeContract.minFps1440p}+ FPS · Score{' '}
                    {activeContract.minScore.toLocaleString()}+
                    {activeContract.minRamGb ? ` · ${activeContract.minRamGb}GB+` : ''}
                    {activeContract.minStorageTb ? ` · ${activeContract.minStorageTb}TB+` : ''}
                    {activeContract.requiresPeripherals ? ' · +Peripherals' : ''}
                  </span>
                ) : (
                  <span
                    title={activeContract.brief}
                    className="text-sky-300 font-sans truncate"
                  >
                    {activeContract.brief}
                  </span>
                )}
                <span aria-hidden="true">·</span>
                <span className="text-emerald-400 shrink-0">
                  Bank ${careerEarnings.toLocaleString()}
                </span>
              </div>
            )}

            {hoveredLabel && navigationMode === 'build' && (
              <div className="text-[11px] text-sky-300 font-medium">
                Click 3D Slot: {hoveredLabel}
              </div>
            )}
          </div>

          {/* Top-Right Core Actions (Kept lean so top bar never wraps or obscures 3D) */}
          <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShopOpen(true)}
              title="Open RigForge PC Parts Shop"
              className="h-8 px-2.5 bg-[#14213d] hover:bg-[#1e3159] border border-[#ff9f1c]/45 rounded-lg text-white flex items-center gap-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="w-3.5 h-3.5 text-[#ff9f1c]" />
              <span className="hidden md:inline">Parts Shop</span>
            </button>

            {onOpenPhone && (
              <button
                type="button"
                onClick={onOpenPhone}
                title="Open 3D Samsung S26 Ultra (Messages, Shop, Bank, Crypto, Camera)"
                className="h-8 px-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 border border-purple-400/40 rounded-lg text-white flex items-center gap-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-md"
              >
                <Phone className="w-3.5 h-3.5 text-purple-200" />
                <span className="hidden sm:inline">Phone</span>
              </button>
            )}

            <button
              type="button"
              onClick={onTogglePower}
              className={`h-8 px-2.5 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                poweredOn
                  ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                  : 'bg-sky-500 text-slate-950 hover:bg-sky-400'
              }`}
            >
              <Power className="w-3.5 h-3.5" />
              <span>{poweredOn ? 'Power Off' : 'Boot PC'}</span>
            </button>

            <button
              type="button"
              disabled={!metrics.canBoot}
              onClick={
                mode === 'career' &&
                activeContract &&
                activeContract.scenario !== 'hardware-build' &&
                onVerifyJob
                  ? onVerifyJob
                  : onRunBenchmark
              }
              className={`h-8 px-2.5 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                !metrics.canBoot
                  ? 'bg-slate-800/70 text-slate-500 border border-white/8 cursor-not-allowed'
                  : mode === 'career' &&
                    activeContract?.scenario !== 'hardware-build' &&
                    jobReady
                  ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer'
                  : 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
              }`}
            >
              <Play className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {mode === 'career' &&
                activeContract &&
                activeContract.scenario !== 'hardware-build'
                  ? jobReady
                    ? 'Claim'
                    : 'Verify'
                  : 'Benchmark'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (navigationMode === 'freeroam') {
                  onChangeNavigationMode('build');
                  if (!dockOpen) onToggleDock();
                } else {
                  onToggleDock();
                }
              }}
              title="Toggle Right-Side Build Drawer (H)"
              className={`h-8 px-2.5 border rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                navigationMode === 'build' && dockOpen
                  ? 'bg-slate-800 border-amber-400/45 text-white'
                  : 'bg-[#11151d]/92 hover:bg-[#1a202c] border-white/10 text-slate-200'
              }`}
            >
              {navigationMode === 'build' && dockOpen ? (
                <PanelRightClose className="w-3.5 h-3.5 text-amber-400" />
              ) : (
                <PanelRightOpen className="w-3.5 h-3.5 text-amber-400" />
              )}
              <span className="hidden sm:inline">
                {navigationMode === 'build' && dockOpen ? 'Hide (H)' : 'Parts (H)'}
              </span>
            </button>

            <button
              type="button"
              onClick={onPause}
              title="Menu (Esc)"
              className="h-8 px-2.5 bg-[#11151d]/92 hover:bg-[#1a202c] border border-white/10 rounded-lg text-slate-200 flex items-center gap-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Pause className="w-3.5 h-3.5 text-slate-300" />
              <span className="hidden lg:inline">Menu</span>
            </button>
          </div>
        </div>
      )}

      {/* Non-blocking Workbench Notice (bottom-left so it never overlaps drawer tabs or Pre-Built) */}
      {hudNotice && (
        <div
          className={`absolute bottom-3 left-3 z-25 pointer-events-auto bg-[#151b26]/95 border border-amber-400/45 text-amber-200 rounded-lg px-3.5 py-2 text-xs flex items-center gap-2.5 shadow-xl ${
            navigationMode === 'build' && dockOpen
              ? 'max-w-[calc(100vw-360px)]'
              : 'max-w-md'
          }`}
        >
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
          <span>{hudNotice}</span>
          {onDismissNotice && (
            <button
              type="button"
              onClick={onDismissNotice}
              className="p-1 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Right-Side Collapsible Build Drawer (Zero occlusion over 3D PC & Monitor) */}
      {navigationMode === 'build' && dockOpen && (
        <aside className="absolute top-14 right-3 bottom-3 w-[312px] sm:w-[348px] z-20 pointer-events-auto bg-[#11151d]/95 border border-white/12 rounded-xl shadow-2xl flex flex-col overflow-hidden">
          {/* Drawer Header Top Row: Label + Utilities */}
          <div className="px-2.5 pt-2 pb-1.5 bg-[#0d1118] flex items-center justify-between gap-2 shrink-0">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Workbench Drawer
            </span>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={onToggleGlass}
                title={glassOpen ? 'Close Glass Side Panel' : 'Open Glass Side Panel'}
                className="p-1.5 bg-[#151b26] hover:bg-slate-800 border border-white/10 rounded-md text-slate-300 cursor-pointer"
              >
                {glassOpen ? (
                  <EyeOff className="w-3.5 h-3.5 text-slate-400" />
                ) : (
                  <Eye className="w-3.5 h-3.5 text-sky-400" />
                )}
              </button>
              <button
                type="button"
                onClick={onToggleMute}
                title={muted ? 'Unmute Audio' : 'Mute Audio'}
                className="p-1.5 bg-[#151b26] hover:bg-slate-800 border border-white/10 rounded-md text-slate-300 cursor-pointer"
              >
                {muted ? (
                  <VolumeX className="w-3.5 h-3.5 text-slate-400" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 text-amber-400" />
                )}
              </button>
              <button
                type="button"
                onClick={onResetBuild}
                title="Clear Workbench"
                className="p-1.5 bg-[#151b26] hover:bg-rose-500/20 border border-white/10 hover:border-rose-400/40 rounded-md text-slate-300 hover:text-rose-200 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Dedicated Full-Width 5-Tab Navigation Row (All tabs always visible & unobstructed) */}
          <div className="px-2 pb-2 border-b border-white/10 bg-[#0d1118] shrink-0">
            <div className="grid grid-cols-5 gap-1 p-0.5 bg-[#070a0f] border border-white/10 rounded-lg">
              <button
                type="button"
                onClick={() => handleOpenCategory('core')}
                title="PC Components"
                className={`flex items-center justify-center gap-1 min-h-[34px] px-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  dockTab === 'core'
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Cpu className="w-3 h-3 text-amber-400 shrink-0" />
                <span>PC</span>
                <span className="font-mono-tabular text-[10px] text-slate-400">
                  {metrics.installedCount}/7
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleOpenCategory('peripheral')}
                title="Desk Peripherals"
                className={`flex items-center justify-center gap-1 min-h-[34px] px-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  dockTab === 'peripheral'
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Monitor className="w-3 h-3 text-sky-400 shrink-0" />
                <span>Desk</span>
                <span className="font-mono-tabular text-[10px] text-slate-400">
                  {metrics.peripheralCount}/4
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setDockTab('cables');
                  if (!cables['psu-mains'] && build.psu && autoFrame) {
                    onSelectCamera('psu');
                  }
                }}
                title="Plug In Power, Data & Display Cables by Hand"
                className={`flex items-center justify-center gap-1 min-h-[34px] px-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  dockTab === 'cables'
                    ? 'bg-slate-800 text-white'
                    : unpluggedCables.length > 0
                    ? 'text-amber-300 hover:text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Cable className="w-3 h-3 text-cyan-400 shrink-0" />
                <span>Cable</span>
                {applicableCables.length > 0 && (
                  <span className="font-mono-tabular text-[10px]">
                    {applicableCables.length - unpluggedCables.length}/
                    {applicableCables.length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setDockTab('prebuilts')}
                title="Pre-Built PC Rigs"
                className={`flex items-center justify-center gap-1 min-h-[34px] px-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  dockTab === 'prebuilts'
                    ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/30'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Layers className="w-3 h-3 text-emerald-400 shrink-0" />
                <span>PreBuilt</span>
              </button>

              <button
                type="button"
                onClick={() => setDockTab('studio')}
                title="Case Finish, ARGB & Exploded View"
                className={`flex items-center justify-center gap-1 min-h-[34px] px-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  dockTab === 'studio'
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <SlidersHorizontal className="w-3 h-3 text-slate-300 shrink-0" />
                <span>Look</span>
              </button>
            </div>
          </div>

          {/* Slim Camera Focus Strip */}
          <div className="px-2 py-1.5 bg-[#0b0e14]/90 border-b border-white/8 flex items-center gap-1.5 shrink-0">
            <div className="flex items-center gap-1 overflow-x-auto rig-scroll flex-1">
              {CAMERA_PRESETS.map((cam) => (
                <button
                  key={cam.id}
                  type="button"
                  onClick={() => onSelectCamera(cam.id)}
                  className={`px-2 py-0.5 text-[10px] font-medium rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeCamera === cam.id
                      ? 'bg-amber-500 text-slate-950 border-amber-500 font-semibold'
                      : 'bg-[#12161f] text-slate-300 border-white/8 hover:text-white hover:border-white/20'
                  }`}
                >
                  {cam.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onToggleAutoFrame}
              title="Automatically focus 3D camera when selecting a slot"
              className={`flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-medium rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                autoFrame
                  ? 'bg-sky-500/15 text-sky-300 border-sky-400/40'
                  : 'bg-[#12161f] text-slate-400 border-white/8 hover:text-slate-200'
              }`}
            >
              <Compass className="w-3 h-3" />
              <span>Auto</span>
            </button>
          </div>

          {/* Compatibility Issues Row (if any) */}
          {metrics.issues.length > 0 && (
            <div className="px-2.5 py-1.5 bg-amber-500/10 border-b border-amber-500/25 text-[11px] space-y-0.5 shrink-0">
              {metrics.issues.map((issue) => (
                <div
                  key={issue.id}
                  className={`flex items-center gap-1.5 font-medium ${
                    issue.severity === 'error'
                      ? 'text-rose-300'
                      : 'text-amber-300'
                  }`}
                >
                  <AlertTriangle className="w-3 h-3 shrink-0" />
                  <span className="truncate">{issue.message}</span>
                </div>
              ))}
            </div>
          )}

          {/* Drawer Scrollable Body */}
          <div className="flex-1 min-h-0 overflow-y-auto rig-scroll p-2.5 space-y-2.5">
            {dockTab === 'cables' ? (
              <div className="space-y-2.5">
                <div className="bg-[#0b0e14]/85 border border-white/10 rounded-lg p-2.5 space-y-1">
                  <div className="flex items-center justify-between text-xs font-semibold text-white">
                    <span>Manual Cable Wiring</span>
                    <span className="font-mono-tabular text-[11px] text-cyan-300">
                      {applicableCables.length - unpluggedCables.length}/
                      {applicableCables.length} Plugged
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 m-0 leading-snug">
                    {selectedPlugSpec
                      ? `Holding ${selectedPlugSpec.plugLabel}. Tap "${selectedPlugSpec.portLabel}" below or tap the cyan port in 3D!`
                      : 'Step 1: Tap a loose plug below (or in 3D). Step 2: Tap its matching port.'}
                  </p>
                </div>

                {applicableCables.length === 0 ? (
                  <div className="text-xs text-slate-400 p-3 bg-[#151b26] rounded-lg border border-white/10">
                    Install components first to wire their power, drive, video,
                    and USB cables.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {applicableCables.map((spec) => {
                      const isConnected = cables[spec.id];
                      const isPlugSelected = selectedPlugCableId === spec.id;

                      return (
                        <div
                          key={spec.id}
                          className={`p-2 rounded-lg border space-y-1.5 ${
                            isConnected
                              ? 'bg-emerald-500/8 border-emerald-500/35'
                              : isPlugSelected
                              ? 'bg-amber-500/12 border-amber-400/60'
                              : 'bg-[#151b26] border-white/10'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span
                                className="w-2.5 h-2.5 rounded-xs shrink-0"
                                style={{ backgroundColor: spec.colorHex }}
                              />
                              <span className="text-xs font-semibold text-white truncate">
                                {spec.label}
                              </span>
                            </div>
                            {isConnected ? (
                              <button
                                type="button"
                                onClick={() => onDisconnectCable(spec.id)}
                                className="px-2 py-0.5 rounded bg-rose-500/15 hover:bg-rose-500/30 border border-rose-400/30 text-[10px] font-medium text-rose-200 flex items-center gap-1 cursor-pointer shrink-0"
                              >
                                <Unplug className="w-3 h-3" />
                                <span>Unplug</span>
                              </button>
                            ) : (
                              <span className="text-[10px] font-mono-tabular text-amber-300 shrink-0">
                                Unplugged
                              </span>
                            )}
                          </div>

                          {!isConnected && (
                            <>
                              <div className="text-[10px] text-rose-300/90 leading-tight">
                                Missing effect: {spec.missingEffect}
                              </div>
                              <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onSelectPlugCable(
                                      isPlugSelected ? null : spec.id,
                                    );
                                    if (!isPlugSelected && autoFrame) {
                                      onSelectCamera(spec.cameraFocus);
                                    }
                                  }}
                                  className={`py-1.5 px-2 rounded text-[11px] font-semibold border cursor-pointer truncate ${
                                    isPlugSelected
                                      ? 'bg-amber-500 text-slate-950 border-amber-300'
                                      : 'bg-[#0b0e14] hover:bg-slate-800 text-slate-200 border-white/15'
                                  }`}
                                >
                                  1. {spec.plugLabel}
                                </button>
                                <button
                                  type="button"
                                  disabled={!isPlugSelected}
                                  onClick={() => onConnectCable(spec.id)}
                                  className={`py-1.5 px-2 rounded text-[11px] font-semibold border truncate ${
                                    isPlugSelected
                                      ? 'bg-cyan-400 hover:bg-cyan-300 text-slate-950 border-cyan-200 cursor-pointer'
                                      : 'bg-[#0b0e14]/60 text-slate-500 border-white/8 cursor-not-allowed'
                                  }`}
                                >
                                  2. {spec.portLabel}
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : dockTab === 'prebuilts' ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-[11px] font-medium text-slate-300">
                    7 Pre-Built Rigs
                  </span>
                  <div className="inline-flex bg-[#0b0e14] border border-white/10 rounded-md p-0.5">
                    <button
                      type="button"
                      onClick={() => setPrebuiltIncludePeripherals(false)}
                      className={`px-2 py-0.5 rounded text-[10px] font-medium cursor-pointer whitespace-nowrap ${
                        !prebuiltIncludePeripherals
                          ? 'bg-slate-800 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Tower Only
                    </button>
                    <button
                      type="button"
                      onClick={() => setPrebuiltIncludePeripherals(true)}
                      className={`px-2 py-0.5 rounded text-[10px] font-medium cursor-pointer whitespace-nowrap ${
                        prebuiltIncludePeripherals
                          ? 'bg-amber-500 text-slate-950 font-semibold'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      +Peripherals
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  {PREBUILT_RIGS.map((preset) => {
                    const slotKeys: (keyof PrebuiltRigPreset['partIds'])[] =
                      prebuiltIncludePeripherals
                        ? [
                            'motherboard',
                            'psu',
                            'cpu',
                            'ram',
                            'ssd',
                            'cooler',
                            'gpu',
                            'monitor',
                            'keyboard',
                            'mouse',
                            'headset',
                            'router',
                          ]
                        : [
                            'motherboard',
                            'psu',
                            'cpu',
                            'ram',
                            'ssd',
                            'cooler',
                            'gpu',
                          ];

                    const rigPrice = slotKeys.reduce((sum, key) => {
                      const part = HARDWARE_CATALOG.find(
                        (p) => p.id === preset.partIds[key],
                      );
                      return sum + (part?.price ?? 0);
                    }, 0);

                    const gpuPart = HARDWARE_CATALOG.find(
                      (p) => p.id === preset.partIds.gpu,
                    );
                    const exceedsBudget =
                      mode === 'career' &&
                      activeContract !== null &&
                      rigPrice > activeContract.maxBudget;

                    return (
                      <div
                        key={preset.id}
                        className="p-2.5 rounded-lg border border-white/10 bg-[#151b26] space-y-2"
                      >
                        <div className="flex items-start gap-2">
                          {gpuPart?.imageUrl && (
                            <img
                              src={gpuPart.imageUrl}
                              alt={gpuPart.name}
                              className="w-11 h-11 object-contain bg-white/95 rounded p-0.5 shrink-0"
                            />
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[10px] font-mono-tabular text-sky-300 truncate">
                                {preset.tierLabel}
                                {preset.dualBoot ? ' · Dual OS' : ''}
                              </span>
                              <span
                                className={`font-mono-tabular text-xs font-semibold shrink-0 ${
                                  exceedsBudget
                                    ? 'text-rose-400'
                                    : 'text-amber-400'
                                }`}
                              >
                                ${rigPrice.toLocaleString()}
                              </span>
                            </div>
                            <div className="text-xs font-semibold text-white truncate">
                              {preset.name}
                            </div>
                            <div className="text-[11px] text-slate-400 line-clamp-2 leading-snug mt-0.5">
                              {preset.summary}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 pt-1 border-t border-white/6">
                          <button
                            type="button"
                            onClick={() =>
                              onLoadPrebuilt(
                                preset,
                                prebuiltIncludePeripherals,
                                false,
                              )
                            }
                            className="flex-1 py-1 px-2 bg-[#0b0e14] hover:bg-slate-800 border border-white/10 rounded text-[11px] font-medium text-slate-200 cursor-pointer whitespace-nowrap"
                          >
                            Load Rig
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onLoadPrebuilt(
                                preset,
                                prebuiltIncludePeripherals,
                                true,
                              )
                            }
                            className="flex-1 py-1 px-2 bg-sky-500 hover:bg-sky-400 rounded text-[11px] font-semibold text-slate-950 cursor-pointer whitespace-nowrap"
                          >
                            Load &amp; Boot
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : dockTab !== 'studio' ? (
              <div className="space-y-2">
                {/* Category Slots Selector */}
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleStepCategory(-1)}
                    title="Previous Slot"
                    className="p-1 rounded-md bg-[#0b0e14] border border-white/10 text-slate-400 hover:text-white hover:border-white/25 transition-colors shrink-0 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>

                  <div className="flex items-center gap-1 overflow-x-auto rig-scroll flex-1">
                    {categorySlots.map((slot) => {
                      const installed = build[slot.id];
                      const isSelected = activeSlot === slot.id;
                      const missingReq = slot.requires?.find((r) => !build[r]);
                      return (
                        <button
                          key={slot.id}
                          type="button"
                          onClick={() => onSelectSlot(slot.id, true)}
                          className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                            isSelected
                              ? 'bg-amber-500/18 border-amber-400 text-white'
                              : installed
                              ? 'bg-[#171d28] border-emerald-500/35 text-slate-200 hover:border-white/25'
                              : missingReq
                              ? 'bg-[#0b0e14] border-white/6 text-slate-500 hover:text-slate-300'
                              : 'bg-[#0b0e14] border-white/10 text-slate-300 hover:text-white'
                          }`}
                        >
                          <span>{slot.shortLabel}</span>
                          {installed && (
                            <Check className="w-3 h-3 text-emerald-400" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleStepCategory(1)}
                    title="Next Slot"
                    className="p-1 rounded-md bg-[#0b0e14] border border-white/10 text-slate-400 hover:text-white hover:border-white/25 transition-colors shrink-0 cursor-pointer"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Next Missing Prompt + Slot Info */}
                <div className="flex items-center justify-between gap-2 text-[11px] bg-[#0b0e14]/70 border border-white/8 rounded-lg px-2.5 py-1.5">
                  <div className="min-w-0">
                    <div className="text-slate-200 font-semibold truncate">
                      {activeSlotMeta.label}
                    </div>
                    <div className="text-[10px] text-slate-400 truncate">
                      {activeSlotMeta.hint}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {installedInSlot && (
                      <button
                        type="button"
                        onClick={() => onRemoveSlot(activeSlot)}
                        title="Remove installed part"
                        className="p-1 rounded bg-rose-500/12 hover:bg-rose-500/25 border border-rose-400/25 text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                    {nextMissingSlot && (
                      <button
                        type="button"
                        onClick={() => onSelectSlot(nextMissingSlot.id, true)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/35 text-[10px] font-medium text-amber-300 cursor-pointer whitespace-nowrap"
                      >
                        <span>Next: {nextMissingSlot.shortLabel}</span>
                        <ArrowRight className="w-2.5 h-2.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Single-Column Part List */}
                <div className="space-y-1.5">
                  {slotParts.map((part) => {
                    const isInstalled = installedInSlot?.id === part.id;
                    const compat = canInstallPart(build, part);
                    const jumpSlotMeta = compat.missingSlot
                      ? SLOT_ORDER.find((s) => s.id === compat.missingSlot)
                      : undefined;
                    const canJumpToFix =
                      !isInstalled && !compat.ok && Boolean(jumpSlotMeta);

                    return (
                      <button
                        key={part.id}
                        type="button"
                        disabled={!compat.ok && !isInstalled && !canJumpToFix}
                        onClick={() => {
                          if (!isInstalled && compat.ok) {
                            onInstallPart(part);
                          } else if (canJumpToFix && compat.missingSlot) {
                            onSelectSlot(compat.missingSlot, true);
                          }
                        }}
                        className={`w-full text-left p-2 rounded-lg border transition-colors flex flex-col gap-1 ${
                          isInstalled
                            ? 'bg-emerald-500/12 border-emerald-400/60 cursor-default'
                            : compat.ok
                            ? 'bg-[#161b24] hover:bg-[#1c2330] border-white/10 hover:border-amber-400/50 cursor-pointer'
                            : canJumpToFix
                            ? 'bg-[#12161f] hover:bg-[#19202d] border-rose-500/25 hover:border-amber-400/50 cursor-pointer'
                            : 'bg-[#0e1218] border-white/5 opacity-60 cursor-not-allowed'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          {part.imageUrl && (
                            <img
                              src={part.imageUrl}
                              alt={`${part.brand} ${part.name}`}
                              className="w-10 h-10 object-contain bg-white/95 rounded p-0.5 shrink-0"
                            />
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="text-[10px] font-mono-tabular text-slate-400">
                              {part.brand}
                            </div>
                            <div className="text-xs font-semibold text-white truncate">
                              {part.name}
                            </div>
                          </div>
                          <div className="font-mono-tabular text-xs font-semibold text-amber-400 shrink-0">
                            ${part.price}
                          </div>
                        </div>

                        <div className="text-[11px] text-slate-400 leading-snug line-clamp-2">
                          {compat.ok || isInstalled ? (
                            part.description
                          ) : (
                            <span className="text-rose-300 inline-flex items-center gap-1">
                              <AlertTriangle className="w-3 h-3 shrink-0" />
                              {compat.reason}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center justify-between pt-1 border-t border-white/6 text-[10px] font-mono-tabular">
                          <span className="text-slate-400 truncate">
                            {getPartFooterMetric(part)}
                          </span>
                          <span
                            className={`font-sans font-medium whitespace-nowrap shrink-0 ${
                              isInstalled
                                ? 'text-emerald-300'
                                : compat.ok
                                ? 'text-amber-300'
                                : canJumpToFix
                                ? 'text-sky-300'
                                : 'text-slate-500'
                            }`}
                          >
                            {isInstalled
                              ? 'Installed'
                              : compat.ok
                              ? 'Install'
                              : canJumpToFix && jumpSlotMeta
                              ? `Go to ${jumpSlotMeta.shortLabel} →`
                              : 'Blocked'}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              /* Case & RGB Studio Tab */
              <div className="space-y-4 py-1">
                {mode === 'sandbox' && (
                  <button
                    type="button"
                    onClick={onLoadSampleRig}
                    className="w-full py-2 px-3 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 rounded-lg text-xs font-semibold text-amber-200 flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                    <span>Load &amp; Boot Flagship Sample Rig</span>
                  </button>
                )}

                <div className="space-y-1.5">
                  <div className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
                    <Wrench className="w-3.5 h-3.5 text-slate-400" />
                    <span>Chassis Finish</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {CASE_FINISHES.map((fin) => (
                      <button
                        key={fin.id}
                        type="button"
                        onClick={() => onChangeCaseFinish(fin.id)}
                        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          caseFinish === fin.id
                            ? 'bg-white/10 border-amber-400 text-white'
                            : 'bg-[#0b0e14] border-white/10 text-slate-400 hover:text-white'
                        }`}
                      >
                        <span
                          className="w-3 h-3 rounded-sm border border-white/25"
                          style={{ backgroundColor: fin.swatchHex }}
                        />
                        <span>{fin.name.split(' ')[1]}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-xs font-medium text-slate-300">
                    ARGB Illumination (Case &amp; Desk)
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {RGB_PRESETS.map((rgb) => (
                      <button
                        key={rgb.id}
                        type="button"
                        onClick={() => onChangeRgbPreset(rgb.id)}
                        className={`flex items-center gap-1.5 px-2 py-1 rounded-lg border text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          rgbPreset === rgb.id
                            ? 'bg-white/10 border-amber-400 text-white'
                            : 'bg-[#0b0e14] border-white/10 text-slate-400 hover:text-white'
                        }`}
                      >
                        <span
                          className="w-3 h-3 rounded-sm"
                          style={{
                            background:
                              rgb.id === 'spectrum'
                                ? 'linear-gradient(135deg, #f59e0b, #38bdf8, #a855f7)'
                                : rgb.hex,
                          }}
                        />
                        <span>{rgb.name.split(' ')[0]}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-300">
                      Exploded Case View
                    </span>
                    <span className="font-mono-tabular text-amber-400">
                      {Math.round(explodedFactor * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={explodedFactor}
                    onChange={(e) => onChangeExploded(parseFloat(e.target.value))}
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span>Slides internal tower parts outward</span>
                    {explodedFactor > 0 && (
                      <button
                        type="button"
                        onClick={() => onChangeExploded(0)}
                        className="text-amber-300 hover:text-amber-200 cursor-pointer"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </aside>
      )}

      {/* Multi-Touch Free Roam Controls (hidden when using monitor, BIOS, shop, or menus) */}
      {navigationMode === 'freeroam' && !shopOpen && !hideFreeRoamControls && (
        <>
          {onOpenPhone && (
            <div className="absolute top-14 right-3 pointer-events-auto z-30">
              <button
                type="button"
                onClick={onOpenPhone}
                title="Open Smartphone"
                className="w-12 h-12 rounded-full bg-gradient-to-tr from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 border-2 border-purple-300 text-white flex items-center justify-center shadow-2xl transition-transform active:scale-95 cursor-pointer"
              >
                <Phone className="w-5 h-5" />
              </button>
            </div>
          )}
          <FreeRoamControls
            actionState={freeRoamAction}
            joystickSize={joystickSize}
            onMove={onFreeRoamMove}
            onPickUp={onFreeRoamPickUp}
            onDrop={onFreeRoamDrop}
            onOpen={onFreeRoamOpen}
            onRotate={onFreeRoamRotate}
            onJump={onFreeRoamJump}
            onCrouch={onFreeRoamCrouch}
            onToggleDoor={onFreeRoamToggleDoor}
          />
        </>
      )}

      {/* Standalone RigForge PC Parts Shop Modal */}
      {shopOpen && (
        <div className="absolute inset-0 z-40 pointer-events-auto bg-black/75 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
          <div className="w-full max-w-6xl h-[90%] rounded-xl border border-white/15 bg-[#0e131d] shadow-2xl overflow-hidden flex flex-col">
            <div className="h-10 bg-[#0b1019] border-b border-white/10 px-4 flex items-center justify-between text-xs text-slate-300 shrink-0">
              <div className="flex items-center gap-2 font-medium">
                <ShoppingBag className="w-3.5 h-3.5 text-[#ff9f1c]" />
                <span>
                  RigForge Parts Shop ·{' '}
                  {mode === 'sandbox'
                    ? 'Sandbox ($0 Free Delivery)'
                    : 'Workshop Door Delivery'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShopOpen(false)}
                className="flex items-center gap-1 px-2.5 py-1 bg-white/10 hover:bg-white/20 text-white rounded cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Close</span>
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-hidden">
              <RigForgePartsShop
                build={build}
                onInstallPart={onInstallPart}
                onInstallParts={onInstallParts}
                onOrderDelivery={(parts) => {
                  onOrderDelivery?.(parts);
                  setShopOpen(false);
                }}
                sandboxFree={mode === 'sandbox'}
                looseParts={looseParts}
                onSellLoosePart={onSellLoosePart}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
});
