import { useCallback, useEffect, useState } from 'react';
import { FAN_CURVE_PRESETS } from '../../data/catalog';
import {
  BiosSettings,
  BootDeviceId,
  BuildMetrics,
  InstalledBuild,
  RamProfileId,
  StorageDrive,
} from '../../types/hardware';
import { DEFAULT_BIOS_SETTINGS } from '../../data/catalog';

interface BiosScreenProps {
  build: InstalledBuild;
  metrics: BuildMetrics;
  bios: BiosSettings;
  drives: StorageDrive[];
  keyboardConnected?: boolean;
  driveConnected?: boolean;
  onSaveAndExit: (nextBios: BiosSettings) => void;
  onDiscardAndExit: () => void;
  onBootUsb: (nextBios: BiosSettings) => void;
}

type BiosTab = 'main' | 'tweaker' | 'boot' | 'monitor' | 'exit';

const TABS: { id: BiosTab; label: string }[] = [
  { id: 'main', label: 'Main' },
  { id: 'tweaker', label: 'Tweaker' },
  { id: 'boot', label: 'Boot' },
  { id: 'monitor', label: 'Monitor & Fans' },
  { id: 'exit', label: 'Save & Exit' },
];

const BOOT_LABELS: Record<BootDeviceId, string> = {
  nvme: 'NVMe0 — Primary M.2 Solid State Drive',
  usb: 'USB0 — RigForge Live Installer (32GB)',
  network: 'PXE IPv4 — Network Boot Agent',
};

const RAM_PROFILES: { id: RamProfileId; label: string }[] = [
  { id: 'jedec-4800', label: 'JEDEC 4800 MT/s (Safe)' },
  { id: 'xmp-expo', label: 'XMP / EXPO Rated Speed' },
  { id: 'manual-tight', label: 'Manual Tight (+7% Perf)' },
];

