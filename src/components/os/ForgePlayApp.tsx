import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Car,
  Crosshair,
  Download,
  Flame,
  Gamepad2,
  HardDrive,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Trash2,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import { ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BuildMetrics,
  ForgePlayGameId,
  GraphicsQualityPreset,
  InstalledBuild,
  SystemSoftwareState,
} from '../../types/hardware';
import { evaluateGamePerformance } from '../../utils/simulation';
import { ForgePlayGameEngine } from './ForgePlayGames3D';

export interface ForgePlayCatalogItem {
  id: ForgePlayGameId;
  title: string;
  tagline: string;
  sizeGb: number;
  accentClass: string;
  icon: ReactNode;
  controlsHint: string;
}

export const FORGEPLAY_CATALOG: ForgePlayCatalogItem[] = [
  {
    id: 'neon-racer',
    title: 'Neon Racer',
    tagline: 'High-speed 3-lane cyber highway dodging traffic.',
    sizeGb: 18,
    accentClass: 'from-rose-500/20 to-amber-500/10 border-rose-400/35',
    icon: <Car className="w-5 h-5 text-amber-400" />,
    controlsHint: 'Left / Right to steer · Up to boost',
  },
  {
    id: 'block-runner',
    title: 'Block Runner',
    tagline: 'Jump gaps and red barriers while grabbing sky coins.',
    sizeGb: 12,
    accentClass: 'from-sky-500/20 to-emerald-500/10 border-sky-400/35',
    icon: <Gamepad2 className="w-5 h-5 text-sky-400" />,
    controlsHint: 'Jump (double-jump) · Down to fast-drop',
  },
  {
    id: 'space-blaster',
    title: 'Space Blaster',
    tagline: 'Pilot a twin-laser starfighter through asteroid waves.',
    sizeGb: 15,
    accentClass: 'from-indigo-500/20 to-cyan-500/10 border-cyan-400/35',
    icon: <Crosshair className="w-5 h-5 text-cyan-400" />,
    controlsHint: 'Left / Right to dodge · Fire to shoot asteroids',
  },
];

const HIGHSCORE_KEY = 'rigforge_forgeplay_scores_v1';

export function loadForgePlayHighScores(): Record<ForgePlayGameId, number> {
  try {
    const raw = localStorage.getItem(HIGHSCORE_KEY);
    if (!raw) return { 'neon-racer': 0, 'block-runner': 0, 'space-blaster': 0 };
    const parsed = JSON.parse(raw) as Partial<Record<ForgePlayGameId, number>>;
    return {
      'neon-racer': typeof parsed['neon-racer'] === 'number' ? parsed['neon-racer'] : 0,
      'block-runner': typeof parsed['block-runner'] === 'number' ? parsed['block-runner'] : 0,
      'space-blaster': typeof parsed['space-blaster'] === 'number' ? parsed['space-blaster'] : 0,
    };
  } catch {
    return { 'neon-racer': 0, 'block-runner': 0, 'space-blaster': 0 };
  }
}

