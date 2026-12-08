import {
  AlertTriangle,
  ArrowRight,
  Award,
  Briefcase,
  CheckCircle2,
  Cpu,
  Flame,
  Gauge,
  Play,
  RotateCcw,
  Thermometer,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import {
  BuildMetrics,
  ClientContract,
  GameMode,
  InstalledBuild,
  MonitorPart,
} from '../types/hardware';
import { JobCheckItem } from '../utils/simulation';

interface BenchmarkModalProps {
  type: 'paused' | 'benchmark';
  benchmarkProgress: number;
  rewardGranted?: boolean;
  metrics: BuildMetrics;
  build: InstalledBuild;
  mode: GameMode;
  activeContract: ClientContract | null;
  jobChecklist?: { passed: boolean; checks: JobCheckItem[] } | null;
  hasNextContract: boolean;
  onNextContract: () => void;
  onSwitchMode: (mode: GameMode) => void;
  onResume: () => void;
  onReturnTitle: () => void;
  onResetBuild: () => void;
}

export function BenchmarkModal({
  type,
  benchmarkProgress,
  rewardGranted = false,
  metrics,
  build,
  mode,
  activeContract,
  jobChecklist,
  hasNextContract,
  onNextContract,
  onSwitchMode,
  onResume,
  onReturnTitle,
  onResetBuild,
}: BenchmarkModalProps) {
  if (type === 'paused') {
    return (
      <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/75 p-4">
        <div className="w-full max-w-sm bg-[#12161f] border border-white/12 rounded-xl p-5 space-y-4 shadow-2xl max-h-[92%] overflow-y-auto rig-scroll">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-white">Workbench Menu</h2>
            <button
              type="button"
              onClick={onResume}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                onSwitchMode('career');
                onResume();
              }}
              className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                mode === 'career'
                  ? 'bg-amber-500/15 border-amber-400 text-white'
                  : 'bg-[#0b0e14] border-white/10 text-slate-400 hover:text-white'
              }`}
            >
              <Briefcase className="w-3.5 h-3.5" />
              <span>Career</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onSwitchMode('sandbox');
                onResume();
              }}
              className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                mode === 'sandbox'
                  ? 'bg-amber-500/15 border-amber-400 text-white'
                  : 'bg-[#0b0e14] border-white/10 text-slate-400 hover:text-white'
              }`}
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>Sandbox</span>
            </button>
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={onResume}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm rounded-lg transition-colors cursor-pointer"
            >
              <Play className="w-4 h-4" />
              <span>Resume Building</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onResetBuild();
                onResume();
              }}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-[#1a202c] hover:bg-[#232b3b] text-slate-200 border border-white/10 font-medium text-sm rounded-lg transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Clear Current Rig</span>
            </button>

            <button
              type="button"
              onClick={onReturnTitle}
              className="w-full py-2.5 px-4 bg-transparent hover:bg-white/5 text-slate-400 hover:text-white border border-white/10 font-medium text-sm rounded-lg transition-colors cursor-pointer"
            >
              Main Interface
            </button>
          </div>
        </div>
      </div>
    );
  }

  const finished = benchmarkProgress >= 1;
  const currentCpuTemp = Math.round(
    metrics.cpuTempIdleC +
      (metrics.cpuTempLoadC - metrics.cpuTempIdleC) * benchmarkProgress,
  );
  const currentGpuTemp = Math.round(
    metrics.gpuTempIdleC +
      (metrics.gpuTempLoadC - metrics.gpuTempIdleC) * benchmarkProgress,
  );
  const currentDraw = Math.round(
    85 + (metrics.estimatedDrawW - 85) * benchmarkProgress,
  );

  const monitorPart = build.monitor as MonitorPart | undefined;

  const contractChecks: JobCheckItem[] =
    mode === 'career' && activeContract && jobChecklist
      ? jobChecklist.checks
      : [];

  const contractPassed =
    Boolean(jobChecklist?.passed) && contractChecks.length > 0;

  const thermalGrade =
    metrics.cpuTempLoadC <= 72
      ? 'Optimal'
      : metrics.cpuTempLoadC <= 85
      ? 'Warm'
      : 'Throttling';

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/75 p-3 sm:p-4">
      <div className="w-full max-w-xl bg-[#12161f] border border-white/12 rounded-xl p-4 sm:p-5 space-y-4 shadow-2xl max-h-[92%] overflow-y-auto rig-scroll">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-white">
              {finished ? 'Stress Benchmark Complete' : 'Running Thermal & 3D Load'}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {finished
                ? 'Sustained multi-core CPU & 1440p rasterization telemetry'
                : 'Ramping case fans, GPU boost clocks, and power rails...'}
            </p>
          </div>
          {finished && (
            <button
              type="button"
              onClick={onResume}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Progress Bar */}
        <div className="space-y-1.5">
          <div className="h-2 w-full bg-[#0b0e14] rounded-full overflow-hidden border border-white/8">
            <div
              className="h-full bg-amber-500 transition-transform duration-100 origin-left"
              style={{ transform: `scaleX(${benchmarkProgress})` }}
            />
          </div>
          <div className="flex justify-between text-[11px] font-mono-tabular text-slate-400">
            <span>{finished ? 'Pass Verified' : 'Testing Stability'}</span>
            <span>{Math.round(benchmarkProgress * 100)}%</span>
          </div>
        </div>

        {/* Live Telemetry Grid */}
        <div className="grid grid-cols-4 gap-2 sm:gap-3">
          <div className="bg-[#0b0e14] border border-white/8 rounded-lg p-3 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
              <Thermometer className="w-3.5 h-3.5 text-amber-400" />
              <span>CPU Temp</span>
            </div>
            <div className="text-lg font-bold font-mono-tabular text-white">
              {currentCpuTemp}°C
            </div>
          </div>

          <div className="bg-[#0b0e14] border border-white/8 rounded-lg p-3 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
              <Flame className="w-3.5 h-3.5 text-sky-400" />
              <span>GPU Temp</span>
            </div>
            <div className="text-lg font-bold font-mono-tabular text-white">
              {currentGpuTemp}°C
            </div>
          </div>

          <div className="bg-[#0b0e14] border border-white/8 rounded-lg p-3 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
              <Zap className="w-3.5 h-3.5 text-emerald-400" />
              <span>Power Draw</span>
            </div>
            <div className="text-lg font-bold font-mono-tabular text-white">
              {currentDraw}W
            </div>
          </div>

          <div className="bg-[#0b0e14] border border-white/8 rounded-lg p-3 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
              <Gauge className="w-3.5 h-3.5 text-amber-400" />
              <span>1440p Avg</span>
            </div>
            <div className="text-lg font-bold font-mono-tabular text-white">
              {finished ? `${metrics.estimatedFps} FPS` : '...'}
            </div>
          </div>
        </div>

        {/* Final Score & Contract Evaluation */}
        {finished && (
          <div className="space-y-4">
            <div className="flex items-center justify-between bg-[#161c28] border border-white/10 rounded-lg px-4 py-3 gap-4">
              <div className="flex items-center gap-3">
                <Cpu className="w-5 h-5 text-amber-400" />
                <div>
                  <div className="text-xs text-slate-400">Composite Score</div>
                  <div className="text-xl font-bold font-mono-tabular text-white">
                    {metrics.benchmarkScore.toLocaleString()}
                  </div>
                </div>
              </div>
              <div className="text-right font-mono-tabular text-xs space-y-0.5">
                <div className="text-slate-400">
                  {monitorPart
                    ? `${monitorPart.refreshHz}Hz ${monitorPart.panelType}`
                    : 'No Monitor'}
                </div>
                <div
                  className={`font-semibold ${
                    thermalGrade === 'Optimal'
                      ? 'text-emerald-400'
                      : thermalGrade === 'Warm'
                      ? 'text-amber-400'
                      : 'text-rose-400'
                  }`}
                >
                  {thermalGrade} · {metrics.noiseDba} dBA
                </div>
              </div>
            </div>

            {mode === 'career' && activeContract && (
              <div className="bg-[#0b0e14] border border-white/10 rounded-lg p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white">
                    Contract Sign-Off: {activeContract.title}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-semibold ${
                      contractPassed ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {contractPassed ? (
                      <>
                        <Award className="w-4 h-4" />
                        {rewardGranted
                          ? `Approved (+$${activeContract.reward})`
                          : 'Verified (Paid)'}
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="w-4 h-4" />
                        Requirements Missed
                      </>
                    )}
                  </span>
                </div>

                <div className="space-y-1.5">
                  {contractChecks.map((chk) => (
                    <div
                      key={chk.label}
                      className="flex items-center justify-between text-xs font-mono-tabular"
                    >
                      <span className="flex items-center gap-1.5 text-slate-300 font-sans">
                        {chk.pass ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        ) : (
                          <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                        )}
                        {chk.label}
                      </span>
                      <span
                        className={
                          chk.pass ? 'text-emerald-300' : 'text-rose-300'
                        }
                      >
                        {chk.actual}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-1">
              {mode === 'career' && contractPassed && hasNextContract && (
                <button
                  type="button"
                  onClick={onNextContract}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm rounded-lg transition-colors cursor-pointer"
                >
                  <span>Next Contract</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={onResume}
                className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm rounded-lg transition-colors cursor-pointer"
              >
                Back to Workbench
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