export function BiosScreen({
  build,
  metrics,
  bios,
  drives,
  keyboardConnected = true,
  driveConnected = true,
  onSaveAndExit,
  onDiscardAndExit,
  onBootUsb,
}: BiosScreenProps) {
  const [tab, setTab] = useState<BiosTab>('main');
  const [draft, setDraft] = useState<BiosSettings>(() => ({
    ...bios,
    bootOrder: [...bios.bootOrder],
    fanCurvePoints: [...bios.fanCurvePoints] as [number, number, number, number],
  }));
  const [selectedRow, setSelectedRow] = useState(0);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const cycleTab = useCallback((dir: -1 | 1) => {
    setTab((prev) => {
      const idx = TABS.findIndex((t) => t.id === prev);
      const next = (idx + dir + TABS.length) % TABS.length;
      setSelectedRow(0);
      return TABS[next].id;
    });
  }, []);

  const handleResetDefaults = useCallback(() => {
    setDraft({
      ...DEFAULT_BIOS_SETTINGS,
      bootOrder: [...DEFAULT_BIOS_SETTINGS.bootOrder],
      fanCurvePoints: [...DEFAULT_BIOS_SETTINGS.fanCurvePoints] as [
        number,
        number,
        number,
        number,
      ],
    });
    setStatusBanner('Loaded RigForge Optimized Defaults.');
  }, []);

  const moveBootItem = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= draft.bootOrder.length) return;
    const nextOrder = [...draft.bootOrder];
    const tmp = nextOrder[index];
    nextOrder[index] = nextOrder[target];
    nextOrder[target] = tmp;
    setDraft((prev) => ({ ...prev, bootOrder: nextOrder }));
  };

  const setFanPreset = (mode: 'silent' | 'balanced' | 'performance') => {
    setDraft((prev) => ({
      ...prev,
      fanCurveMode: mode,
      fanCurvePoints: [...FAN_CURVE_PRESETS[mode]] as [
        number,
        number,
        number,
        number,
      ],
    }));
  };

  const adjustFanPoint = (idx: number, val: number) => {
    const next = [...draft.fanCurvePoints] as [number, number, number, number];
    next[idx] = Math.max(20, Math.min(100, val));
    setDraft((prev) => ({
      ...prev,
      fanCurveMode: 'custom',
      fanCurvePoints: next,
    }));
  };

  // Full keyboard navigation in BIOS
  useEffect(() => {
    if (!keyboardConnected) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F10') {
        e.preventDefault();
        onSaveAndExit(draft);
        return;
      }
      if (e.key === 'F9') {
        e.preventDefault();
        handleResetDefaults();
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        onDiscardAndExit();
        return;
      }
      if (e.key === 'Tab') {
        e.preventDefault();
        cycleTab(e.shiftKey ? -1 : 1);
        return;
      }
      if (e.key === 'ArrowLeft') {
        if (tab === 'tweaker') {
          e.preventDefault();
          if (selectedRow === 0) {
            setDraft((p) => ({
              ...p,
              cpuMultiplierOffset: Math.max(-4, p.cpuMultiplierOffset - 1),
            }));
          } else if (selectedRow === 1) {
            setDraft((p) => ({
              ...p,
              cpuVoltageOffsetMv: Math.max(-100, p.cpuVoltageOffsetMv - 10),
            }));
          } else if (selectedRow === 2) {
            const idx = RAM_PROFILES.findIndex((r) => r.id === draft.ramProfile);
            const next = RAM_PROFILES[(idx + 2) % 3].id;
            setDraft((p) => ({ ...p, ramProfile: next }));
          }
        } else {
          e.preventDefault();
          cycleTab(-1);
        }
        return;
      }
      if (e.key === 'ArrowRight') {
        if (tab === 'tweaker') {
          e.preventDefault();
          if (selectedRow === 0) {
            setDraft((p) => ({
              ...p,
              cpuMultiplierOffset: Math.min(8, p.cpuMultiplierOffset + 1),
            }));
          } else if (selectedRow === 1) {
            setDraft((p) => ({
              ...p,
              cpuVoltageOffsetMv: Math.min(180, p.cpuVoltageOffsetMv + 10),
            }));
          } else if (selectedRow === 2) {
            const idx = RAM_PROFILES.findIndex((r) => r.id === draft.ramProfile);
            const next = RAM_PROFILES[(idx + 1) % 3].id;
            setDraft((p) => ({ ...p, ramProfile: next }));
          }
        } else {
          e.preventDefault();
          cycleTab(1);
        }
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedRow((r) => Math.max(0, r - 1));
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedRow((r) => Math.min(4, r + 1));
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        if (tab === 'exit') {
          if (selectedRow === 0) onSaveAndExit(draft);
          else if (selectedRow === 1) onDiscardAndExit();
          else if (selectedRow === 2) handleResetDefaults();
        } else if (tab === 'boot') {
          if (selectedRow === 3) {
            setDraft((p) => ({ ...p, secureBoot: !p.secureBoot }));
          } else if (selectedRow === 4) {
            setDraft((p) => ({ ...p, fastBoot: !p.fastBoot }));
          }
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    keyboardConnected,
    tab,
    draft,
    selectedRow,
    cycleTab,
    handleResetDefaults,
    onSaveAndExit,
    onDiscardAndExit,
  ]);

  const vcoreLive = (1.22 + draft.cpuVoltageOffsetMv / 1000).toFixed(3);
  const cpuPart = build.cpu?.slot === 'cpu' ? build.cpu : undefined;
  const ocClockPreview = cpuPart
    ? (cpuPart.boostClockGhz + draft.cpuMultiplierOffset * 0.1).toFixed(2)
    : '0.00';

  const ocUnsafe =
    draft.cpuMultiplierOffset > (build.motherboard?.slot === 'motherboard' && build.motherboard.vrmTier === 3 ? 6 : 4) ||
    draft.cpuVoltageOffsetMv > 140 ||
    (draft.cpuMultiplierOffset >= 3 &&
      draft.cpuVoltageOffsetMv < (draft.cpuMultiplierOffset - 1) * 18 - 25);

  const nvmeDrive = drives.find((d) => d.id === 'nvme0');

  return (
    <div className="w-full h-full bg-[#091224] text-slate-100 flex flex-col font-mono-tabular select-none overflow-hidden">
      {/* Top UEFI Header */}
      <div className="bg-[#0e1b34] border-b border-sky-400/25 px-3 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-amber-400 font-bold tracking-wider text-base">
            RIGFORGE UEFI BIOS
          </span>
          <span className="text-xs text-slate-400">v2.40</span>
        </div>
        <div className="text-xs text-slate-200 flex items-center gap-2.5">
          {!keyboardConnected && (
            <span className="text-amber-300 font-semibold">No USB KB</span>
          )}
          <span>CPU {metrics.cpuTempIdleC}°C</span>
          <span>{vcoreLive}V</span>
          <span>{metrics.fanRpm} RPM</span>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="bg-[#0c162b] border-b border-white/10 px-2 flex items-center gap-1 overflow-x-auto rig-scroll shrink-0">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setTab(t.id);
              setSelectedRow(0);
            }}
            className={`min-h-[42px] px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
              tab === t.id
                ? 'border-amber-400 text-amber-300 bg-white/8'
                : 'border-transparent text-slate-300 hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {statusBanner && (
        <div className="bg-emerald-500/15 border-b border-emerald-400/30 px-3 py-1.5 text-xs text-emerald-300 shrink-0">
          {statusBanner}
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto rig-scroll p-3 grid grid-cols-1 @md:grid-cols-3 gap-3">
        <div className="@md:col-span-2 bg-[#0b152a] border border-sky-400/20 rounded-lg p-3 space-y-3">
          {tab === 'main' && (
            <div className="space-y-3 text-sm">
              <div className="text-amber-300 font-bold border-b border-white/10 pb-1.5">
                System Inventory
              </div>
              <div className="grid grid-cols-2 gap-y-2.5 gap-x-3 text-xs">
                <span className="text-slate-400">BIOS Vendor</span>
                <span className="text-white">RigForge Firmware v2.40</span>
                <span className="text-slate-400">Motherboard</span>
                <span className="text-white">
                  {build.motherboard
                    ? `${build.motherboard.brand} ${build.motherboard.name} (${build.motherboard.slot === 'motherboard' ? build.motherboard.socket : ''})`
                    : 'Not Detected'}
                </span>
                <span className="text-slate-400">Processor</span>
                <span className="text-white">
                  {build.cpu
                    ? `${build.cpu.brand} ${build.cpu.name} @ ${ocClockPreview} GHz`
                    : 'Not Detected'}
                </span>
                <span className="text-slate-400">Memory Installed</span>
                <span className="text-white">
                  {build.ram && build.ram.slot === 'ram'
                    ? `${build.ram.capacityGb} GB DDR5-${metrics.effectiveRamSpeedMhz}`
                    : 'Not Detected'}
                </span>
                <span className="text-slate-400">Graphics Adapter</span>
                <span className="text-white">
                  {build.gpu
                    ? `${build.gpu.brand} ${build.gpu.name}`
                    : 'Not Detected'}
                </span>
                <span className="text-slate-400">Primary NVMe0</span>
                <span className="text-white">
                  {build.ssd
                    ? driveConnected
                      ? `${build.ssd.brand} ${build.ssd.name} (${nvmeDrive?.partitions.length ?? 0} partitions)`
                      : 'Drive Cable Unplugged — Not Detected'
                    : 'Empty M.2 Slot'}
                </span>
                <span className="text-slate-400">USB0 Boot Device</span>
                <span className="text-sky-300">
                  RigForge Live USB Installer (32 GB)
                </span>
              </div>
            </div>
          )}

          {tab === 'tweaker' && (
            <div className="space-y-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-1.5">
                <span className="text-amber-300 font-bold">
                  OC &amp; Memory Tuning
                </span>
                <span
                  className={`text-xs font-semibold ${
                    ocUnsafe ? 'text-rose-400' : 'text-emerald-400'
                  }`}
                >
                  {ocUnsafe ? 'UNSAFE OC — CRASH RISK' : 'Stability Nominal'}
                </span>
              </div>

              {/* Row 0: CPU Multiplier Offset */}
              <div
                onClick={() => setSelectedRow(0)}
                className={`flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg border cursor-pointer ${
                  selectedRow === 0
                    ? 'bg-sky-500/15 border-amber-400'
                    : 'bg-[#091122] border-white/10'
                }`}
              >
                <div>
                  <div className="text-white font-semibold">
                    CPU Ratio Offset
                  </div>
                  <div className="text-slate-400 text-xs">
                    Target Boost: {ocClockPreview} GHz
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedRow(0);
                      setDraft((p) => ({
                        ...p,
                        cpuMultiplierOffset: Math.max(
                          -4,
                          p.cpuMultiplierOffset - 1,
                        ),
                      }));
                    }}
                    className="min-h-[44px] min-w-[56px] px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-white/15 rounded-lg text-white font-bold cursor-pointer"
                  >
                    -0.1
                  </button>
                  <span className="w-20 text-center text-amber-300 font-bold text-xs">
                    {draft.cpuMultiplierOffset >= 0 ? '+' : ''}
                    {(draft.cpuMultiplierOffset * 100).toFixed(0)} MHz
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedRow(0);
                      setDraft((p) => ({
                        ...p,
                        cpuMultiplierOffset: Math.min(
                          8,
                          p.cpuMultiplierOffset + 1,
                        ),
                      }));
                    }}
                    className="min-h-[44px] min-w-[56px] px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-white/15 rounded-lg text-white font-bold cursor-pointer"
                  >
                    +0.1
                  </button>
                </div>
              </div>

              {/* Row 1: VCore Voltage Offset */}
              <div
                onClick={() => setSelectedRow(1)}
                className={`flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg border cursor-pointer ${
                  selectedRow === 1
                    ? 'bg-sky-500/15 border-amber-400'
                    : 'bg-[#091122] border-white/10'
                }`}
              >
                <div>
                  <div className="text-white font-semibold">
                    CPU VCore Offset
                  </div>
                  <div className="text-slate-400 text-xs">
                    Supports higher clocks; adds heat
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedRow(1);
                      setDraft((p) => ({
                        ...p,
                        cpuVoltageOffsetMv: Math.max(
                          -100,
                          p.cpuVoltageOffsetMv - 10,
                        ),
                      }));
                    }}
                    className="min-h-[44px] min-w-[62px] px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-white/15 rounded-lg text-white font-bold text-xs cursor-pointer"
                  >
                    -10mV
                  </button>
                  <span className="w-20 text-center text-amber-300 font-bold text-xs">
                    {draft.cpuVoltageOffsetMv >= 0 ? '+' : ''}
                    {draft.cpuVoltageOffsetMv} mV
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedRow(1);
                      setDraft((p) => ({
                        ...p,
                        cpuVoltageOffsetMv: Math.min(
                          180,
                          p.cpuVoltageOffsetMv + 10,
                        ),
                      }));
                    }}
                    className="min-h-[44px] min-w-[62px] px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-white/15 rounded-lg text-white font-bold text-xs cursor-pointer"
                  >
                    +10mV
                  </button>
                </div>
              </div>

              {/* Row 2: RAM Profile */}
              <div
                onClick={() => setSelectedRow(2)}
                className={`p-2.5 rounded-lg border space-y-2 cursor-pointer ${
                  selectedRow === 2
                    ? 'bg-sky-500/15 border-amber-400'
                    : 'bg-[#091122] border-white/10'
                }`}
              >
                <div className="text-white font-semibold">
                  DDR5 Memory Profile
                </div>
                <div className="grid grid-cols-1 @sm:grid-cols-3 gap-2">
                  {RAM_PROFILES.map((prof) => (
                    <button
                      key={prof.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedRow(2);
                        setDraft((p) => ({ ...p, ramProfile: prof.id }));
                      }}
                      className={`min-h-[44px] px-3 py-2 rounded-lg border text-xs text-left transition-colors cursor-pointer ${
                        draft.ramProfile === prof.id
                          ? 'bg-amber-500 text-slate-950 border-amber-400 font-bold'
                          : 'bg-slate-900 text-slate-200 border-white/10 hover:text-white'
                      }`}
                    >
                      {prof.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'boot' && (
            <div className="space-y-3 text-sm">
              <div className="text-amber-300 font-bold border-b border-white/10 pb-1.5">
                Boot Priority &amp; Security
              </div>

              <div className="space-y-2">
                {draft.bootOrder.map((dev, idx) => (
                  <div
                    key={dev}
                    onClick={() => setSelectedRow(idx)}
                    className={`flex items-center justify-between gap-2 p-2.5 rounded-lg border ${
                      selectedRow === idx
                        ? 'bg-sky-500/15 border-amber-400'
                        : 'bg-[#091122] border-white/10'
                    }`}
                  >
                    <div className="text-xs">
                      <span className="text-amber-400 font-bold mr-2">
                        #{idx + 1}
                      </span>
                      <span className="text-white font-semibold">{BOOT_LABELS[dev]}</span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveBootItem(idx, -1)}
                        className="min-h-[40px] px-3 py-1 bg-slate-800 hover:bg-slate-700 disabled:opacity-35 border border-white/15 rounded-md text-xs font-semibold cursor-pointer"
                      >
                        Up
                      </button>
                      <button
                        type="button"
                        disabled={idx === draft.bootOrder.length - 1}
                        onClick={() => moveBootItem(idx, 1)}
                        className="min-h-[40px] px-3 py-1 bg-slate-800 hover:bg-slate-700 disabled:opacity-35 border border-white/15 rounded-md text-xs font-semibold cursor-pointer"
                      >
                        Down
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 @sm:grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedRow(3);
                    setDraft((p) => ({ ...p, secureBoot: !p.secureBoot }));
                  }}
                  className={`min-h-[44px] flex items-center justify-between p-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                    selectedRow === 3
                      ? 'bg-sky-500/15 border-amber-400'
                      : 'border-white/10 bg-[#091122] hover:border-amber-400/50'
                  }`}
                >
                  <span>Secure Boot</span>
                  <span
                    className={
                      draft.secureBoot ? 'text-emerald-400' : 'text-amber-400'
                    }
                  >
                    {draft.secureBoot ? 'Enabled' : 'Disabled'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedRow(4);
                    setDraft((p) => ({ ...p, fastBoot: !p.fastBoot }));
                  }}
                  className={`min-h-[44px] flex items-center justify-between p-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                    selectedRow === 4
                      ? 'bg-sky-500/15 border-amber-400'
                      : 'border-white/10 bg-[#091122] hover:border-amber-400/50'
                  }`}
                >
                  <span>Fast POST</span>
                  <span
                    className={
                      draft.fastBoot ? 'text-emerald-400' : 'text-slate-400'
                    }
                  >
                    {draft.fastBoot ? 'Enabled' : 'Disabled'}
                  </span>
                </button>
              </div>

              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => onBootUsb(draft)}
                  className="min-h-[46px] w-full px-4 py-2 bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm rounded-lg cursor-pointer"
                >
                  Save &amp; Boot RigForge Live USB Installer
                </button>
              </div>
            </div>
          )}

          {tab === 'monitor' && (
            <div className="space-y-3 text-sm">
              <div className="text-amber-300 font-bold border-b border-white/10 pb-1.5">
                Sensors &amp; Fan Curves
              </div>

              <div className="grid grid-cols-2 @sm:grid-cols-3 gap-2 text-xs">
                <div className="p-2.5 bg-[#091122] border border-white/10 rounded-lg">
                  <div className="text-slate-400">CPU Temp</div>
                  <div className="text-base text-amber-300 font-bold">
                    {metrics.cpuTempIdleC}°C
                  </div>
                </div>
                <div className="p-2.5 bg-[#091122] border border-white/10 rounded-lg">
                  <div className="text-slate-400">GPU Temp</div>
                  <div className="text-base text-sky-300 font-bold">
                    {metrics.gpuTempIdleC}°C
                  </div>
                </div>
                <div className="p-2.5 bg-[#091122] border border-white/10 rounded-lg">
                  <div className="text-slate-400">CPU VCore</div>
                  <div className="text-base text-white font-bold">
                    {vcoreLive} V
                  </div>
                </div>
                <div className="p-2.5 bg-[#091122] border border-white/10 rounded-lg">
                  <div className="text-slate-400">+12V Rail</div>
                  <div className="text-base text-emerald-300 font-bold">
                    12.048 V
                  </div>
                </div>
                <div className="p-2.5 bg-[#091122] border border-white/10 rounded-lg">
                  <div className="text-slate-400">+5V / +3.3V</div>
                  <div className="text-base text-emerald-300 font-bold">
                    5.02V / 3.31V
                  </div>
                </div>
                <div className="p-2.5 bg-[#091122] border border-white/10 rounded-lg">
                  <div className="text-slate-400">System Fans</div>
                  <div className="text-base text-white font-bold">
                    {metrics.fanRpm} RPM
                  </div>
                </div>
              </div>

              <div className="space-y-2.5 pt-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-slate-200 font-semibold text-xs">
                    Shared Fan Curve Profile
                  </span>
                  <div className="flex items-center gap-1.5">
                    {(['silent', 'balanced', 'performance'] as const).map(
                      (m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setFanPreset(m)}
                          className={`min-h-[40px] px-3 py-1.5 rounded-lg border text-xs capitalize cursor-pointer ${
                            draft.fanCurveMode === m
                              ? 'bg-amber-500 text-slate-950 border-amber-400 font-bold'
                              : 'bg-slate-900 text-slate-200 border-white/10'
                          }`}
                        >
                          {m}
                        </button>
                      ),
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 @sm:grid-cols-4 gap-2 pt-1">
                  {[40, 55, 70, 85].map((temp, idx) => (
                    <div
                      key={temp}
                      className="p-2.5 bg-[#091122] border border-white/10 rounded-lg space-y-2"
                    >
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-400">{temp}°C</span>
                        <span className="text-amber-300 font-bold">
                          {draft.fanCurvePoints[idx]}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={20}
                        max={100}
                        value={draft.fanCurvePoints[idx]}
                        onChange={(e) =>
                          adjustFanPoint(idx, parseInt(e.target.value, 10))
                        }
                        className="w-full h-5 accent-amber-500 cursor-pointer"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'exit' && (
            <div className="space-y-3 text-sm">
              <div className="text-amber-300 font-bold border-b border-white/10 pb-1.5">
                Exit &amp; Firmware Options
              </div>
              <button
                type="button"
                onClick={() => onSaveAndExit(draft)}
                className={`w-full min-h-[48px] text-left px-4 py-3 rounded-lg border cursor-pointer ${
                  selectedRow === 0
                    ? 'bg-amber-500 text-slate-950 border-amber-400 font-bold'
                    : 'bg-[#091122] text-white border-white/10 hover:border-amber-400'
                }`}
              >
                Save Changes &amp; Reboot (F10)
              </button>
              <button
                type="button"
                onClick={onDiscardAndExit}
                className={`w-full min-h-[48px] text-left px-4 py-3 rounded-lg border cursor-pointer ${
                  selectedRow === 1
                    ? 'bg-sky-500/20 text-white border-amber-400 font-semibold'
                    : 'bg-[#091122] text-slate-200 border-white/10 hover:border-white/30'
                }`}
              >
                Discard Changes &amp; Exit (Esc)
              </button>
              <button
                type="button"
                onClick={handleResetDefaults}
                className={`w-full min-h-[48px] text-left px-4 py-3 rounded-lg border cursor-pointer ${
                  selectedRow === 2
                    ? 'bg-sky-500/20 text-white border-amber-400 font-semibold'
                    : 'bg-[#091122] text-slate-200 border-white/10 hover:border-white/30'
                }`}
              >
                Load Optimized Defaults (F9)
              </button>
            </div>
          )}
        </div>

        {/* Right Side Firmware Help & Telemetry Summary */}
        <div className="bg-[#0b152a] border border-sky-400/20 rounded-lg p-3 flex flex-col justify-between text-xs space-y-3">
          <div className="space-y-2">
            <div className="text-amber-300 font-bold border-b border-white/10 pb-1.5">
              Live Telemetry Summary
            </div>
            <div className="space-y-1.5 text-slate-200">
              <div className="flex justify-between">
                <span className="text-slate-400">Est. Load Power</span>
                <span>
                  {metrics.estimatedDrawW}W / {metrics.psuCapacityW}W
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Boot Priority #1</span>
                <span className="text-sky-300 uppercase font-semibold">
                  {draft.bootOrder[0]}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Secure Boot</span>
                <span>{draft.secureBoot ? 'Enabled' : 'Disabled'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">CPU Clock</span>
                <span>{ocClockPreview} GHz</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">OC Status</span>
                <span
                  className={ocUnsafe ? 'text-rose-400 font-bold' : 'text-emerald-400 font-bold'}
                >
                  {ocUnsafe ? 'Unstable' : 'Safe'}
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-1.5 pt-2.5 border-t border-white/10 text-xs text-slate-400">
            <div className="text-slate-300 font-semibold">Controls</div>
            <div>Tap tabs &amp; +/- buttons · F9 Defaults · F10 Save · Esc Exit</div>
          </div>
        </div>
      </div>

      {/* Bottom Key Legend Bar */}
      <div className="bg-[#0e1b34] border-t border-sky-400/25 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-200 shrink-0">
        <span className="hidden @sm:inline font-semibold">RigForge UEFI</span>
        <div className="flex items-center gap-2 ml-auto">
          <button
            type="button"
            onClick={handleResetDefaults}
            className="min-h-[42px] px-3 py-1.5 bg-slate-800 hover:bg-slate-700 rounded-lg border border-white/15 font-semibold cursor-pointer"
          >
            F9 Defaults
          </button>
          <button
            type="button"
            onClick={onDiscardAndExit}
            className="min-h-[42px] px-3 py-1.5 bg-slate-800 hover:bg-slate-700 rounded-lg border border-white/15 font-semibold cursor-pointer"
          >
            Esc Exit
          </button>
          <button
            type="button"
            onClick={() => onSaveAndExit(draft)}
            className="min-h-[42px] px-4 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-lg cursor-pointer"
          >
            F10 Save &amp; Exit
          </button>
        </div>
      </div>
    </div>
  );
}