export function saveForgePlayHighScore(
  gameId: ForgePlayGameId,
  score: number,
): Record<ForgePlayGameId, number> {
  const cur = loadForgePlayHighScores();
  const next = {
    ...cur,
    [gameId]: Math.max(cur[gameId] || 0, Math.floor(score)),
  };
  try {
    localStorage.setItem(HIGHSCORE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

interface TouchHoldButtonProps {
  label: string;
  icon: ReactNode;
  activeClass?: string;
  onHoldChange: (held: boolean) => void;
  sizeClass?: string;
}

function TouchHoldButton({
  label,
  icon,
  activeClass = 'bg-sky-500 text-slate-950 border-sky-300',
  onHoldChange,
  sizeClass = 'w-20 h-16 @sm:w-22 @sm:h-16',
}: TouchHoldButtonProps) {
  const [pressed, setPressed] = useState(false);

  const release = () => {
    setPressed(false);
    onHoldChange(false);
  };

  return (
    <button
      type="button"
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore
        }
        setPressed(true);
        onHoldChange(true);
      }}
      onPointerUp={(e) => {
        e.preventDefault();
        release();
      }}
      onPointerCancel={release}
      onLostPointerCapture={release}
      className={`${sizeClass} rounded-xl border flex flex-col items-center justify-center gap-0.5 font-bold text-xs select-none touch-none cursor-pointer transition-transform active:scale-95 ${
        pressed
          ? activeClass
          : 'bg-[#0c1322]/90 border-white/25 text-slate-100 hover:bg-[#16223a]'
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

interface ForgePlayGameViewportProps {
  gameId: ForgePlayGameId;
  quality: GraphicsQualityPreset;
  isFullscreen: boolean;
  build: InstalledBuild;
  metrics: BuildMetrics;
  software: SystemSoftwareState;
  highScores: Record<ForgePlayGameId, number>;
  onChangeQuality: (q: GraphicsQualityPreset) => void;
  onUpdateHighScore: (gameId: ForgePlayGameId, score: number) => void;
  onGamingLoadChange: (load: number) => void;
  onToggleFullscreen: () => void;
  onExitGame: () => void;
}

export function ForgePlayGameViewport({
  gameId,
  quality,
  isFullscreen,
  build,
  metrics,
  software,
  highScores,
  onChangeQuality,
  onUpdateHighScore,
  onGamingLoadChange,
  onToggleFullscreen,
  onExitGame,
}: ForgePlayGameViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ForgePlayGameEngine | null>(null);

  const [score, setScore] = useState(0);
  const [liveFps, setLiveFps] = useState(60);
  const [hudDetail, setHudDetail] = useState('Initializing 3D Viewport...');
  const [paused, setPaused] = useState(false);
  const [gameOverState, setGameOverState] = useState<{
    finalScore: number;
    summary: string;
    isNewBest: boolean;
  } | null>(null);

  const perf = useMemo(
    () => evaluateGamePerformance(build, metrics, software, quality),
    [build, metrics, software, quality],
  );

  const gameMeta = FORGEPLAY_CATALOG.find((g) => g.id === gameId) ?? FORGEPLAY_CATALOG[0];
  const highScoreRef = useRef(highScores[gameId] || 0);
  highScoreRef.current = highScores[gameId] || 0;
  const onUpdateHighScoreRef = useRef(onUpdateHighScore);
  onUpdateHighScoreRef.current = onUpdateHighScore;

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const engine = new ForgePlayGameEngine(el, gameId, {
      onScore: (s) => setScore(s),
      onHudDetail: (detail) => setHudDetail(detail),
      onFpsSample: (fps) => setLiveFps(fps),
      onGameOver: (finalScore, summary) => {
        const prevBest = highScoreRef.current;
        onUpdateHighScoreRef.current(gameId, finalScore);
        setGameOverState({
          finalScore,
          summary,
          isNewBest: finalScore > prevBest && finalScore > 0,
        });
      },
    });
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [gameId]);

  useEffect(() => {
    engineRef.current?.setQuality(quality);
    engineRef.current?.setPerformanceTarget(perf.targetFps, perf.stutterSeverity);
  }, [quality, perf.targetFps, perf.stutterSeverity]);

  useEffect(() => {
    engineRef.current?.setPaused(paused);
  }, [paused]);

  // Raise PC temperature and power draw while game is active
  useEffect(() => {
    if (paused || gameOverState) {
      onGamingLoadChange(0);
    } else {
      onGamingLoadChange(perf.gamingLoad);
    }
    return () => onGamingLoadChange(0);
  }, [paused, gameOverState, perf.gamingLoad, onGamingLoadChange]);

  const handleRestart = useCallback(() => {
    setGameOverState(null);
    setPaused(false);
    setScore(0);
    engineRef.current?.restart();
  }, []);

  const liveCpuTemp = Math.min(
    102,
    metrics.cpuTempIdleC +
      Math.round((metrics.cpuTempLoadC - metrics.cpuTempIdleC) * (paused || gameOverState ? 0.05 : perf.gamingLoad)),
  );
  const liveGpuTemp = Math.min(
    99,
    metrics.gpuTempIdleC +
      Math.round((metrics.gpuTempLoadC - metrics.gpuTempIdleC) * (paused || gameOverState ? 0.05 : perf.gamingLoad)),
  );

  return (
    <div className="relative w-full h-full @container bg-[#050810] flex flex-col overflow-hidden select-none">
      {/* Top Game HUD Bar */}
      <div className="bg-[#0b101d]/95 border-b border-white/10 px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2 text-xs z-20 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          {gameMeta.icon}
          <span className="font-bold text-white truncate">{gameMeta.title}</span>
          <span
            className={`px-2 py-0.5 rounded font-mono-tabular font-bold ${
              liveFps >= 55
                ? 'bg-emerald-500/20 text-emerald-300'
                : liveFps >= 30
                ? 'bg-amber-500/20 text-amber-300'
                : 'bg-rose-500/20 text-rose-300'
            }`}
          >
            {liveFps} FPS
          </span>
          <span className="font-mono-tabular text-amber-300 font-semibold hidden @sm:inline">
            Score {score} · Best {Math.max(score, highScores[gameId] || 0)}
          </span>
          <span className="font-mono-tabular text-slate-400 hidden @md:inline">
            · CPU {liveCpuTemp}°C · GPU {liveGpuTemp}°C · {perf.powerDrawW}W
          </span>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {(['low', 'medium', 'high'] as GraphicsQualityPreset[]).map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => onChangeQuality(q)}
              className={`min-h-[38px] px-2.5 py-1.5 rounded-lg uppercase font-semibold text-xs cursor-pointer ${
                quality === q
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-[#151e32] text-slate-300 hover:text-white'
              }`}
            >
              {q}
            </button>
          ))}

          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            title={paused ? 'Resume' : 'Pause'}
            className="min-h-[38px] px-2.5 py-1.5 bg-[#151e32] hover:bg-[#1f2c48] text-slate-100 rounded-lg flex items-center gap-1 cursor-pointer"
          >
            {paused ? <Play className="w-4 h-4 text-emerald-400" /> : <Pause className="w-4 h-4" />}
            <span className="hidden @sm:inline">{paused ? 'Resume' : 'Pause'}</span>
          </button>

          <button
            type="button"
            onClick={handleRestart}
            title="Restart"
            className="min-h-[38px] min-w-[38px] px-2.5 py-1.5 bg-[#151e32] hover:bg-[#1f2c48] text-slate-100 rounded-lg flex items-center justify-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleFullscreen}
            title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen (Pauses Workshop)'}
            className="min-h-[38px] px-2.5 py-1.5 bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/40 text-sky-200 rounded-lg flex items-center gap-1 cursor-pointer"
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="w-4 h-4" />
                <span className="hidden @sm:inline">Window</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-4 h-4" />
                <span className="hidden @sm:inline">Fullscreen</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onExitGame}
            title="Exit Game"
            className="min-h-[38px] px-2.5 py-1.5 bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/35 text-rose-200 rounded-lg flex items-center gap-1 cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span className="hidden @sm:inline">Exit</span>
          </button>
        </div>
      </div>

      {/* 3D WebGL Game Viewport */}
      <div className="relative flex-1 min-h-0">
        <div ref={mountRef} className="w-full h-full" />

        {/* Top-Left Compact Live Score & Perf Overlay */}
        <div className="absolute top-2 left-2.5 pointer-events-none flex flex-col gap-1">
          <div className="bg-[#090d16]/85 border border-white/12 rounded-lg px-3 py-1 text-xs font-mono-tabular text-white flex items-center gap-3 @sm:hidden">
            <span>Score {score}</span>
            <span className="text-amber-300">Best {Math.max(score, highScores[gameId] || 0)}</span>
          </div>
          <div className="bg-[#090d16]/82 border border-white/10 rounded px-2.5 py-1 text-xs font-mono-tabular text-slate-200">
            {hudDetail}
            {perf.stutterSeverity >= 0.4 && (
              <span className="ml-2 text-rose-400 font-semibold">
                · {perf.verdictLabel}
              </span>
            )}
          </div>
        </div>

        {/* Large On-Screen Touch Controls (Bottom-Left / Bottom-Right) */}
        {!paused && !gameOverState && (
          <div className="absolute inset-x-3 bottom-3 pointer-events-none flex items-end justify-between gap-2 z-10">
            {gameId === 'neon-racer' && (
              <>
                <div className="pointer-events-auto flex items-center gap-2.5">
                  <TouchHoldButton
                    label="LEFT"
                    icon={<ArrowLeft className="w-6 h-6" />}
                    onHoldChange={(v) => engineRef.current?.setTouchInput({ left: v })}
                  />
                  <TouchHoldButton
                    label="RIGHT"
                    icon={<ArrowRight className="w-6 h-6" />}
                    onHoldChange={(v) => engineRef.current?.setTouchInput({ right: v })}
                  />
                </div>
                <div className="pointer-events-auto">
                  <TouchHoldButton
                    label="BOOST"
                    icon={<Zap className="w-6 h-6" />}
                    activeClass="bg-amber-500 text-slate-950 border-amber-300"
                    sizeClass="w-24 h-16"
                    onHoldChange={(v) => engineRef.current?.setTouchInput({ up: v })}
                  />
                </div>
              </>
            )}

            {gameId === 'block-runner' && (
              <>
                <div className="pointer-events-auto">
                  <TouchHoldButton
                    label="DROP"
                    icon={<ArrowDown className="w-6 h-6" />}
                    sizeClass="w-24 h-16"
                    onHoldChange={(v) => engineRef.current?.setTouchInput({ down: v })}
                  />
                </div>
                <div className="pointer-events-auto">
                  <TouchHoldButton
                    label="JUMP"
                    icon={<ArrowUp className="w-6 h-6" />}
                    activeClass="bg-emerald-500 text-slate-950 border-emerald-300"
                    sizeClass="w-24 h-16"
                    onHoldChange={(v) => engineRef.current?.setTouchInput({ action: v })}
                  />
                </div>
              </>
            )}

            {gameId === 'space-blaster' && (
              <>
                <div className="pointer-events-auto flex items-center gap-2.5">
                  <TouchHoldButton
                    label="LEFT"
                    icon={<ArrowLeft className="w-6 h-6" />}
                    onHoldChange={(v) => engineRef.current?.setTouchInput({ left: v })}
                  />
                  <TouchHoldButton
                    label="RIGHT"
                    icon={<ArrowRight className="w-6 h-6" />}
                    onHoldChange={(v) => engineRef.current?.setTouchInput({ right: v })}
                  />
                </div>
                <div className="pointer-events-auto">
                  <TouchHoldButton
                    label="FIRE"
                    icon={<Crosshair className="w-6 h-6" />}
                    activeClass="bg-rose-500 text-white border-rose-300"
                    sizeClass="w-24 h-16"
                    onHoldChange={(v) => engineRef.current?.setTouchInput({ action: v })}
                  />
                </div>
              </>
            )}
          </div>
        )}

        {/* Pause Overlay */}
        {paused && !gameOverState && (
          <div className="absolute inset-0 z-30 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-[#0e1526] border border-white/15 rounded-xl p-5 w-full max-w-sm text-center space-y-3">
              <div className="text-lg font-bold text-white">Game Paused</div>
              <div className="text-sm text-slate-300">
                Quality: <span className="uppercase text-amber-300">{quality}</span> · {liveFps} FPS
              </div>
              <div className="flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => setPaused(false)}
                  className="min-h-[44px] py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm rounded-lg cursor-pointer"
                >
                  Resume Game
                </button>
                <button
                  type="button"
                  onClick={handleRestart}
                  className="min-h-[44px] py-2.5 bg-[#182238] hover:bg-[#233152] text-white font-semibold text-sm rounded-lg cursor-pointer"
                >
                  Restart
                </button>
                <button
                  type="button"
                  onClick={onExitGame}
                  className="min-h-[44px] py-2.5 bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/35 text-rose-200 font-semibold text-sm rounded-lg cursor-pointer"
                >
                  Exit to Launcher
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Game Over Overlay */}
        {gameOverState && (
          <div className="absolute inset-0 z-30 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-[#0e1526] border border-amber-400/35 rounded-xl p-5 w-full max-w-sm text-center space-y-3">
              <div className="text-xl font-bold text-white">Run Complete</div>
              <div className="text-sm text-slate-300">{gameOverState.summary}</div>
              <div className="p-3.5 bg-[#090e1a] border border-white/10 rounded-lg font-mono-tabular">
                <div className="text-3xl font-bold text-amber-400">
                  {gameOverState.finalScore}
                </div>
                <div className="text-xs text-slate-300 mt-1 flex items-center justify-center gap-1.5">
                  <Trophy className="w-4 h-4 text-amber-300" />
                  <span>
                    Best: {Math.max(gameOverState.finalScore, highScores[gameId] || 0)}
                  </span>
                  {gameOverState.isNewBest && (
                    <span className="text-emerald-400 font-bold">NEW RECORD!</span>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleRestart}
                  className="flex-1 min-h-[44px] py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm rounded-lg cursor-pointer"
                >
                  Play Again
                </button>
                <button
                  type="button"
                  onClick={onExitGame}
                  className="flex-1 min-h-[44px] py-2.5 bg-[#182238] hover:bg-[#233152] text-white font-semibold text-sm rounded-lg cursor-pointer"
                >
                  Launcher
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

interface ForgePlayAppProps {
  osLabel: string;
  build: InstalledBuild;
  metrics: BuildMetrics;
  software: SystemSoftwareState;
  driveConnected?: boolean;
  internetConnected?: boolean;
  downloadSpeedMbps?: number;
  isFullscreenActive?: boolean;
  onUpdateSoftware: (
    updater: (prev: SystemSoftwareState) => SystemSoftwareState,
  ) => void;
  onLaunchFullscreenGame?: (
    gameId: ForgePlayGameId,
    quality: GraphicsQualityPreset,
  ) => void;
  onGamingLoadChange: (load: number) => void;
  onUnlockAchievement?: (id: string) => void;
}

export function ForgePlayApp({
  osLabel,
  build,
  metrics,
  software,
  driveConnected = true,
  internetConnected = true,
  downloadSpeedMbps = 100,
  isFullscreenActive = false,
  onUpdateSoftware,
  onLaunchFullscreenGame,
  onGamingLoadChange,
  onUnlockAchievement,
}: ForgePlayAppProps) {
  const [activeGameId, setActiveGameId] = useState<ForgePlayGameId | null>(null);
  const [quality, setQuality] = useState<GraphicsQualityPreset>('medium');
  const [downloading, setDownloading] = useState<{
    id: ForgePlayGameId;
    progress: number;
  } | null>(null);
  const [downloadErr, setDownloadErr] = useState<string | null>(null);
  const [highScores, setHighScores] = useState<Record<ForgePlayGameId, number>>(
    () => loadForgePlayHighScores(),
  );

  const installedGames = software.installedGames ?? [];
  const nvme = software.drives.find((d) => d.id === 'nvme0');
  const hasDrive = Boolean(build.ssd && driveConnected && nvme);

  const usedDriveGb = useMemo(() => {
    if (!nvme) return 0;
    return Number(
      nvme.partitions.reduce((sum, p) => sum + p.usedGb, 0).toFixed(1),
    );
  }, [nvme]);

  const freeDriveGb = nvme
    ? Math.max(0, Number((nvme.totalGb - usedDriveGb).toFixed(1)))
    : 0;

  const perfPreview = useMemo(
    () => evaluateGamePerformance(build, metrics, software, quality),
    [build, metrics, software, quality],
  );

  const handleUpdateHighScore = useCallback(
    (gameId: ForgePlayGameId, score: number) => {
      setHighScores(saveForgePlayHighScore(gameId, score));
    },
    [],
  );

  const downloadingId = downloading?.id ?? null;

  useEffect(() => {
    if (!downloadingId) return;
    if (!internetConnected) {
      setDownloading(null);
      setDownloadErr('Download interrupted — PC internet connection went offline.');
      return;
    }
    const dlItem = FORGEPLAY_CATALOG.find((g) => g.id === downloadingId);
    const sizeGb = dlItem?.sizeGb ?? 15;
    const stepPerTick = Math.max(1.2, Math.min(28, (Math.max(5, downloadSpeedMbps) / sizeGb) * 1.4));
    const timer = window.setInterval(() => {
      setDownloading((prev) => {
        if (!prev) return null;
        return { ...prev, progress: Math.min(100, Number((prev.progress + stepPerTick).toFixed(1))) };
      });
    }, 120);

    return () => window.clearInterval(timer);
  }, [downloadingId, internetConnected, downloadSpeedMbps]);

  useEffect(() => {
    if (!downloading || downloading.progress < 100) return;
    const item = FORGEPLAY_CATALOG.find((g) => g.id === downloading.id);
    setDownloading(null);
    if (!item) return;

    onUpdateSoftware((soft) => {
      const curInstalled = soft.installedGames ?? [];
      if (curInstalled.includes(item.id)) return soft;
      const nextDrives = soft.drives.map((d) => {
        if (d.id !== 'nvme0') return d;
        const updatedParts = d.partitions.map((p, idx) => {
          // Allocate game data on main OS/largest writable partition
          if (
            p.fs !== 'FAT32' &&
            idx === d.partitions.findIndex((x) => x.fs !== 'FAT32')
          ) {
            return {
              ...p,
              usedGb: Number(
                Math.min(p.sizeGb, p.usedGb + item.sizeGb).toFixed(1),
              ),
            };
          }
          return p;
        });
        return { ...d, partitions: updatedParts };
      });
      return {
        ...soft,
        drives: nextDrives,
        installedGames: [...curInstalled, item.id],
      };
    });
  }, [downloading, onUpdateSoftware]);

  const startDownload = (item: ForgePlayCatalogItem) => {
    setDownloadErr(null);
    if (!internetConnected) {
      setDownloadErr('PC Internet Offline — Install a router, link LAN/Wi-Fi, and activate an ISP plan in Network Settings to download games.');
      return;
    }
    if (!hasDrive || !nvme) {
      setDownloadErr('No connected NVMe drive detected — plug Drive cable first.');
      return;
    }
    if (freeDriveGb < item.sizeGb) {
      setDownloadErr(
        `Insufficient NVMe0 storage for ${item.title}: needs ${item.sizeGb} GB, only ${freeDriveGb} GB free.`,
      );
      return;
    }
    setDownloading({ id: item.id, progress: 4 });
  };

  const handleUninstallGame = (item: ForgePlayCatalogItem) => {
    onUpdateSoftware((soft) => {
      const curInstalled = soft.installedGames ?? [];
      if (!curInstalled.includes(item.id)) return soft;
      const nextDrives = soft.drives.map((d) => {
        if (d.id !== 'nvme0') return d;
        const firstWritable = d.partitions.findIndex((x) => x.fs !== 'FAT32');
        return {
          ...d,
          partitions: d.partitions.map((p, idx) =>
            idx === firstWritable
              ? {
                  ...p,
                  usedGb: Number(Math.max(1, p.usedGb - item.sizeGb).toFixed(1)),
                }
              : p,
          ),
        };
      });
      return {
        ...soft,
        drives: nextDrives,
        installedGames: curInstalled.filter((id) => id !== item.id),
      };
    });
  };

  if (isFullscreenActive) {
    return (
      <div className="h-full bg-[#090d16] flex flex-col items-center justify-center p-6 text-center space-y-3 text-xs">
        <Gamepad2 className="w-10 h-10 text-amber-400" />
        <div className="text-sm font-bold text-white">
          ForgePlay is running in Fullscreen Mode
        </div>
        <div className="text-slate-400">
          Workshop 3D rendering is paused for smooth mobile performance.
        </div>
      </div>
    );
  }

  if (activeGameId) {
    return (
      <ForgePlayGameViewport
        gameId={activeGameId}
        quality={quality}
        isFullscreen={false}
        build={build}
        metrics={metrics}
        software={software}
        highScores={highScores}
        onChangeQuality={setQuality}
        onUpdateHighScore={handleUpdateHighScore}
        onGamingLoadChange={onGamingLoadChange}
        onToggleFullscreen={() => {
          if (onLaunchFullscreenGame) {
            onLaunchFullscreenGame(activeGameId, quality);
            setActiveGameId(null);
          }
        }}
        onExitGame={() => {
          onGamingLoadChange(0);
          setActiveGameId(null);
        }}
      />
    );
  }

  return (
    <div className="p-3.5 space-y-3 text-sm">
      {/* ForgePlay Header & Drive / Hardware Performance Bar */}
      <div className="bg-[#111827] border border-white/10 rounded-xl p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Gamepad2 className="w-6 h-6 text-amber-400" />
            <div>
              <div className="text-base font-bold text-white">
                ForgePlay Launcher · {osLabel}
              </div>
              <div className="text-xs text-slate-400">
                Download 3D games to NVMe0 &amp; test real hardware FPS
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-xs text-slate-400 mr-1">Quality:</span>
            {(['low', 'medium', 'high'] as GraphicsQualityPreset[]).map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setQuality(q)}
                className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs uppercase font-semibold cursor-pointer ${
                  quality === q
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-[#1a2234] text-slate-300 hover:text-white'
                }`}
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 @sm:grid-cols-3 gap-2 font-mono-tabular text-xs">
          <div className="px-3 py-2 bg-[#090d16] border border-white/8 rounded-lg flex items-center justify-between">
            <span className="text-slate-400 flex items-center gap-1.5">
              <HardDrive className="w-4 h-4 text-sky-400" />
              <span>NVMe0 Free</span>
            </span>
            <span className="text-white font-semibold">
              {hasDrive ? `${freeDriveGb} GB` : 'Offline'}
            </span>
          </div>

          <div className="px-3 py-2 bg-[#090d16] border border-white/8 rounded-lg flex items-center justify-between">
            <span className="text-slate-400 flex items-center gap-1.5">
              <Zap className="w-4 h-4 text-amber-400" />
              <span>Est. {quality.toUpperCase()}</span>
            </span>
            <span
              className={`font-semibold ${
                perfPreview.targetFps >= 60
                  ? 'text-emerald-400'
                  : perfPreview.targetFps >= 35
                  ? 'text-amber-300'
                  : 'text-rose-400'
              }`}
            >
              {perfPreview.targetFps} FPS · {perfPreview.verdictLabel}
            </span>
          </div>

          <div className="px-3 py-2 bg-[#090d16] border border-white/8 rounded-lg flex items-center justify-between">
            <span className="text-slate-400 flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-rose-400" />
              <span>Gaming Load</span>
            </span>
            <span className="text-slate-200 font-semibold">
              +{perfPreview.tempBoostC}°C · {perfPreview.powerDrawW}W
            </span>
          </div>
        </div>

        {!internetConnected && (
          <div className="px-3 py-2 rounded bg-rose-500/15 border border-rose-400/35 text-rose-200 text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>
              PC Internet Offline — Downloads are disabled. Already-installed games can still be played offline.
            </span>
          </div>
        )}

        {!software.drivers.gpu && (
          <div className="px-3 py-2 rounded bg-amber-500/15 border border-amber-400/35 text-amber-200 text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              GPU driver missing — install GPU drivers to eliminate 3D shader stuttering and boost FPS!
            </span>
          </div>
        )}

        {downloadErr && (
          <div className="px-3 py-2 rounded bg-rose-500/15 border border-rose-400/35 text-rose-200 text-xs">
            {downloadErr}
          </div>
        )}
      </div>

      {/* 3 Game Cards */}
      <div className="grid grid-cols-1 gap-2.5">
        {FORGEPLAY_CATALOG.map((game) => {
          const isInstalled = installedGames.includes(game.id);
          const isDownloadingThis = downloading?.id === game.id;
          const best = highScores[game.id] || 0;

          return (
            <div
              key={game.id}
              className={`bg-gradient-to-r ${game.accentClass} border rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3`}
            >
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <div className="w-11 h-11 rounded-lg bg-[#0b101d] border border-white/15 flex items-center justify-center shrink-0">
                  {game.icon}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-base text-white">{game.title}</span>
                    <span className="text-xs font-mono-tabular px-2 py-0.5 rounded bg-black/30 text-slate-300">
                      {game.sizeGb} GB
                    </span>
                    <span className="text-xs font-mono-tabular text-amber-300 flex items-center gap-1">
                      <Trophy className="w-3.5 h-3.5" />
                      Best: {best}
                    </span>
                  </div>
                  <div className="text-xs text-slate-200 mt-0.5">{game.tagline}</div>
                  <div className="text-xs text-slate-400 mt-0.5">{game.controlsHint}</div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {isDownloadingThis ? (
                  <div className="w-44 space-y-1">
                    <div className="flex justify-between text-xs font-mono-tabular text-sky-300">
                      <span>{downloadSpeedMbps} Mbps</span>
                      <span>{Math.round(downloading.progress)}%</span>
                    </div>
                    <div className="h-2.5 bg-[#090d16] rounded-full overflow-hidden border border-white/10">
                      <div
                        className="h-full bg-sky-400 transition-all duration-100"
                        style={{ width: `${downloading.progress}%` }}
                      />
                    </div>
                  </div>
                ) : isInstalled ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        onUnlockAchievement?.('gamer');
                        setActiveGameId(game.id);
                      }}
                      className="min-h-[44px] px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm rounded-lg flex items-center gap-1.5 cursor-pointer"
                    >
                      <Play className="w-4 h-4" />
                      <span>Play</span>
                    </button>
                    {onLaunchFullscreenGame && (
                      <button
                        type="button"
                        onClick={() => {
                          onUnlockAchievement?.('gamer');
                          onLaunchFullscreenGame(game.id, quality);
                        }}
                        title="Play Fullscreen (pauses workshop)"
                        className="min-h-[44px] min-w-[44px] px-3 py-2 bg-sky-500/25 hover:bg-sky-500/40 border border-sky-400/40 text-sky-100 font-semibold rounded-lg flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Maximize2 className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleUninstallGame(game)}
                      title={`Uninstall (Free ${game.sizeGb} GB)`}
                      className="min-h-[44px] min-w-[44px] px-3 py-2 bg-slate-900/80 hover:bg-rose-500/30 border border-white/10 text-slate-300 hover:text-rose-200 rounded-lg flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={Boolean(downloading) || !internetConnected}
                    onClick={() => startDownload(game)}
                    className="min-h-[44px] px-4 py-2 bg-sky-500 hover:bg-sky-400 disabled:opacity-45 text-slate-950 font-bold text-sm rounded-lg flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>{internetConnected ? `Download (${game.sizeGb} GB)` : 'Offline'}</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
