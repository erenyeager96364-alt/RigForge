import { Award, Cpu, Flame, Gauge, History, Play, Trophy } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { FORGEMARK_LEADERBOARD } from '../../data/catalog';
import {
  BenchmarkRunRecord,
  BiosSettings,
  BuildMetrics,
  CpuPart,
  GpuPart,
  InstalledBuild,
  OsId,
  RamPart,
  SsdPart,
  SystemSoftwareState,
} from '../../types/hardware';

const FORGEMARK_STORAGE_KEY = 'rigforge_forgemark_runs_v1';

type BenchSuiteMode = 'full' | 'cpu' | 'gpu' | 'ram' | 'disk';

interface ForgeMarkAppProps {
  os: OsId;
  build: InstalledBuild;
  metrics: BuildMetrics;
  bios: BiosSettings;
  software: SystemSoftwareState;
  onTriggerCrash: (reason: string) => void;
  onStressLoadChange?: (load: number) => void;
  onUnlockAchievement?: (id: string) => void;
}

function loadRuns(): BenchmarkRunRecord[] {
  try {
    const raw = localStorage.getItem(FORGEMARK_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as BenchmarkRunRecord[]) : [];
  } catch {
    return [];
  }
}

function saveRuns(runs: BenchmarkRunRecord[]) {
  try {
    localStorage.setItem(FORGEMARK_STORAGE_KEY, JSON.stringify(runs.slice(0, 12)));
  } catch {
    // ignore quota errors
  }
}

