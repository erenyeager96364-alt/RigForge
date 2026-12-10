import {
  Activity,
  AlertTriangle,
  Check,
  CheckCircle2,
  Coins,
  Copy,
  Cpu,
  Fan,
  Flame,
  Gamepad2,
  HardDrive,
  Info,
  Palette,
  Play,
  Plus,
  RefreshCw,
  ShieldAlert,
  Square,
  Thermometer,
  Trash2,
  Zap,
} from 'lucide-react';
import { ReactNode, useEffect, useState } from 'react';
import { soundEngine } from '../../audio/synth';
import { FAN_CURVE_PRESETS, RGB_PRESETS } from '../../data/catalog';
import {
  BiosSettings,
  BuildMetrics,
  CoolerPart,
  CpuPart,
  DiskPartition,
  FanCurveMode,
  ForgePlayGameId,
  GpuPart,
  GraphicsQualityPreset,
  InstalledBuild,
  MonitorPart,
  MotherboardPart,
  OsId,
  PsuPart,
  RamPart,
  RgbEffectId,
  RgbPresetId,
  SsdPart,
  SystemSoftwareState,
} from '../../types/hardware';
import { computeFanDutyAtTemp } from '../../utils/simulation';
import { ForgeMarkApp } from './ForgeMarkApp';
import { ForgePlayApp } from './ForgePlayApp';

export type SharedAppId =
  | 'sysinfo'
  | 'forgemark'
  | 'forgeplay'
  | 'hwmonitor'
  | 'stress'
  | 'diskmgr'
  | 'rgb'
  | 'fans'
  | 'miner';

export interface SharedAppContext {
  os: OsId;
  build: InstalledBuild;
  metrics: BuildMetrics;
  bios: BiosSettings;
  software: SystemSoftwareState;
  rgbPreset: RgbPresetId;
  rgbEffect: RgbEffectId;
  stressLoad: number;
  driveConnected?: boolean;
  internetConnected?: boolean;
  downloadSpeedMbps?: number;
  isFullscreenGameActive?: boolean;
  onUpdateBios: (updater: (prev: BiosSettings) => BiosSettings) => void;
  onUpdateSoftware: (
    updater: (prev: SystemSoftwareState) => SystemSoftwareState,
  ) => void;
  onChangeRgbPreset: (id: RgbPresetId) => void;
  onChangeRgbEffect: (eff: RgbEffectId) => void;
  onTriggerCrash: (reason: string) => void;
  onStressLoadChange: (load: number) => void;
  onLaunchFullscreenGame?: (
    gameId: ForgePlayGameId,
    quality: GraphicsQualityPreset,
  ) => void;
  onGamingLoadChange?: (load: number) => void;
  onUnlockAchievement?: (id: string) => void;
}

