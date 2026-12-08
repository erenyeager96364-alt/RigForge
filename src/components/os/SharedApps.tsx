import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Fan,
  Flame,
  HardDrive,
  Info,
  Palette,
  Play,
  Plus,
  Square,
  Thermometer,
  Trash2,
  Zap,
} from 'lucide-react';
import { ReactNode, useEffect, useState } from 'react';
import { FAN_CURVE_PRESETS, RGB_PRESETS } from '../../data/catalog';
import {
  BiosSettings,
  BuildMetrics,
  CoolerPart,
  CpuPart,
  DiskPartition,
  FanCurveMode,
  GpuPart,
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

export type SharedAppId =
  | 'sysinfo'
  | 'forgemark'
  | 'hwmonitor'
  | 'stress'
  | 'diskmgr'
  | 'rgb'
  | 'fans';

export interface SharedAppContext {
  os: OsId;
  build: InstalledBuild;
  metrics: BuildMetrics;
  bios: BiosSettings;
  software: SystemSoftwareState;
  rgbPreset: RgbPresetId;
  rgbEffect: RgbEffectId;
  stressLoad: number;
  onUpdateBios: (updater: (prev: BiosSettings) => BiosSettings) => void;
  onUpdateSoftware: (
    updater: (prev: SystemSoftwareState) => SystemSoftwareState,
  ) => void;
  onChangeRgbPreset: (id: RgbPresetId) => void;
  onChangeRgbEffect: (eff: RgbEffectId) => void;
  onTriggerCrash: (reason: string) => void;
  onStressLoadChange: (load: number) => void;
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
    <div className="p-4 space-y-3 text-xs">
      <div className="flex items-center justify-between">
        <span className="font-semibold text-white flex items-center gap-1.5">
          <Activity className="w-4 h-4 text-emerald-400" />
          <span>Live Hardware Telemetry</span>
        </span>
        <span className="font-mono-tabular text-[11px] text-slate-400">
          {stressLoad > 0 ? 'STRESS LOAD ACTIVE' : 'LIVE POLLING 650ms'}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="p-2.5 bg-[#121928] border border-white/10 rounded space-y-1.5">
          <div className="flex justify-between font-mono-tabular">
            <span className="text-slate-300">CPU Temp</span>
            <span className="text-amber-400 font-bold">{latest.cpuTemp}°C</span>
          </div>
          <Sparkline values={samples.map((s) => s.cpuTemp)} max={105} color="#f59e0b" />
        </div>

        <div className="p-2.5 bg-[#121928] border border-white/10 rounded space-y-1.5">
          <div className="flex justify-between font-mono-tabular">
            <span className="text-slate-300">GPU Temp</span>
            <span className="text-sky-400 font-bold">{latest.gpuTemp}°C</span>
          </div>
          <Sparkline values={samples.map((s) => s.gpuTemp)} max={100} color="#38bdf8" />
        </div>

        <div className="p-2.5 bg-[#121928] border border-white/10 rounded space-y-1.5">
          <div className="flex justify-between font-mono-tabular">
            <span className="text-slate-300">Compute Usage · Clock</span>
            <span className="text-emerald-400 font-bold">
              {latest.usage}% · {latest.clockGhz} GHz
            </span>
          </div>
          <Sparkline values={samples.map((s) => s.usage)} max={100} color="#10b981" />
        </div>

        <div className="p-2.5 bg-[#121928] border border-white/10 rounded space-y-1.5">
          <div className="flex justify-between font-mono-tabular">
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
      setElapsedSec((s) => {
        const next = s + 1;
        const ramp = Math.min(1, next / 4);
        onStressLoadChange(ramp);

        const loadTemp =
          metrics.cpuTempIdleC +
          (metrics.cpuTempLoadC - metrics.cpuTempIdleC) * ramp;

        if (next >= 2 && metrics.ocStability === 'unstable') {
          setActive(false);
          onStressLoadChange(0);
          onTriggerCrash('CLOCK_WATCHDOG_OVERCLOCK_TIMEOUT');
          return next;
        }
        if (next >= 3 && psu && metrics.estimatedDrawW > psu.capacityW * 0.96) {
          setActive(false);
          onStressLoadChange(0);
          onTriggerCrash('PSU_OVER_CURRENT_PROTECTION_TRIP');
          return next;
        }
        if (next >= 4 && loadTemp > 100) {
          setActive(false);
          onStressLoadChange(0);
          onTriggerCrash('THERMAL_LIMIT_EXCEEDED_PROCHOT');
          return next;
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
        return next;
      });
    }, 1000);

    return () => {
      window.clearInterval(id);
      onStressLoadChange(0);
    };
  }, [active, mode, metrics, psu, onTriggerCrash, onStressLoadChange]);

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
    <div className="p-4 space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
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
              className={`px-2.5 py-1.5 rounded font-medium cursor-pointer ${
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
          className={`px-3.5 py-1.5 rounded font-bold flex items-center gap-1.5 cursor-pointer ${
            active
              ? 'bg-slate-200 text-slate-950'
              : 'bg-rose-500 hover:bg-rose-400 text-white'
          }`}
        >
          {active ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          <span>{active ? `Stop (${elapsedSec}s)` : 'Start Stress Test'}</span>
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2 font-mono-tabular">
        <div className="p-2.5 bg-[#121928] border border-white/10 rounded">
          <div className="text-slate-400 flex items-center gap-1">
            <Thermometer className="w-3.5 h-3.5 text-amber-400" />
            <span>CPU</span>
          </div>
          <div className={`text-base font-bold ${liveCpuTemp > 88 ? 'text-rose-400' : 'text-white'}`}>
            {liveCpuTemp}°C
          </div>
        </div>
        <div className="p-2.5 bg-[#121928] border border-white/10 rounded">
          <div className="text-slate-400 flex items-center gap-1">
            <Flame className="w-3.5 h-3.5 text-sky-400" />
            <span>GPU</span>
          </div>
          <div className="text-base font-bold text-white">{liveGpuTemp}°C</div>
        </div>
        <div className="p-2.5 bg-[#121928] border border-white/10 rounded">
          <div className="text-slate-400 flex items-center gap-1">
            <Zap className="w-3.5 h-3.5 text-emerald-400" />
            <span>Draw</span>
          </div>
          <div className="text-base font-bold text-white">
            {liveDraw}W {psu ? `/ ${psu.capacityW}W` : ''}
          </div>
        </div>
      </div>

      <div
        className={`p-3 rounded-lg border flex items-start gap-2 ${
          metrics.ocStability === 'unstable' || throttling
            ? 'bg-amber-500/12 border-amber-400/35 text-amber-200'
            : 'bg-[#121928] border-white/10 text-slate-300'
        }`}
      >
        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
        <div>
          <div className="font-semibold text-white">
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
  onUpdateSoftware,
}: Pick<SharedAppContext, 'build' | 'software' | 'onUpdateSoftware'>) {
  const ssd = build.ssd?.slot === 'ssd' ? (build.ssd as SsdPart) : undefined;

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
    <div className="p-4 space-y-3 text-xs">
      {software.drives.map((drive) => {
        const allocated = drive.partitions.reduce((s, p) => s + p.sizeGb, 0);
        const unallocated = Math.max(0, drive.totalGb - allocated);
        return (
          <div
            key={drive.id}
            className="p-3 bg-[#121928] border border-white/10 rounded-lg space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <HardDrive className="w-4 h-4 text-sky-400" />
                <div>
                  <div className="font-bold text-white">
                    {drive.id.toUpperCase()} · {drive.id === 'nvme0' && ssd ? `${ssd.brand} ${ssd.name}` : drive.name}
                  </div>
                  <div className="text-[11px] font-mono-tabular text-slate-400">
                    {drive.bus} · {drive.totalGb} GB · Health {drive.healthPct}% · {drive.tempC}°C
                  </div>
                </div>
              </div>

              {drive.id === 'nvme0' && unallocated >= 20 && (
                <button
                  type="button"
                  onClick={addDataPartition}
                  className="px-2.5 py-1 bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold rounded flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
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

            <div className="space-y-1.5">
              {drive.partitions.map((p) => (
                <div
                  key={p.id}
                  className="px-2.5 py-1.5 bg-[#0b101a] border border-white/8 rounded flex items-center justify-between gap-2 font-mono-tabular"
                >
                  <div>
                    <span className="font-sans font-semibold text-white">{p.label}</span>
                    <span className="text-slate-400 ml-2">
                      {p.fs} · {p.usedGb}/{p.sizeGb} GB
                    </span>
                    {p.os && (
                      <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300">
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
                          className={`px-2 py-0.5 rounded text-[10px] cursor-pointer ${
                            software.defaultBootOs === p.os
                              ? 'bg-emerald-500/20 text-emerald-300'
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
                            onClick={() => formatPartition(drive.id, p.id)}
                            className="px-2 py-0.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded text-[10px] cursor-pointer"
                          >
                            Format
                          </button>
                          <button
                            type="button"
                            onClick={() => deletePartition(drive.id, p.id)}
                            className="p-1 bg-rose-500/20 hover:bg-rose-500/35 text-rose-300 rounded cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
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
    <div className="p-4 space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold text-white flex items-center gap-1.5">
          <Fan className="w-4 h-4 text-cyan-400" />
          <span>Synced BIOS &amp; Chassis Fan Curve</span>
        </span>
        <span className="font-mono-tabular text-cyan-300">
          {metrics.fanDutyPct}% · {metrics.fanRpm} RPM · {metrics.noiseDba} dBA
        </span>
      </div>

      <div className="grid grid-cols-4 gap-1.5">
        {(['silent', 'balanced', 'performance'] as const).map((mode) => (
          <button
            key={mode}
            type="button"
            onClick={() => applyPreset(mode)}
            className={`py-1.5 rounded border capitalize font-medium cursor-pointer ${
              bios.fanCurveMode === mode
                ? 'bg-cyan-500/20 border-cyan-400 text-white'
                : 'bg-[#121928] border-white/10 text-slate-300'
            }`}
          >
            {mode}
          </button>
        ))}
        <div
          className={`py-1.5 rounded border text-center font-medium ${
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

      <div className="space-y-2">
        {temps.map((t, idx) => (
          <div key={t} className="flex items-center gap-3 font-mono-tabular">
            <span className="w-10 text-slate-400">{t}°C</span>
            <input
              type="range"
              min={15}
              max={100}
              value={bios.fanCurvePoints[idx]}
              onChange={(e) => setPoint(idx, parseInt(e.target.value, 10))}
              className="flex-1 accent-cyan-400 cursor-pointer"
            />
            <span className="w-10 text-right text-cyan-300">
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
    onUpdateBios,
    onUpdateSoftware,
    onChangeRgbPreset,
    onChangeRgbEffect,
    onTriggerCrash,
    onStressLoadChange,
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
          ? `${ssd.brand} ${ssd.name} (${ssd.capacityTb} TB PCIe Gen${ssd.pcieGen})`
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
      <div className="p-4 space-y-2 text-xs">
        <div className="flex items-center justify-between pb-1 border-b border-white/10">
          <span className="font-bold text-white flex items-center gap-1.5">
            <Info className="w-4 h-4 text-sky-400" />
            <span>RigForge System Specification</span>
          </span>
          <span className="text-emerald-400 flex items-center gap-1 font-mono-tabular">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{metrics.ocStability.toUpperCase()}</span>
          </span>
        </div>

        <div className="divide-y divide-white/6">
          {rows.map((r) => (
            <div key={r.label} className="py-1.5 flex items-center justify-between gap-3">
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
        onUpdateSoftware={onUpdateSoftware}
      />
    );
  }

  if (appId === 'rgb') {
    return (
      <div className="p-4 space-y-4 text-xs">
        <div className="font-semibold text-white flex items-center gap-1.5">
          <Palette className="w-4 h-4 text-purple-400" />
          <span>RigForge ARGB Sync (Live 3D Chassis &amp; Peripherals)</span>
        </div>

        <div className="space-y-2">
          <div className="text-slate-400">Color Palette</div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {RGB_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onChangeRgbPreset(preset.id)}
                className={`p-2.5 rounded-lg border flex items-center gap-2 cursor-pointer ${
                  rgbPreset === preset.id
                    ? 'bg-white/10 border-amber-400 text-white'
                    : 'bg-[#121928] border-white/10 text-slate-300'
                }`}
              >
                <span
                  className="w-3.5 h-3.5 rounded-sm shrink-0"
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
          <div className="text-slate-400">Lighting Effect</div>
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
                onClick={() => onChangeRgbEffect(eff.id)}
                className={`p-2.5 rounded-lg border text-left cursor-pointer ${
                  rgbEffect === eff.id
                    ? 'bg-purple-500/20 border-purple-400 text-white'
                    : 'bg-[#121928] border-white/10 text-slate-300'
                }`}
              >
                <div className="font-semibold">{eff.label}</div>
                <div className="text-[11px] text-slate-400">{eff.desc}</div>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <FanControlApp metrics={metrics} bios={bios} onUpdateBios={onUpdateBios} />
  );
}