export function ForgeMarkApp({
  os,
  build,
  metrics,
  bios,
  software,
  onTriggerCrash,
  onStressLoadChange,
  onUnlockAchievement,
}: ForgeMarkAppProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [suiteMode, setSuiteMode] = useState<BenchSuiteMode>('full');
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [activePhase, setActivePhase] = useState<'CPU' | 'GPU' | 'RAM' | 'DISK'>('CPU');
  const [runs, setRuns] = useState<BenchmarkRunRecord[]>(() => loadRuns());
  const [tab, setTab] = useState<'bench' | 'compare' | 'leaderboard'>('bench');

  const cpu = build.cpu?.slot === 'cpu' ? (build.cpu as CpuPart) : undefined;
  const gpu = build.gpu?.slot === 'gpu' ? (build.gpu as GpuPart) : undefined;
  const ram = build.ram?.slot === 'ram' ? (build.ram as RamPart) : undefined;
  const ssd = build.ssd?.slot === 'ssd' ? (build.ssd as SsdPart) : undefined;

  // Deterministic base scores derived strictly from parts + BIOS + drivers + malware
  const baseBreakdown = useMemo(() => {
    const ocFactor = 1 + bios.cpuMultiplierOffset * 0.042;
    const throttle = metrics.cpuTempLoadC > 90 ? 0.85 : 1.0;
    const driverFactor =
      (software.drivers.gpu ? 1 : 0.72) * (software.drivers.chipset ? 1 : 0.91);
    const malwareFactor = software.malware.reduce(
      (acc, m) => acc * (1 - m.fpsPenaltyRatio),
      1,
    );
    const ramFactor = ram ? 1 + (metrics.effectiveRamSpeedMhz - 4800) / 8000 : 1;

    const cpuBase = Math.round(
      (cpu?.performanceScore ?? 600) * 1.35 * ocFactor * throttle * malwareFactor * (software.drivers.chipset ? 1 : 0.9),
    );
    const gpuBase = Math.round(
      (gpu?.performanceScore ?? 900) * 1.25 * throttle * driverFactor * malwareFactor,
    );
    const ramBase = Math.round(
      (ram?.performanceScore ?? 320) * 2.1 * ramFactor * (software.drivers.chipset ? 1 : 0.94),
    );
    const diskBase = Math.round(
      (ssd?.performanceScore ?? 200) * 2.4 * (software.drivers.chipset ? 1 : 0.92),
    );

    return { cpuBase, gpuBase, ramBase, diskBase };
  }, [cpu, gpu, ram, ssd, bios.cpuMultiplierOffset, metrics.cpuTempLoadC, metrics.effectiveRamSpeedMhz, software.drivers, software.malware]);

  // Animate 3D/Telemetry Canvas Scene while running or idle preview
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let angle = 0;

    const draw = () => {
      angle += running ? 0.045 : 0.012;
      const w = canvas.width;
      const h = canvas.height;
      ctx.fillStyle = '#080c14';
      ctx.fillRect(0, 0, w, h);

      // Subtle background grid
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
      ctx.lineWidth = 1;
      for (let x = 0; x < w; x += 28) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 0; y < h; y += 28) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      if (activePhase === 'GPU') {
        // Rotating 3D wireframe octahedron + particle orbit
        const cx = w * 0.5;
        const cy = h * 0.52;
        const r = 46;
        const pts: [number, number][] = [];
        for (let i = 0; i < 6; i++) {
          const a = angle + (i * Math.PI) / 3;
          const x = cx + Math.cos(a) * r * (0.7 + 0.3 * Math.sin(angle * 0.7));
          const y = cy + Math.sin(a * 1.2) * r * 0.65;
          pts.push([x, y]);
        }
        ctx.strokeStyle = running ? '#f59e0b' : '#38bdf8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i < pts.length; i++) {
          for (let j = i + 1; j < pts.length; j++) {
            ctx.moveTo(pts[i][0], pts[i][1]);
            ctx.lineTo(pts[j][0], pts[j][1]);
          }
        }
        ctx.stroke();
      } else if (activePhase === 'CPU') {
        // Multi-core compute tile array
        const cores = cpu?.cores ?? 8;
        const cols = Math.min(8, Math.max(4, Math.ceil(Math.sqrt(cores) * 1.4)));
        const rows = Math.ceil(cores / cols);
        const boxW = 24;
        const gap = 6;
        const startX = (w - (cols * boxW + (cols - 1) * gap)) / 2;
        const startY = (h - (rows * boxW + (rows - 1) * gap)) / 2 + 6;
        for (let i = 0; i < cores; i++) {
          const c = i % cols;
          const rIdx = Math.floor(i / cols);
          const x = startX + c * (boxW + gap);
          const y = startY + rIdx * (boxW + gap);
          const pulse = 0.45 + 0.55 * Math.abs(Math.sin(angle * 2 + i * 0.5));
          ctx.fillStyle = running
            ? `rgba(245, 158, 11, ${pulse.toFixed(2)})`
            : `rgba(56, 189, 248, ${(pulse * 0.5).toFixed(2)})`;
          ctx.fillRect(x, y, boxW, boxW);
        }
      } else if (activePhase === 'RAM') {
        // DDR5 dual-channel waveform bars
        const bars = 24;
        const bw = (w - 60) / bars;
        for (let i = 0; i < bars; i++) {
          const val = 0.25 + 0.72 * Math.abs(Math.sin(angle * 2.5 + i * 0.45));
          const bh = val * (h - 50);
          ctx.fillStyle = running ? '#34d399' : '#38bdf8';
          ctx.fillRect(30 + i * bw, h - 22 - bh, bw - 4, bh);
        }
      } else {
        // NVMe sequential block stream
        const blocks = 16;
        const bw = (w - 60) / blocks;
        for (let i = 0; i < blocks; i++) {
          const active = Math.floor((angle * 8) % blocks) === i;
          ctx.fillStyle = active
            ? '#f59e0b'
            : i % 2 === 0
            ? 'rgba(56, 189, 248, 0.45)'
            : 'rgba(148, 163, 184, 0.2)';
          ctx.fillRect(30 + i * bw, h * 0.4, bw - 5, 36);
        }
      }

      // HUD overlay inside canvas
      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 12px monospace';
      ctx.fillText(
        `FORGEMARK v4.2 // ${activePhase} PASS ${running ? `${Math.round(progress * 100)}%` : 'READY'}`,
        14,
        22,
      );
      ctx.fillStyle = '#f59e0b';
      ctx.fillText(
        `${metrics.estimatedFps} FPS · ${metrics.effectiveCpuClockGhz}GHz`,
        w - 175,
        22,
      );

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [running, activePhase, progress, cpu?.cores, metrics.estimatedFps, metrics.effectiveCpuClockGhz]);

  // Execute animated benchmark sequence
  useEffect(() => {
    if (!running) return;
    let raf = 0;
    const duration = suiteMode === 'full' ? 4400 : 2200;
    const start = performance.now();
    let crashed = false;
    let completed = false;

    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      setProgress(p);
      onStressLoadChange?.(0.35 + p * 0.65);

      if (suiteMode === 'full') {
        if (p < 0.25) setActivePhase('CPU');
        else if (p < 0.6) setActivePhase('GPU');
        else if (p < 0.82) setActivePhase('RAM');
        else setActivePhase('DISK');
      } else {
        setActivePhase(
          suiteMode === 'cpu'
            ? 'CPU'
            : suiteMode === 'gpu'
            ? 'GPU'
            : suiteMode === 'ram'
            ? 'RAM'
            : 'DISK',
        );
      }

      // Check unstable overclock or weak PSU crash mid-benchmark
      if (!crashed && p > 0.42) {
        if (metrics.ocStability === 'unstable') {
          crashed = true;
          setRunning(false);
          onStressLoadChange?.(0);
          onTriggerCrash('FORGEMARK_CLOCK_WATCHDOG_TIMEOUT');
          return;
        }
        if (metrics.psuCapacityW > 0 && metrics.estimatedDrawW > metrics.psuCapacityW) {
          crashed = true;
          setRunning(false);
          onStressLoadChange?.(0);
          onTriggerCrash('PSU_OVER_CURRENT_PROTECTION_TRIP');
          return;
        }
      }

      if (p < 1) {
        raf = requestAnimationFrame(tick);
      } else if (!completed) {
        completed = true;
        setRunning(false);
        onStressLoadChange?.(0);

        const jitter = () => 0.982 + Math.random() * 0.036;
        const cpuScore = Math.round(baseBreakdown.cpuBase * jitter());
        const gpuScore = Math.round(baseBreakdown.gpuBase * jitter());
        const ramScore = Math.round(baseBreakdown.ramBase * jitter());
        const diskScore = Math.round(baseBreakdown.diskBase * jitter());
        const totalScore = Math.round(
          (cpuScore * 0.34 + gpuScore * 0.44 + ramScore * 0.12 + diskScore * 0.1) *
            1.65,
        );
        const fps = Math.max(12, Math.round(metrics.estimatedFps * jitter()));

        const rec: BenchmarkRunRecord = {
          id: `run-${Date.now()}`,
          timestamp: Date.now(),
          os,
          cpuScore,
          gpuScore,
          ramScore,
          diskScore,
          totalScore,
          fps,
          cpuLabel: cpu ? `${cpu.brand} ${cpu.name}` : 'Unknown CPU',
          gpuLabel: gpu ? `${gpu.brand} ${gpu.name}` : 'Unknown GPU',
        };

        setRuns((prev) => {
          const next = [rec, ...prev].slice(0, 12);
          saveRuns(next);
          return next;
        });
        if (totalScore > 8000) {
          onUnlockAchievement?.('benchmark_pro');
        }
      }
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      onStressLoadChange?.(0);
    };
  }, [running, suiteMode, metrics.ocStability, metrics.psuCapacityW, metrics.estimatedDrawW, metrics.estimatedFps, baseBreakdown, os, cpu, gpu, onTriggerCrash, onStressLoadChange, onUnlockAchievement]);

  const latest = runs[0];
  const previous = runs[1];

  const leaderboardEntries = useMemo(() => {
    const playerBest = runs.reduce<BenchmarkRunRecord | null>(
      (best, r) => (!best || r.totalScore > best.totalScore ? r : best),
      null,
    );
    const list = [
      ...FORGEMARK_LEADERBOARD.map((item) => ({
        id: `lb-${item.rank}`,
        rigName: item.rigName,
        cpu: item.cpu,
        gpu: item.gpu,
        score: item.score,
        fps: item.fps,
        isPlayer: false,
      })),
      ...(playerBest
        ? [
            {
              id: 'player-best',
              rigName: 'Your RigForge Build (Best Run)',
              cpu: playerBest.cpuLabel,
              gpu: playerBest.gpuLabel,
              score: playerBest.totalScore,
              fps: playerBest.fps,
              isPlayer: true,
            },
          ]
        : [
            {
              id: 'player-est',
              rigName: 'Your Current Config (Estimated)',
              cpu: cpu ? `${cpu.brand} ${cpu.name}` : 'No CPU',
              gpu: gpu ? `${gpu.brand} ${gpu.name}` : 'No GPU',
              score: metrics.benchmarkScore,
              fps: metrics.estimatedFps,
              isPlayer: true,
            },
          ]),
    ];
    return list.sort((a, b) => b.score - a.score);
  }, [runs, cpu, gpu, metrics.benchmarkScore, metrics.estimatedFps]);

  return (
    <div className="p-4 space-y-3 text-sm">
      {/* Header Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'bench', label: 'Benchmark Suite', icon: Gauge },
              { id: 'compare', label: 'Past Runs', icon: History },
              { id: 'leaderboard', label: 'Leaderboard', icon: Trophy },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`min-h-[42px] px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer ${
                  tab === t.id
                    ? 'bg-amber-500 text-slate-950 font-semibold'
                    : 'bg-[#121928] text-slate-300 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        <span className="font-mono-tabular text-xs text-slate-400">
          {runs.length} saved run{runs.length === 1 ? '' : 's'}
        </span>
      </div>

      {tab === 'bench' && (
        <div className="space-y-3">
          {/* Animated 3D/Compute Benchmark Viewport */}
          <canvas
            ref={canvasRef}
            width={560}
            height={170}
            className="w-full h-40 rounded-lg border border-white/12 bg-[#080c14]"
          />

          {/* Test Selector + Run Button */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'full', label: 'Full Suite' },
                  { id: 'cpu', label: 'CPU' },
                  { id: 'gpu', label: 'GPU' },
                  { id: 'ram', label: 'RAM' },
                  { id: 'disk', label: 'Disk' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  disabled={running}
                  onClick={() => {
                    setSuiteMode(m.id);
                    if (m.id !== 'full') {
                      setActivePhase(m.id.toUpperCase() as 'CPU' | 'GPU' | 'RAM' | 'DISK');
                    }
                  }}
                  className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                    suiteMode === m.id
                      ? 'bg-sky-500/25 border border-sky-400 text-white'
                      : 'bg-[#121928] border border-white/10 text-slate-300'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={running}
              onClick={() => {
                setProgress(0);
                setRunning(true);
              }}
              className="min-h-[44px] px-5 py-2 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-bold text-sm rounded-lg flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="w-4 h-4" />
              <span>{running ? `Running ${Math.round(progress * 100)}%` : 'Run ForgeMark'}</span>
            </button>
          </div>

          {/* Latest Score Readout */}
          {latest ? (
            <div className="p-3.5 bg-[#121928] border border-white/10 rounded-lg space-y-2.5">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs text-slate-400">Latest ForgeMark Score</div>
                  <div className="text-2xl font-bold font-mono-tabular text-amber-400">
                    {latest.totalScore.toLocaleString()}
                  </div>
                </div>
                <div className="text-right font-mono-tabular">
                  <div className="text-white font-bold text-lg">{latest.fps} FPS</div>
                  <div className="text-xs text-slate-400">
                    1440p Ultra · {latest.os === 'pane-os' ? 'Pane OS' : 'Tux Lab'}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 @sm:grid-cols-4 gap-2 font-mono-tabular">
                <div className="p-2.5 bg-[#0b101a] rounded border border-white/8">
                  <div className="text-xs text-slate-400 flex items-center gap-1">
                    <Cpu className="w-3.5 h-3.5 text-sky-400" />
                    <span>CPU</span>
                  </div>
                  <div className="text-white font-bold text-sm">{latest.cpuScore.toLocaleString()}</div>
                </div>
                <div className="p-2.5 bg-[#0b101a] rounded border border-white/8">
                  <div className="text-xs text-slate-400 flex items-center gap-1">
                    <Flame className="w-3.5 h-3.5 text-amber-400" />
                    <span>GPU</span>
                  </div>
                  <div className="text-white font-bold text-sm">{latest.gpuScore.toLocaleString()}</div>
                </div>
                <div className="p-2.5 bg-[#0b101a] rounded border border-white/8">
                  <div className="text-xs text-slate-400">RAM</div>
                  <div className="text-white font-bold text-sm">{latest.ramScore.toLocaleString()}</div>
                </div>
                <div className="p-2.5 bg-[#0b101a] rounded border border-white/8">
                  <div className="text-xs text-slate-400">DISK</div>
                  <div className="text-white font-bold text-sm">{latest.diskScore.toLocaleString()}</div>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-3.5 bg-[#121928] border border-white/10 rounded-lg text-slate-300 text-xs">
              Press <span className="text-amber-300 font-semibold">Run ForgeMark</span> to execute animated CPU, GPU, RAM, and NVMe disk passes and record your score.
            </div>
          )}
        </div>
      )}

      {tab === 'compare' && (
        <div className="space-y-3">
          {latest && previous && (
            <div className="p-3.5 bg-[#121928] border border-sky-400/30 rounded-lg space-y-2">
              <div className="font-semibold text-white text-sm">
                Latest vs Previous Run Comparison
              </div>
              <div className="grid grid-cols-2 @sm:grid-cols-4 gap-2 font-mono-tabular">
                {(
                  [
                    { label: 'Total', cur: latest.totalScore, prev: previous.totalScore },
                    { label: 'CPU', cur: latest.cpuScore, prev: previous.cpuScore },
                    { label: 'GPU', cur: latest.gpuScore, prev: previous.gpuScore },
                    { label: 'FPS', cur: latest.fps, prev: previous.fps },
                  ] as const
                ).map((item) => {
                  const diff = item.cur - item.prev;
                  return (
                    <div key={item.label} className="p-2.5 bg-[#0b101a] rounded">
                      <div className="text-xs text-slate-400">{item.label}</div>
                      <div className="text-white font-bold text-sm">{item.cur.toLocaleString()}</div>
                      <div
                        className={`text-xs ${
                          diff >= 0 ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {diff >= 0 ? '+' : ''}
                        {diff} vs prev
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {runs.length === 0 ? (
            <div className="p-4 bg-[#121928] border border-white/10 rounded text-slate-400 text-xs">
              No saved runs yet. Complete a ForgeMark run first.
            </div>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto rig-scroll">
              {runs.map((r, i) => (
                <div
                  key={r.id}
                  className="p-3 bg-[#121928] border border-white/10 rounded flex items-center justify-between font-mono-tabular"
                >
                  <div>
                    <div className="text-white font-semibold font-sans text-sm">
                      #{runs.length - i} · {r.cpuLabel} + {r.gpuLabel}
                    </div>
                    <div className="text-xs text-slate-400">
                      CPU {r.cpuScore} · GPU {r.gpuScore} · RAM {r.ramScore} · Disk {r.diskScore}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-amber-400 font-bold text-sm">
                      {r.totalScore.toLocaleString()} pts
                    </div>
                    <div className="text-xs text-slate-400">{r.fps} FPS</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'leaderboard' && (
        <div className="space-y-2">
          {leaderboardEntries.map((entry, idx) => (
            <div
              key={entry.id}
              className={`p-3 rounded-lg border flex items-center justify-between gap-2 ${
                entry.isPlayer
                  ? 'bg-amber-500/15 border-amber-400/60'
                  : 'bg-[#121928] border-white/10'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-7 h-7 rounded bg-[#0b101a] font-mono-tabular text-xs font-bold text-amber-300 flex items-center justify-center shrink-0">
                  #{idx + 1}
                </span>
                <div className="min-w-0">
                  <div className="font-semibold text-white text-sm truncate flex items-center gap-1.5">
                    <span>{entry.rigName}</span>
                    {entry.isPlayer && <Award className="w-4 h-4 text-amber-400" />}
                  </div>
                  <div className="text-xs text-slate-400 truncate">
                    {entry.cpu} · {entry.gpu}
                  </div>
                </div>
              </div>
              <div className="text-right font-mono-tabular shrink-0">
                <div className="font-bold text-white text-sm">{entry.score.toLocaleString()}</div>
                <div className="text-xs text-sky-300">{entry.fps} FPS</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