function Sparkline({
  values,
  max,
  color,
}: {
  values: number[];
  max: number;
  color: string;
}) {
  const w = 220;
  const h = 44;
  const points = values
    .map((v, i) => {
      const x = (i / Math.max(1, values.length - 1)) * w;
      const y = h - Math.min(1, Math.max(0, v / max)) * (h - 6) - 3;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-11 bg-[#080c14] rounded border border-white/8">
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  );
}

function HardwareMonitorApp({
  build,
  metrics,
  bios,
  software,
  stressLoad,
}: Pick<
  SharedAppContext,
  'build' | 'metrics' | 'bios' | 'software' | 'stressLoad'
>) {
  const [samples, setSamples] = useState<
    {
      cpuTemp: number;
      gpuTemp: number;
      usage: number;
      fanRpm: number;
      powerW: number;
      clockGhz: number;
    }[]
  >(() =>
    Array.from({ length: 24 }, () => ({
      cpuTemp: metrics.cpuTempIdleC,
      gpuTemp: metrics.gpuTempIdleC,
      usage: 6,
      fanRpm: metrics.fanRpm,
      powerW: 72,
      clockGhz: metrics.effectiveCpuClockGhz,
    })),
  );

  useEffect(() => {
    const id = window.setInterval(() => {
      const malwareLoad = software.malware.reduce(
        (s, m) => s + m.cpuPenaltyPct,
        0,
      );
      const totalUsage = Math.min(
        100,
        Math.round(5 + malwareLoad + stressLoad * 92 + (Math.random() * 4 - 2)),
      );
      const loadRatio = totalUsage / 100;
      const cpuTemp = Math.round(
        metrics.cpuTempIdleC +
          (metrics.cpuTempLoadC - metrics.cpuTempIdleC) * loadRatio +
          (Math.random() * 2 - 1),
      );
      const gpuTemp = Math.round(
        metrics.gpuTempIdleC +
          (metrics.gpuTempLoadC - metrics.gpuTempIdleC) * loadRatio +
          (Math.random() * 2 - 1),
      );
      const duty = computeFanDutyAtTemp(cpuTemp, bios.fanCurvePoints);
      const fanRpm = Math.round(520 + (duty / 100) * 1780);
      const powerW = Math.round(
        68 + (metrics.estimatedDrawW - 68) * loadRatio + (Math.random() * 8 - 4),
      );
      const clockGhz = Number(
        (
          metrics.effectiveCpuClockGhz *
          (cpuTemp > 90 ? 0.86 : 0.94 + loadRatio * 0.06)
        ).toFixed(2),
      );

      setSamples((prev) => [
        ...prev.slice(1),
        { cpuTemp, gpuTemp, usage: totalUsage, fanRpm, powerW, clockGhz },
      ]);
    }, 650);

    return () => window.clearInterval(id);
  }, [metrics, bios.fanCurvePoints, software.malware, stressLoad]);

  const latest = samples[samples.length - 1];
  const psu = build.psu?.slot === 'psu' ? (build.psu as PsuPart) : undefined;

  return (
    <div className="p-4 space-y-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold text-white flex items-center gap-1.5">
          <Activity className="w-4 h-4 text-emerald-400" />
          <span>Live Hardware Telemetry</span>
        </span>
        <span className="font-mono-tabular text-xs text-slate-400">
          {stressLoad > 0 ? 'STRESS LOAD ACTIVE' : 'LIVE POLLING 650ms'}
        </span>
      </div>

      <div className="grid grid-cols-1 @sm:grid-cols-2 gap-3">
        <div className="p-3 bg-[#121928] border border-white/10 rounded-lg space-y-1.5">
          <div className="flex justify-between font-mono-tabular text-xs">
            <span className="text-slate-300">CPU Temp</span>
            <span className="text-amber-400 font-bold">{latest.cpuTemp}°C</span>
          </div>
          <Sparkline values={samples.map((s) => s.cpuTemp)} max={105} color="#f59e0b" />
        </div>

        <div className="p-3 bg-[#121928] border border-white/10 rounded-lg space-y-1.5">
          <div className="flex justify-between font-mono-tabular text-xs">
            <span className="text-slate-300">GPU Temp</span>
            <span className="text-sky-400 font-bold">{latest.gpuTemp}°C</span>
          </div>
          <Sparkline values={samples.map((s) => s.gpuTemp)} max={100} color="#38bdf8" />
        </div>

        <div className="p-3 bg-[#121928] border border-white/10 rounded-lg space-y-1.5">
          <div className="flex justify-between font-mono-tabular text-xs">
            <span className="text-slate-300">Compute Usage · Clock</span>
            <span className="text-emerald-400 font-bold">
              {latest.usage}% · {latest.clockGhz} GHz
            </span>
          </div>
          <Sparkline values={samples.map((s) => s.usage)} max={100} color="#10b981" />
        </div>

        <div className="p-3 bg-[#121928] border border-white/10 rounded-lg space-y-1.5">
          <div className="flex justify-between font-mono-tabular text-xs">
            <span className="text-slate-300">Fan RPM · Power</span>
            <span className="text-purple-300 font-bold">
              {latest.fanRpm} RPM · {latest.powerW}W{psu ? ` / ${psu.capacityW}W` : ''}
            </span>
          </div>
          <Sparkline
            values={samples.map((s) => s.powerW)}
            max={Math.max(400, metrics.psuCapacityW || 850)}
            color="#c084fc"
          />
        </div>
      </div>
    </div>
  );
}

function StressTestApp({
  build,
  metrics,
  bios,
  onTriggerCrash,
  onStressLoadChange,
}: Pick<
  SharedAppContext,
  'build' | 'metrics' | 'bios' | 'onTriggerCrash' | 'onStressLoadChange'
>) {
  const [mode, setMode] = useState<'combined' | 'cpu' | 'gpu'>('combined');
  const [active, setActive] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [statusMsg, setStatusMsg] = useState<string>('Ready to torture-test cooling, VRM, OC, and PSU rails.');

  const cooler = build.cooler?.slot === 'cooler' ? (build.cooler as CoolerPart) : undefined;
  const cpu = build.cpu?.slot === 'cpu' ? (build.cpu as CpuPart) : undefined;
  const psu = build.psu?.slot === 'psu' ? (build.psu as PsuPart) : undefined;

  useEffect(() => {
    if (!active) {
      onStressLoadChange(0);
      return;
    }
    const id = window.setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);

    return () => {
      window.clearInterval(id);
      onStressLoadChange(0);
    };
  }, [active, onStressLoadChange]);

  useEffect(() => {
    if (!active || elapsedSec === 0) return;
    const ramp = Math.min(1, elapsedSec / 4);
    onStressLoadChange(ramp);

    const loadTemp =
      metrics.cpuTempIdleC +
      (metrics.cpuTempLoadC - metrics.cpuTempIdleC) * ramp;

    if (elapsedSec >= 2 && metrics.ocStability === 'unstable') {
      setActive(false);
      onStressLoadChange(0);
      onTriggerCrash('CLOCK_WATCHDOG_OVERCLOCK_TIMEOUT');
      return;
    }
    if (elapsedSec >= 3 && psu && metrics.estimatedDrawW > psu.capacityW * 0.96) {
      setActive(false);
      onStressLoadChange(0);
      onTriggerCrash('PSU_OVER_CURRENT_PROTECTION_TRIP');
      return;
    }
    if (elapsedSec >= 4 && loadTemp > 100) {
      setActive(false);
      onStressLoadChange(0);
      onTriggerCrash('THERMAL_LIMIT_EXCEEDED_PROCHOT');
      return;
    }

    if (loadTemp >= 88) {
      setStatusMsg(
        `Thermal throttling active (${Math.round(loadTemp)}°C). Increase fan curve or upgrade cooler!`,
      );
    } else {
      setStatusMsg(
        `Running ${mode.toUpperCase()} torture test — rails & thermals holding steady.`,
      );
    }
  }, [active, elapsedSec, mode, metrics, psu, onTriggerCrash, onStressLoadChange]);

  const ramp = active ? Math.min(1, elapsedSec / 4) : 0;
  const liveCpuTemp = Math.round(
    metrics.cpuTempIdleC + (metrics.cpuTempLoadC - metrics.cpuTempIdleC) * ramp,
  );
  const liveGpuTemp = Math.round(
    metrics.gpuTempIdleC + (metrics.gpuTempLoadC - metrics.gpuTempIdleC) * ramp,
  );
  const liveDraw = Math.round(75 + (metrics.estimatedDrawW - 75) * ramp);
  const throttling = liveCpuTemp >= 88 || (cpu && cooler && cpu.wattage > cooler.coolingCapacityW);

  return (
    <div className="p-4 space-y-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'combined', label: 'Combined Torture' },
              { id: 'cpu', label: 'CPU Burn' },
              { id: 'gpu', label: 'GPU Raster' },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              disabled={active}
              onClick={() => setMode(m.id)}
              className={`min-h-[42px] px-3 py-2 rounded-lg text-xs font-medium cursor-pointer ${
                mode === m.id
                  ? 'bg-rose-500 text-white font-semibold'
                  : 'bg-[#121928] text-slate-300'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            if (active) {
              setActive(false);
              setStatusMsg('Stress test stopped by user.');
            } else {
              setElapsedSec(0);
              setActive(true);
            }
          }}
          className={`min-h-[42px] px-4 py-2 rounded-lg font-bold text-xs flex items-center gap-1.5 cursor-pointer ${
            active
              ? 'bg-slate-200 text-slate-950'
              : 'bg-rose-500 hover:bg-rose-400 text-white'
          }`}
        >
          {active ? <Square className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          <span>{active ? `Stop (${elapsedSec}s)` : 'Start Stress Test'}</span>
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2 font-mono-tabular">
        <div className="p-3 bg-[#121928] border border-white/10 rounded-lg">
          <div className="text-xs text-slate-400 flex items-center gap-1">
            <Thermometer className="w-4 h-4 text-amber-400" />
            <span>CPU</span>
          </div>
          <div className={`text-lg font-bold ${liveCpuTemp > 88 ? 'text-rose-400' : 'text-white'}`}>
            {liveCpuTemp}°C
          </div>
        </div>
        <div className="p-3 bg-[#121928] border border-white/10 rounded-lg">
          <div className="text-xs text-slate-400 flex items-center gap-1">
            <Flame className="w-4 h-4 text-sky-400" />
            <span>GPU</span>
          </div>
          <div className="text-lg font-bold text-white">{liveGpuTemp}°C</div>
        </div>
        <div className="p-3 bg-[#121928] border border-white/10 rounded-lg">
          <div className="text-xs text-slate-400 flex items-center gap-1">
            <Zap className="w-4 h-4 text-emerald-400" />
            <span>Draw</span>
          </div>
          <div className="text-lg font-bold text-white">
            {liveDraw}W {psu ? `/ ${psu.capacityW}W` : ''}
          </div>
        </div>
      </div>

      <div
        className={`p-3 rounded-lg border flex items-start gap-2 text-xs ${
          metrics.ocStability === 'unstable' || throttling
            ? 'bg-amber-500/12 border-amber-400/35 text-amber-200'
            : 'bg-[#121928] border-white/10 text-slate-300'
        }`}
      >
        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
        <div>
          <div className="font-semibold text-white text-sm">
            OC Stability: {metrics.ocStability.toUpperCase()} · BIOS Curve:{' '}
            {bios.fanCurveMode.toUpperCase()}
          </div>
          <div className="mt-0.5">{statusMsg}</div>
        </div>
      </div>
    </div>
  );
}

function DiskManagerApp({
  build,
  software,
  driveConnected = true,
  onUpdateSoftware,
}: Pick<SharedAppContext, 'build' | 'software' | 'driveConnected' | 'onUpdateSoftware'>) {
  const ssd = build.ssd?.slot === 'ssd' ? (build.ssd as SsdPart) : undefined;
  const nvmeOnline = Boolean(ssd && driveConnected);

  const [cloneProgress, setCloneProgress] = useState<number | null>(null);
  const [cloneStatus, setCloneStatus] = useState<string | null>(null);
  const [confirmErase, setConfirmErase] = useState<{
    driveId: 'nvme0' | 'usb0';
    partId: string;
    label: string;
  } | null>(null);

  const handleStartClone = (type: 'clone' | 'backup' | 'restore') => {
    soundEngine.playClick();
    setCloneProgress(0);
    setCloneStatus(
      type === 'clone'
        ? 'Cloning NVMe0 block-by-block to Live USB...'
        : type === 'backup'
        ? 'Creating compressed system image backup (.rfimg)...'
        : 'Restoring partitions from backup image...',
    );

    let p = 0;
    const interval = window.setInterval(() => {
      p += 15;
      if (p >= 100) {
        window.clearInterval(interval);
        setCloneProgress(100);
        soundEngine.playInstall();
        setCloneStatus(
          type === 'clone'
            ? '✅ Disk clone completed successfully!'
            : type === 'backup'
            ? '✅ System image backup saved to /home/builder/backup.rfimg!'
            : '✅ Partitions restored successfully!',
        );
        setTimeout(() => {
          setCloneProgress(null);
          setCloneStatus(null);
        }, 3500);
      } else {
        setCloneProgress(p);
      }
    }, 250);
  };

  const formatPartition = (driveId: 'nvme0' | 'usb0', partId: string) => {
    onUpdateSoftware((prev) => ({
      ...prev,
      drives: prev.drives.map((d) =>
        d.id !== driveId
          ? d
          : {
              ...d,
              partitions: d.partitions.map((p) =>
                p.id === partId ? { ...p, usedGb: 0.1, os: undefined } : p,
              ),
            },
      ),
    }));
  };

  const deletePartition = (driveId: 'nvme0' | 'usb0', partId: string) => {
    onUpdateSoftware((prev) => ({
      ...prev,
      drives: prev.drives.map((d) =>
        d.id !== driveId
          ? d
          : {
              ...d,
              partitions: d.partitions.filter((p) => p.id !== partId),
            },
      ),
    }));
  };

  const addDataPartition = () => {
    onUpdateSoftware((prev) => ({
      ...prev,
      drives: prev.drives.map((d) => {
        if (d.id !== 'nvme0') return d;
        const allocated = d.partitions.reduce((s, p) => s + p.sizeGb, 0);
        const free = d.totalGb - allocated;
        if (free < 20) return d;
        const nextPart: DiskPartition = {
          id: `p-${Date.now()}`,
          label: 'Scratch Volume',
          sizeGb: free,
          usedGb: 0.2,
          fs: 'NTFS',
        };
        return { ...d, partitions: [...d.partitions, nextPart] };
      }),
    }));
  };

  return (
    <div className="p-4 space-y-3 text-sm">
      {!nvmeOnline && (
        <div className="p-3 rounded-lg bg-amber-500/15 border border-amber-400/35 text-amber-200 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
          <span>
            {ssd
              ? 'NVMe0 data cable is unplugged — plug the Drive cable to access internal partitions.'
              : 'No internal NVMe SSD installed.'}
          </span>
        </div>
      )}

      {/* Disk Utilities Bar: Cloning, Backup, Restore */}
      <div className="p-3 bg-[#121928] border border-white/10 rounded-xl space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-semibold text-white text-sm flex items-center gap-1.5">
            <Copy className="w-4 h-4 text-sky-400" />
            <span>Disk Cloning &amp; Image Backup Tools</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleStartClone('clone')}
              disabled={!nvmeOnline || cloneProgress !== null}
              className="min-h-[42px] px-3 py-2 bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/30 text-sky-200 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-40"
            >
              Clone NVMe → USB
            </button>
            <button
              type="button"
              onClick={() => handleStartClone('backup')}
              disabled={!nvmeOnline || cloneProgress !== null}
              className="min-h-[42px] px-3 py-2 bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/30 text-amber-200 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-40"
            >
              Backup Image
            </button>
            <button
              type="button"
              onClick={() => handleStartClone('restore')}
              disabled={!nvmeOnline || cloneProgress !== null}
              className="min-h-[42px] px-3 py-2 bg-purple-500/20 hover:bg-purple-500/35 border border-purple-400/30 text-purple-200 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-40"
            >
              Restore Image
            </button>
          </div>
        </div>

        {cloneProgress !== null && (
          <div className="space-y-1.5 pt-1">
            <div className="flex justify-between text-xs text-slate-300">
              <span>{cloneStatus}</span>
              <span className="font-mono-tabular font-bold text-sky-300">{cloneProgress}%</span>
            </div>
            <div className="w-full h-2.5 bg-black/50 rounded-full overflow-hidden border border-white/10">
              <div
                className="h-full bg-gradient-to-r from-sky-400 to-emerald-400 transition-all duration-200"
                style={{ width: `${cloneProgress}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Format Confirmation Dialog Warning */}
      {confirmErase && (
        <div className="p-3.5 bg-rose-950/85 border border-rose-500/50 rounded-xl space-y-2.5 text-rose-100 animate-fade-in">
          <div className="flex items-center gap-2 font-bold text-rose-300 text-sm">
            <ShieldAlert className="w-4 h-4 text-rose-400" />
            <span>Warning: Permanent Data Erasure</span>
          </div>
          <div className="text-xs">
            Formatting <strong>{confirmErase.label}</strong> will erase all installed operating systems, files, and partitions on this volume. Are you sure you want to proceed?
          </div>
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                formatPartition(confirmErase.driveId, confirmErase.partId);
                setConfirmErase(null);
                soundEngine.playInstall();
              }}
              className="min-h-[42px] px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white font-bold rounded-lg cursor-pointer text-xs"
            >
              Confirm Erase
            </button>
            <button
              type="button"
              onClick={() => setConfirmErase(null)}
              className="min-h-[42px] px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg cursor-pointer text-xs"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {software.drives
        .filter((drive) => drive.id !== 'nvme0' || nvmeOnline)
        .map((drive) => {
        const allocated = drive.partitions.reduce((s, p) => s + p.sizeGb, 0);
        const unallocated = Math.max(0, drive.totalGb - allocated);
        return (
          <div
            key={drive.id}
            className="p-3.5 bg-[#121928] border border-white/10 rounded-lg space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <HardDrive className="w-4 h-4 text-sky-400" />
                <div>
                  <div className="font-bold text-white text-sm">
                    {drive.id.toUpperCase()} · {drive.id === 'nvme0' && ssd ? `${ssd.brand} ${ssd.name}` : drive.name}
                  </div>
                  <div className="text-xs font-mono-tabular text-slate-400">
                    {drive.bus} · {drive.totalGb} GB · Health {drive.healthPct}% · {drive.tempC}°C
                  </div>
                </div>
              </div>

              {drive.id === 'nvme0' && unallocated >= 20 && (
                <button
                  type="button"
                  onClick={addDataPartition}
                  className="min-h-[40px] px-3 py-1.5 bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs rounded-lg flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Volume ({unallocated} GB)</span>
                </button>
              )}
            </div>

            {/* Partition Capacity Bar */}
            <div className="h-4 w-full bg-[#090d16] rounded overflow-hidden flex border border-white/10">
              {drive.partitions.map((p) => {
                const widthPct = Math.max(4, (p.sizeGb / Math.max(1, drive.totalGb)) * 100);
                const color =
                  p.os === 'pane-os'
                    ? 'bg-sky-500'
                    : p.os === 'tux-lab'
                    ? 'bg-orange-500'
                    : p.fs === 'FAT32'
                    ? 'bg-amber-400'
                    : 'bg-emerald-500';
                return (
                  <div
                    key={p.id}
                    style={{ width: `${widthPct}%` }}
                    title={`${p.label} (${p.sizeGb} GB)`}
                    className={`${color} h-full border-r border-slate-950`}
                  />
                );
              })}
            </div>

            <div className="space-y-2">
              {drive.partitions.map((p) => (
                <div
                  key={p.id}
                  className="px-3 py-2 bg-[#0b101a] border border-white/8 rounded-lg flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-xs"
                >
                  <div>
                    <span className="font-sans font-semibold text-white text-sm">{p.label}</span>
                    <span className="text-slate-400 ml-2">
                      {p.fs} · {p.usedGb}/{p.sizeGb} GB
                    </span>
                    {p.os && (
                      <span className="ml-2 text-xs px-2 py-0.5 rounded bg-sky-500/20 text-sky-300">
                        {p.os === 'pane-os' ? 'Pane OS' : 'Tux Lab'}
                      </span>
                    )}
                  </div>
                  {drive.id === 'nvme0' && (
                    <div className="flex items-center gap-1.5">
                      {p.os && (
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateSoftware((prev) => ({
                              ...prev,
                              defaultBootOs: p.os!,
                            }))
                          }
                          className={`min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs cursor-pointer ${
                            software.defaultBootOs === p.os
                              ? 'bg-emerald-500/20 text-emerald-300 font-semibold'
                              : 'bg-slate-800 text-slate-300'
                          }`}
                        >
                          {software.defaultBootOs === p.os ? 'Default Boot' : 'Set Default'}
                        </button>
                      )}
                      {p.label !== 'EFI System' && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmErase({
                                driveId: drive.id,
                                partId: p.id,
                                label: p.label,
                              })
                            }
                            className="min-h-[38px] px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs cursor-pointer"
                          >
                            Format
                          </button>
                          <button
                            type="button"
                            onClick={() => deletePartition(drive.id, p.id)}
                            aria-label="Delete Partition"
                            className="min-h-[38px] min-w-[38px] p-2 bg-rose-500/20 hover:bg-rose-500/35 text-rose-300 rounded-lg flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function MiningApp({
  build,
  internetConnected = true,
  onGamingLoadChange,
  onUnlockAchievement,
}: Pick<
  SharedAppContext,
  'build' | 'internetConnected' | 'onGamingLoadChange' | 'onUnlockAchievement'
>) {
  const gpu = build.gpu?.slot === 'gpu' ? (build.gpu as GpuPart) : undefined;
  const [mining, setMining] = useState(false);
  const [minedBtc, setMinedBtc] = useState(0.0142);
  const [btcPrice] = useState(68420);
  const [exchangeSuccess, setExchangeSuccess] = useState<string | null>(null);

  const hashRateMh = gpu
    ? gpu.id.includes('5090')
      ? 135
      : gpu.id.includes('4090')
      ? 110
      : gpu.id.includes('7800xt')
      ? 68
      : 32
    : 3.5;

  const powerImpactW = mining ? (gpu?.wattage ?? 45) : 0;
  const tempImpactC = mining ? (gpu ? 22 : 12) : 0;

  useEffect(() => {
    if (!internetConnected && mining) {
      setMining(false);
    }
  }, [internetConnected, mining]);

  useEffect(() => {
    if (!mining || !internetConnected) {
      onGamingLoadChange?.(0);
      return;
    }
    onGamingLoadChange?.(0.85);
    const interval = window.setInterval(() => {
      const yieldPerSec = (hashRateMh / 100) * 0.0000018;
      setMinedBtc((b) => b + yieldPerSec);
    }, 1200);
    return () => {
      window.clearInterval(interval);
      onGamingLoadChange?.(0);
    };
  }, [mining, internetConnected, hashRateMh, onGamingLoadChange]);

  const handleToggleMining = () => {
    if (!internetConnected) {
      soundEngine.playError();
      return;
    }
    soundEngine.playClick();
    setMining((m) => {
      const next = !m;
      if (next) {
        onUnlockAchievement?.('crypto_miner');
      }
      return next;
    });
  };

  const handleExchange = () => {
    if (minedBtc < 0.0005) return;
    const earnedCash = Math.round(minedBtc * btcPrice);
    soundEngine.playSell();
    setExchangeSuccess(`Exchanged ${minedBtc.toFixed(5)} BTC for +$${earnedCash.toLocaleString()} Cash!`);
    setMinedBtc(0);
    setTimeout(() => setExchangeSuccess(null), 4000);
  };

  return (
    <div className="p-4 space-y-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
        <div className="flex items-center gap-2">
          <Coins className="w-5 h-5 text-yellow-400" />
          <div>
            <div className="font-bold text-white text-base">RigForge Crypto Miner v3.2</div>
            <div className="text-xs text-slate-400">GPU Accelerated Proof-of-Work Node</div>
          </div>
        </div>
        <button
          type="button"
          disabled={!internetConnected}
          onClick={handleToggleMining}
          className={`min-h-[44px] px-4 py-2 rounded-xl font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-lg active:scale-95 transition-transform disabled:opacity-40 ${
            mining
              ? 'bg-rose-500 hover:bg-rose-400 text-white'
              : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
          }`}
        >
          {mining ? <Square className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
          <span>{!internetConnected ? 'Pool Offline' : mining ? 'Stop Mining' : 'Start Mining'}</span>
        </button>
      </div>

      {!internetConnected && (
        <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-400/35 text-rose-200 text-xs font-semibold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>Internet Offline — Mining pool unreachable. Connect a router via LAN or Wi-Fi and select an ISP plan.</span>
        </div>
      )}

      {exchangeSuccess && (
        <div className="p-3 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{exchangeSuccess}</span>
        </div>
      )}

      {/* Hardware Telemetry Cards */}
      <div className="grid grid-cols-2 @sm:grid-cols-4 gap-2.5">
        <div className="p-3 bg-[#121928] border border-white/10 rounded-xl space-y-1">
          <div className="text-xs text-slate-400 uppercase">GPU Device</div>
          <div className="font-bold text-white text-sm truncate">{gpu ? gpu.name : 'Integrated / None'}</div>
          <div className="text-xs text-slate-400">{gpu ? `${gpu.vramGb}GB VRAM` : 'Basic Video'}</div>
        </div>
        <div className="p-3 bg-[#121928] border border-white/10 rounded-xl space-y-1">
          <div className="text-xs text-slate-400 uppercase">Hashing Speed</div>
          <div className="text-base font-bold font-mono-tabular text-yellow-400">
            {mining ? `${hashRateMh} MH/s` : '0.0 MH/s'}
          </div>
          <div className="text-xs text-slate-400">{mining ? 'Active Threads' : 'Idle'}</div>
        </div>
        <div className="p-3 bg-[#121928] border border-white/10 rounded-xl space-y-1">
          <div className="text-xs text-slate-400 uppercase">Thermal / Power</div>
          <div className="text-base font-bold font-mono-tabular text-rose-400">
            {mining ? `+${tempImpactC}°C · +${powerImpactW}W` : 'Nominal'}
          </div>
          <div className="text-xs text-slate-400">{mining ? 'Heavy Compute' : 'Idle'}</div>
        </div>
        <div className="p-3 bg-[#121928] border border-white/10 rounded-xl space-y-1">
          <div className="text-xs text-slate-400 uppercase">BTC Price</div>
          <div className="text-base font-bold font-mono-tabular text-emerald-400">
            ${btcPrice.toLocaleString()}
          </div>
          <div className="text-xs text-slate-400">Live USD</div>
        </div>
      </div>

      {/* Mining Earnings & Wallet Exchange */}
      <div className="p-4 bg-gradient-to-r from-yellow-500/10 via-[#121928] to-amber-500/10 border border-yellow-500/25 rounded-2xl space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs text-yellow-300 font-semibold uppercase">Mined Crypto Balance</div>
            <div className="text-2xl font-bold font-mono-tabular text-white flex flex-wrap items-center gap-2">
              <span>{minedBtc.toFixed(6)} BTC</span>
              <span className="text-xs text-slate-300 font-normal">
                (≈ ${(minedBtc * btcPrice).toFixed(2)} USD)
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={handleExchange}
            disabled={minedBtc < 0.0005}
            className="min-h-[44px] px-4 py-2 bg-yellow-500 hover:bg-yellow-400 disabled:opacity-40 text-slate-950 font-bold rounded-xl text-xs cursor-pointer active:scale-95 transition-transform"
          >
            Exchange BTC for Cash
          </button>
        </div>

        <div className="text-xs text-slate-400">
          ⚠️ Note: Sustained mining increases daily workshop electricity bills and raises hardware temperatures. Ensure adequate cooling fan curves are set in BIOS or Fan Control.
        </div>
      </div>
    </div>
  );
}

function FanControlApp({
  metrics,
  bios,
  onUpdateBios,
}: Pick<SharedAppContext, 'metrics' | 'bios' | 'onUpdateBios'>) {
  const applyPreset = (mode: Exclude<FanCurveMode, 'custom'>) => {
    onUpdateBios((prev) => ({
      ...prev,
      fanCurveMode: mode,
      fanCurvePoints: [...FAN_CURVE_PRESETS[mode]] as [number, number, number, number],
    }));
  };

  const setPoint = (idx: number, val: number) => {
    onUpdateBios((prev) => {
      const next = [...prev.fanCurvePoints] as [number, number, number, number];
      next[idx] = val;
      return { ...prev, fanCurveMode: 'custom', fanCurvePoints: next };
    });
  };

  const temps = [40, 55, 70, 85];

  return (
    <div className="p-4 space-y-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold text-white flex items-center gap-1.5">
          <Fan className="w-4 h-4 text-cyan-400" />
          <span>Synced BIOS &amp; Chassis Fan Curve</span>
        </span>
        <span className="font-mono-tabular text-xs text-cyan-300">
          {metrics.fanDutyPct}% · {metrics.fanRpm} RPM · {metrics.noiseDba} dBA
        </span>
      </div>

      <div className="grid grid-cols-2 @sm:grid-cols-4 gap-2">
        {(['silent', 'balanced', 'performance'] as const).map((mode) => (
          <button
            key={mode}
            type="button"
            onClick={() => applyPreset(mode)}
            className={`min-h-[42px] py-2 rounded-lg border capitalize text-xs font-medium cursor-pointer ${
              bios.fanCurveMode === mode
                ? 'bg-cyan-500/20 border-cyan-400 text-white'
                : 'bg-[#121928] border-white/10 text-slate-300'
            }`}
          >
            {mode}
          </button>
        ))}
        <div
          className={`min-h-[42px] py-2 rounded-lg border flex items-center justify-center text-xs font-medium ${
            bios.fanCurveMode === 'custom'
              ? 'bg-amber-500/20 border-amber-400 text-amber-300'
              : 'bg-[#121928] border-white/10 text-slate-500'
          }`}
        >
          Custom
        </div>
      </div>

      {/* Live SVG Curve Visualization */}
      <svg viewBox="0 0 280 90" className="w-full h-24 bg-[#080c14] border border-white/10 rounded">
        <polyline
          fill="none"
          stroke="#22d3ee"
          strokeWidth="2.5"
          points={bios.fanCurvePoints
            .map((duty, i) => {
              const x = 30 + i * 73;
              const y = 78 - (duty / 100) * 62;
              return `${x},${y}`;
            })
            .join(' ')}
        />
        {bios.fanCurvePoints.map((duty, i) => {
          const x = 30 + i * 73;
          const y = 78 - (duty / 100) * 62;
          return <circle key={temps[i]} cx={x} cy={y} r="4" fill="#f59e0b" />;
        })}
      </svg>

      <div className="space-y-2.5">
        {temps.map((t, idx) => (
          <div key={t} className="flex items-center gap-3 font-mono-tabular text-xs">
            <span className="w-11 text-slate-400">{t}°C</span>
            <input
              type="range"
              min={15}
              max={100}
              value={bios.fanCurvePoints[idx]}
              onChange={(e) => setPoint(idx, parseInt(e.target.value, 10))}
              className="flex-1 h-7 accent-cyan-400 cursor-pointer"
            />
            <span className="w-11 text-right text-cyan-300 font-bold">
              {bios.fanCurvePoints[idx]}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function renderSharedApp(
  appId: SharedAppId,
  ctx: SharedAppContext,
): ReactNode {
  const {
    os,
    build,
    metrics,
    bios,
    software,
    rgbPreset,
    rgbEffect,
    stressLoad,
    driveConnected,
    internetConnected,
    downloadSpeedMbps,
    isFullscreenGameActive,
    onUpdateBios,
    onUpdateSoftware,
    onChangeRgbPreset,
    onChangeRgbEffect,
    onTriggerCrash,
    onStressLoadChange,
    onLaunchFullscreenGame,
    onGamingLoadChange,
    onUnlockAchievement,
  } = ctx;

  if (appId === 'sysinfo') {
    const mobo = build.motherboard?.slot === 'motherboard' ? (build.motherboard as MotherboardPart) : undefined;
    const cpu = build.cpu?.slot === 'cpu' ? (build.cpu as CpuPart) : undefined;
    const ram = build.ram?.slot === 'ram' ? (build.ram as RamPart) : undefined;
    const ssd = build.ssd?.slot === 'ssd' ? (build.ssd as SsdPart) : undefined;
    const cooler = build.cooler?.slot === 'cooler' ? (build.cooler as CoolerPart) : undefined;
    const gpu = build.gpu?.slot === 'gpu' ? (build.gpu as GpuPart) : undefined;
    const psu = build.psu?.slot === 'psu' ? (build.psu as PsuPart) : undefined;
    const monitor = build.monitor?.slot === 'monitor' ? (build.monitor as MonitorPart) : undefined;

    const rows = [
      {
        label: 'Operating System',
        value: os === 'pane-os' ? 'Pane OS 12 Pro (64-bit)' : 'Tux Lab 24.04 LTS (Kernel 6.8-rigforge)',
      },
      {
        label: 'UEFI BIOS',
        value: `RigForge UEFI v2.40 · Secure Boot ${bios.secureBoot ? 'ON' : 'OFF'} · ${bios.ramProfile.toUpperCase()}`,
      },
      {
        label: 'Processor (CPU)',
        value: cpu
          ? `${cpu.brand} ${cpu.name} (${cpu.cores} Cores @ ${metrics.effectiveCpuClockGhz} GHz)`
          : 'Not Installed',
      },
      {
        label: 'Motherboard',
        value: mobo ? `${mobo.brand} ${mobo.name} (${mobo.chipset} / ${mobo.socket})` : 'Not Installed',
      },
      {
        label: 'Memory (RAM)',
        value: ram
          ? `${ram.capacityGb} GB DDR5-${metrics.effectiveRamSpeedMhz} MT/s`
          : 'Not Installed',
      },
      {
        label: 'Graphics (GPU)',
        value: gpu
          ? `${gpu.brand} ${gpu.name} (${gpu.vramGb} GB VRAM)`
          : 'Not Installed',
      },
      {
        label: 'Storage (NVMe)',
        value: ssd
          ? driveConnected === false
            ? 'Disconnected (Drive Cable Unplugged)'
            : `${ssd.brand} ${ssd.name} (${ssd.capacityTb} TB PCIe Gen${ssd.pcieGen})`
          : 'Not Installed',
      },
      {
        label: 'Cooling & PSU',
        value: `${cooler ? cooler.name : 'No Cooler'} · ${psu ? `${psu.capacityW}W ${psu.efficiency}` : 'No PSU'}`,
      },
      {
        label: 'Primary Display',
        value: monitor
          ? `${monitor.brand} ${monitor.name} (${monitor.refreshHz}Hz ${monitor.panelType})`
          : 'Disconnected',
      },
    ];

    return (
      <div className="p-4 space-y-2.5 text-sm">
        <div className="flex items-center justify-between pb-1.5 border-b border-white/10">
          <span className="font-bold text-white flex items-center gap-1.5">
            <Info className="w-4 h-4 text-sky-400" />
            <span>RigForge System Specification</span>
          </span>
          <span className="text-emerald-400 flex items-center gap-1 font-mono-tabular text-xs">
            <CheckCircle2 className="w-4 h-4" />
            <span>{metrics.ocStability.toUpperCase()}</span>
          </span>
        </div>

        <div className="divide-y divide-white/6">
          {rows.map((r) => (
            <div key={r.label} className="py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-slate-400 shrink-0">{r.label}</span>
              <span className="font-mono-tabular text-slate-100 text-right">{r.value}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (appId === 'forgemark') {
    return (
      <ForgeMarkApp
        os={os}
        build={build}
        metrics={metrics}
        bios={bios}
        software={software}
        onTriggerCrash={onTriggerCrash}
        onStressLoadChange={onStressLoadChange}
        onUnlockAchievement={onUnlockAchievement}
      />
    );
  }

  if (appId === 'forgeplay') {
    return (
      <ForgePlayApp
        osLabel={os === 'pane-os' ? 'Pane OS' : 'Tux Lab'}
        build={build}
        metrics={metrics}
        software={software}
        driveConnected={driveConnected}
        internetConnected={internetConnected}
        downloadSpeedMbps={downloadSpeedMbps}
        isFullscreenActive={isFullscreenGameActive}
        onUpdateSoftware={onUpdateSoftware}
        onLaunchFullscreenGame={onLaunchFullscreenGame}
        onGamingLoadChange={onGamingLoadChange ?? onStressLoadChange}
        onUnlockAchievement={onUnlockAchievement}
      />
    );
  }

  if (appId === 'hwmonitor') {
    return (
      <HardwareMonitorApp
        build={build}
        metrics={metrics}
        bios={bios}
        software={software}
        stressLoad={stressLoad}
      />
    );
  }

  if (appId === 'stress') {
    return (
      <StressTestApp
        build={build}
        metrics={metrics}
        bios={bios}
        onTriggerCrash={onTriggerCrash}
        onStressLoadChange={onStressLoadChange}
      />
    );
  }

  if (appId === 'diskmgr') {
    return (
      <DiskManagerApp
        build={build}
        software={software}
        driveConnected={driveConnected}
        onUpdateSoftware={onUpdateSoftware}
      />
    );
  }

  if (appId === 'rgb') {
    return (
      <div className="p-4 space-y-4 text-sm">
        <div className="font-semibold text-white flex items-center gap-1.5">
          <Palette className="w-4 h-4 text-purple-400" />
          <span>RigForge ARGB Sync (Live 3D Chassis &amp; Peripherals)</span>
        </div>

        <div className="space-y-2">
          <div className="text-xs text-slate-400">Color Palette</div>
          <div className="grid grid-cols-2 @sm:grid-cols-3 gap-2">
            {RGB_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  onChangeRgbPreset(preset.id);
                  onUnlockAchievement?.('rgb_wizard');
                }}
                className={`min-h-[46px] p-3 rounded-lg border flex items-center gap-2 text-xs cursor-pointer ${
                  rgbPreset === preset.id
                    ? 'bg-white/10 border-amber-400 text-white'
                    : 'bg-[#121928] border-white/10 text-slate-300'
                }`}
              >
                <span
                  className="w-4 h-4 rounded-sm shrink-0"
                  style={{
                    background:
                      preset.id === 'spectrum'
                        ? 'linear-gradient(135deg, #f59e0b, #38bdf8, #a855f7)'
                        : preset.hex,
                  }}
                />
                <span>{preset.name}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <div className="text-xs text-slate-400">Lighting Effect</div>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { id: 'static', label: 'Static Solid', desc: 'Uniform showcase glow' },
                { id: 'breathing', label: 'Breathing Pulse', desc: 'Smooth intensity wave' },
                { id: 'rainbow', label: 'Rainbow Cycle', desc: 'Full spectrum sweep' },
                { id: 'temp-reactive', label: 'Thermal Reactive', desc: 'Blue cool -> Red hot' },
              ] as const
            ).map((eff) => (
              <button
                key={eff.id}
                type="button"
                onClick={() => {
                  onChangeRgbEffect(eff.id);
                  onUnlockAchievement?.('rgb_wizard');
                }}
                className={`min-h-[54px] p-3 rounded-lg border text-left cursor-pointer ${
                  rgbEffect === eff.id
                    ? 'bg-purple-500/20 border-purple-400 text-white'
                    : 'bg-[#121928] border-white/10 text-slate-300'
                }`}
              >
                <div className="font-semibold text-xs">{eff.label}</div>
                <div className="text-xs text-slate-400">{eff.desc}</div>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (appId === 'miner') {
    return (
      <MiningApp
        build={build}
        internetConnected={internetConnected}
        onGamingLoadChange={onGamingLoadChange}
        onUnlockAchievement={onUnlockAchievement}
      />
    );
  }

  return (
    <FanControlApp metrics={metrics} bios={bios} onUpdateBios={onUpdateBios} />
  );
}
