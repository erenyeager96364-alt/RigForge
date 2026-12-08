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
      <div className="bg-[#0e1b34] border-b border-sky-400/25 px-3 py-2 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="text-amber-400 font-bold tracking-wider text-sm">
            RIGFORGE UEFI BIOS
          </span>
          <span className="text-xs text-slate-400">v2.40 x64</span>
        </div>
        <div className="text-xs text-slate-300 flex items-center gap-3">
          <span>CPU {metrics.cpuTempIdleC}°C</span>
          <span>VCore {vcoreLive}V</span>
          <span>{metrics.fanRpm} RPM</span>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="bg-[#0c162b] border-b border-white/10 px-3 flex items-center gap-1 overflow-x-auto rig-scroll">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setTab(t.id);
              setSelectedRow(0);
            }}
            className={`px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
              tab === t.id
                ? 'border-amber-400 text-amber-300 bg-white/5'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {statusBanner && (
        <div className="bg-emerald-500/15 border-b border-emerald-400/30 px-3 py-1 text-xs text-emerald-300">
          {statusBanner}
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto rig-scroll p-3 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="sm:col-span-2 bg-[#0b152a] border border-sky-400/20 rounded-md p-3 space-y-2.5">
          {tab === 'main' && (
            <div className="space-y-3 text-xs">
              <div className="text-amber-300 font-semibold border-b border-white/10 pb-1.5">
                System Inventory
              </div>
              <div className="grid grid-cols-2 gap-y-2 gap-x-4">
                <span className="text-slate-400">BIOS Vendor</span>
                <span className="text-white">RigForge Firmware Corp. v2.40</span>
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
                    ? `${build.ssd.brand} ${build.ssd.name} (${nvmeDrive?.partitions.length ?? 0} partitions)`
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
            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
                <span className="text-amber-300 font-semibold">
                  Frequency, Voltage &amp; Memory Overclocking
                </span>
                <span
                  className={
                    ocUnsafe ? 'text-rose-400 font-semibold' : 'text-emerald-400'
                  }
                >
                  {ocUnsafe ? 'UNSAFE OC — CRASH RISK' : 'Stability Nominal'}
                </span>
              </div>

              {/* Row 0: CPU Multiplier Offset */}
              <div
                onClick={() => setSelectedRow(0)}
                className={`flex items-center justify-between p-2.5 rounded border cursor-pointer ${
                  selectedRow === 0
                    ? 'bg-sky-500/15 border-amber-400'
                    : 'bg-[#091122] border-white/10'
                }`}
              >
                <div>
                  <div className="text-white font-semibold">
                    CPU Ratio Offset
                  </div>
                  <div className="text-slate-400 text-[11px]">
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
                    className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 border border-white/15 rounded text-white cursor-pointer"
                  >
                    -0.1
                  </button>
                  <span className="w-18 text-center text-amber-300 font-semibold">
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
                    className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 border border-white/15 rounded text-white cursor-pointer"
                  >
                    +0.1
                  </button>
                </div>
              </div>

              {/* Row 1: VCore Voltage Offset */}
              <div
                onClick={() => setSelectedRow(1)}
                className={`flex items-center justify-between p-2.5 rounded border cursor-pointer ${
                  selectedRow === 1
                    ? 'bg-sky-500/15 border-amber-400'
                    : 'bg-[#091122] border-white/10'
                }`}
              >
                <div>
                  <div className="text-white font-semibold">
                    CPU VCore Offset
                  </div>
                  <div className="text-slate-400 text-[11px]">
                    Supports higher clocks; raises heat &amp; wattage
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
                    className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 border border-white/15 rounded text-white cursor-pointer"
                  >
                    -10mV
                  </button>
                  <span className="w-18 text-center text-amber-300 font-semibold">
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
                    className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 border border-white/15 rounded text-white cursor-pointer"
                  >
                    +10mV
                  </button>
                </div>
              </div>

              {/* Row 2: RAM Profile */}
              <div
                onClick={() => setSelectedRow(2)}
                className={`p-2.5 rounded border space-y-2 cursor-pointer ${
                  selectedRow === 2
                    ? 'bg-sky-500/15 border-amber-400'
                    : 'bg-[#091122] border-white/10'
                }`}
              >
                <div className="text-white font-semibold">
                  DDR5 Memory Profile
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                  {RAM_PROFILES.map((prof) => (
                    <button
                      key={prof.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedRow(2);
                        setDraft((p) => ({ ...p, ramProfile: prof.id }));
                      }}
                      className={`px-2.5 py-1.5 rounded border text-[11px] text-left transition-colors cursor-pointer ${
                        draft.ramProfile === prof.id
                          ? 'bg-amber-500 text-slate-950 border-amber-400 font-semibold'
                          : 'bg-slate-900 text-slate-300 border-white/10 hover:text-white'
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
            <div className="space-y-3 text-xs">
              <div className="text-amber-300 font-semibold border-b border-white/10 pb-1.5">
                Boot Priority &amp; Security
              </div>

              <div className="space-y-2">
                {draft.bootOrder.map((dev, idx) => (
                  <div
                    key={dev}
                    onClick={() => setSelectedRow(idx)}
                    className={`flex items-center justify-between gap-2 p-2.5 rounded border ${
                      selectedRow === idx
                        ? 'bg-sky-500/15 border-amber-400'
                        : 'bg-[#091122] border-white/10'
                    }`}
                  >
                    <div>
                      <span className="text-amber-400 font-semibold mr-2">
                        Option #{idx + 1}
                      </span>
                      <span className="text-white">{BOOT_LABELS[dev]}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveBootItem(idx, -1)}
                        className="px-2 py-1 bg-slate-800 hover:bg-slate-700 disabled:opacity-35 border border-white/15 rounded text-[11px] cursor-pointer"
                      >
                        Up
                      </button>
                      <button
                        type="button"
                        disabled={idx === draft.bootOrder.length - 1}
                        onClick={() => moveBootItem(idx, 1)}
                        className="px-2 py-1 bg-slate-800 hover:bg-slate-700 disabled:opacity-35 border border-white/15 rounded text-[11px] cursor-pointer"
                      >
                        Down
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedRow(3);
                    setDraft((p) => ({ ...p, secureBoot: !p.secureBoot }));
                  }}
                  className={`flex items-center justify-between p-2.5 rounded border cursor-pointer ${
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
                  className={`flex items-center justify-between p-2.5 rounded border cursor-pointer ${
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
                  className="px-4 py-2 bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold rounded cursor-pointer"
                >
                  Save &amp; Boot RigForge Live USB Installer
                </button>
              </div>
            </div>
          )}

          {tab === 'monitor' && (
            <div className="space-y-3 text-xs">
              <div className="text-amber-300 font-semibold border-b border-white/10 pb-1.5">
                Sensors &amp; Smart Fan Curve Control
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <div className="p-2 bg-[#091122] border border-white/10 rounded">
                  <div className="text-slate-400">CPU Temp</div>
                  <div className="text-sm text-amber-300 font-semibold">
                    {metrics.cpuTempIdleC}°C
                  </div>
                </div>
                <div className="p-2 bg-[#091122] border border-white/10 rounded">
                  <div className="text-slate-400">GPU Temp</div>
                  <div className="text-sm text-sky-300 font-semibold">
                    {metrics.gpuTempIdleC}°C
                  </div>
                </div>
                <div className="p-2 bg-[#091122] border border-white/10 rounded">
                  <div className="text-slate-400">CPU VCore</div>
                  <div className="text-sm text-white font-semibold">
                    {vcoreLive} V
                  </div>
                </div>
                <div className="p-2 bg-[#091122] border border-white/10 rounded">
                  <div className="text-slate-400">+12V Rail</div>
                  <div className="text-sm text-emerald-300 font-semibold">
                    12.048 V
                  </div>
                </div>
                <div className="p-2 bg-[#091122] border border-white/10 rounded">
                  <div className="text-slate-400">+5V / +3.3V</div>
                  <div className="text-sm text-emerald-300 font-semibold">
                    5.02V / 3.31V
                  </div>
                </div>
                <div className="p-2 bg-[#091122] border border-white/10 rounded">
                  <div className="text-slate-400">System Fans</div>
                  <div className="text-sm text-white font-semibold">
                    {metrics.fanRpm} RPM
                  </div>
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-slate-300 font-semibold">
                    Shared Fan Curve Profile
                  </span>
                  <div className="flex items-center gap-1.5">
                    {(['silent', 'balanced', 'performance'] as const).map(
                      (m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setFanPreset(m)}
                          className={`px-2.5 py-1 rounded border capitalize cursor-pointer ${
                            draft.fanCurveMode === m
                              ? 'bg-amber-500 text-slate-950 border-amber-400 font-semibold'
                              : 'bg-slate-900 text-slate-300 border-white/10'
                          }`}
                        >
                          {m}
                        </button>
                      ),
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-2 pt-1">
                  {[40, 55, 70, 85].map((temp, idx) => (
                    <div
                      key={temp}
                      className="p-2 bg-[#091122] border border-white/10 rounded space-y-1.5"
                    >
                      <div className="flex justify-between text-[11px]">
                        <span className="text-slate-400">{temp}°C</span>
                        <span className="text-amber-300">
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
                        className="w-full accent-amber-500 cursor-pointer"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'exit' && (
            <div className="space-y-2.5 text-xs">
              <div className="text-amber-300 font-semibold border-b border-white/10 pb-1.5">
                Exit &amp; Firmware Options
              </div>
              <button
                type="button"
                onClick={() => onSaveAndExit(draft)}
                className={`w-full text-left p-3 rounded border cursor-pointer ${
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
                className={`w-full text-left p-3 rounded border cursor-pointer ${
                  selectedRow === 1
                    ? 'bg-sky-500/20 text-white border-amber-400'
                    : 'bg-[#091122] text-slate-300 border-white/10 hover:border-white/30'
                }`}
              >
                Discard Changes &amp; Exit (Esc)
              </button>
              <button
                type="button"
                onClick={handleResetDefaults}
                className={`w-full text-left p-3 rounded border cursor-pointer ${
                  selectedRow === 2
                    ? 'bg-sky-500/20 text-white border-amber-400'
                    : 'bg-[#091122] text-slate-300 border-white/10 hover:border-white/30'
                }`}
              >
                Load Optimized Defaults (F9)
              </button>
            </div>
          )}
        </div>

        {/* Right Side Firmware Help & Telemetry Summary */}
        <div className="bg-[#0b152a] border border-sky-400/20 rounded-md p-3 flex flex-col justify-between text-xs space-y-3">
          <div className="space-y-2">
            <div className="text-amber-300 font-semibold border-b border-white/10 pb-1.5">
              Live Telemetry Summary
            </div>
            <div className="space-y-1.5 text-slate-300">
              <div className="flex justify-between">
                <span className="text-slate-400">Est. Load Power</span>
                <span>
                  {metrics.estimatedDrawW}W / {metrics.psuCapacityW}W
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Boot Priority #1</span>
                <span className="text-sky-300 uppercase">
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
                  className={ocUnsafe ? 'text-rose-400' : 'text-emerald-400'}
                >
                  {ocUnsafe ? 'Unstable' : 'Safe'}
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-2 pt-3 border-t border-white/10 text-[11px] text-slate-400">
            <div className="text-slate-300 font-semibold">Keyboard &amp; Mouse</div>
            <div>Tab / Arrows: Switch &amp; Tune</div>
            <div>F9: Load Defaults</div>
            <div>F10: Save &amp; Reboot</div>
            <div>Esc: Discard &amp; Exit</div>
          </div>
        </div>
      </div>

      {/* Bottom Key Legend Bar */}
      <div className="bg-[#0e1b34] border-t border-sky-400/25 px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300">
        <span>RigForge UEFI Setup</span>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleResetDefaults}
            className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 rounded border border-white/10 cursor-pointer"
          >
            F9 Defaults
          </button>
          <button
            type="button"
            onClick={onDiscardAndExit}
            className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 rounded border border-white/10 cursor-pointer"
          >
            Esc Exit
          </button>
          <button
            type="button"
            onClick={() => onSaveAndExit(draft)}
            className="px-3 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold rounded cursor-pointer"
          >
            F10 Save &amp; Exit
          </button>
        </div>
      </div>
    </div>
  );
}
