import { Maximize2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { soundEngine } from './audio/synth';
import { BenchmarkModal } from './components/BenchmarkModal';
import { BiosScreen } from './components/os/BiosScreen';
import { MonitorViewportShell } from './components/os/MonitorViewportShell';
import { OsInstallerScreen } from './components/os/OsInstallerScreen';
import { PaneOsDesktop } from './components/os/PaneOsDesktop';
import { BootMenuScreen, PostScreen } from './components/os/PostAndBootMenu';
import {
  renderSharedApp,
  SharedAppId,
} from './components/os/SharedApps';
import { TuxLabDesktop } from './components/os/TuxLabDesktop';
import { TitleScreen } from './components/TitleScreen';
import { WorkbenchHUD } from './components/WorkbenchHUD';
import {
  CLIENT_CONTRACTS,
  CORE_SLOT_ORDER,
  DEFAULT_BIOS_SETTINGS,
  HARDWARE_CATALOG,
  PERIPHERAL_SLOT_ORDER,
  SLOT_ORDER,
} from './data/catalog';
import { PCBuilderEngine } from './three/pcBuilderScene';
import {
  AnyHardwarePart,
  BiosSettings,
  BootStage,
  CameraPresetId,
  CaseFinishId,
  GameMode,
  GamePhase,
  InstalledBuild,
  MonitorPart,
  NavigationMode,
  OsId,
  PrebuiltRigPreset,
  RgbEffectId,
  RgbPresetId,
  SlotId,
  SsdPart,
  SystemSoftwareState,
} from './types/hardware';
import {
  canInstallPart,
  computeFanDutyAtTemp,
  createInitialDrives,
  createInitialSoftwareState,
  createJobSetup,
  evaluateBuild,
  evaluateJobChecklist,
  evaluatePost,
  getInstalledOses,
} from './utils/simulation';

const STORAGE_KEY = 'rigforge_career_v1';

function loadCareerProgress(): { completed: string[]; earnings: number } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { completed: [], earnings: 0 };
    const parsed = JSON.parse(raw) as {
      completed?: unknown;
      earnings?: unknown;
    };
    return {
      completed: Array.isArray(parsed.completed)
        ? (parsed.completed as string[])
        : [],
      earnings: typeof parsed.earnings === 'number' ? parsed.earnings : 0,
    };
  } catch {
    return { completed: [], earnings: 0 };
  }
}

function createShowcaseBuild(): InstalledBuild {
  const byId = (id: string) => HARDWARE_CATALOG.find((p) => p.id === id);
  return {
    motherboard: byId('mobo-x870e'),
    psu: byId('psu-1200'),
    cpu: byId('cpu-9950x'),
    ram: byId('ram-64'),
    ssd: byId('ssd-2tb'),
    cooler: byId('cooler-aio-240'),
    gpu: byId('gpu-4090'),
    monitor: byId('mon-27-360'),
    keyboard: byId('kb-65-he'),
    mouse: byId('mouse-magnesium'),
    headset: byId('hs-planar'),
  };
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<PCBuilderEngine | null>(null);

  const [phase, setPhase] = useState<GamePhase>('title');
  const [mode, setMode] = useState<GameMode>('career');
  const [selectedContractId, setSelectedContractId] = useState<string>(
    CLIENT_CONTRACTS[0].id,
  );
  const [careerState, setCareerState] = useState(() => loadCareerProgress());

  // Start with full showcase battlestation visible on Title Screen
  const [build, setBuild] = useState<InstalledBuild>(() => createShowcaseBuild());
  const [activeSlot, setActiveSlot] = useState<SlotId>('motherboard');
  const [hoveredSlot, setHoveredSlot] = useState<SlotId | null>(null);
  const [dockOpen, setDockOpen] = useState(true);
  const [poweredOn, setPoweredOn] = useState(false);

  // BIOS, Boot Flow & OS Software State
  const [bios, setBios] = useState<BiosSettings>(() => ({
    ...DEFAULT_BIOS_SETTINGS,
    bootOrder: [...DEFAULT_BIOS_SETTINGS.bootOrder],
    fanCurvePoints: [...DEFAULT_BIOS_SETTINGS.fanCurvePoints] as [
      number,
      number,
      number,
      number,
    ],
  }));
  const [software, setSoftware] = useState<SystemSoftwareState>(() =>
    createInitialSoftwareState(
      HARDWARE_CATALOG.find((p) => p.id === 'ssd-2tb') as SsdPart,
      true,
    ),
  );
  const [bootStage, setBootStage] = useState<BootStage>('off');
  const [monitorPortalEl, setMonitorPortalEl] = useState<HTMLDivElement | null>(
    null,
  );
  const [flatPopout, setFlatPopout] = useState(false);
  const [hudNotice, setHudNotice] = useState<string | null>(null);
  const [crashReason, setCrashReason] = useState<string>(
    'CLOCK_WATCHDOG_OVERCLOCK_TIMEOUT',
  );
  const [stressLoad, setStressLoad] = useState(0);

  const [caseFinish, setCaseFinish] = useState<CaseFinishId>('obsidian');
  const [rgbPreset, setRgbPreset] = useState<RgbPresetId>('amber');
  const [rgbEffect, setRgbEffect] = useState<RgbEffectId>('static');
  const [explodedFactor, setExplodedFactor] = useState(0);
  const [glassOpen, setGlassOpen] = useState(true);
  const [activeCamera, setActiveCamera] = useState<CameraPresetId>('setup');
  const [navigationMode, setNavigationMode] = useState<NavigationMode>('build');
  const [autoFrame, setAutoFrame] = useState(true);
  const [muted, setMuted] = useState(false);

  const [benchmarkProgress, setBenchmarkProgress] = useState(0);
  const [rewardGrantedThisRun, setRewardGrantedThisRun] = useState(false);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [isPortraitViewport, setIsPortraitViewport] = useState(() =>
    typeof window !== 'undefined'
      ? window.innerHeight > window.innerWidth * 1.02
      : false,
  );

  useEffect(() => {
    const syncOrientation = () => {
      setIsPortraitViewport(window.innerHeight > window.innerWidth * 1.02);
    };
    syncOrientation();
    window.addEventListener('resize', syncOrientation);
    window.addEventListener('orientationchange', syncOrientation);
    return () => {
      window.removeEventListener('resize', syncOrientation);
      window.removeEventListener('orientationchange', syncOrientation);
    };
  }, []);

  const handleEnterLandscapeFullscreen = useCallback(async () => {
    try {
      const rootEl = document.documentElement as HTMLElement & {
        webkitRequestFullscreen?: () => Promise<void>;
      };
      if (!document.fullscreenElement) {
        if (rootEl.requestFullscreen) {
          await rootEl.requestFullscreen();
        } else if (rootEl.webkitRequestFullscreen) {
          await rootEl.webkitRequestFullscreen();
        }
      }
      const orient = screen.orientation as ScreenOrientation & {
        lock?: (mode: string) => Promise<void>;
      };
      if (orient?.lock) {
        await orient.lock('landscape');
      }
    } catch {
      // Orientation lock or fullscreen may be blocked inside embedded frames
    }
  }, []);

  const metrics = useMemo(
    () => evaluateBuild(build, bios, software),
    [build, bios, software],
  );

  const postDiagnostic = useMemo(
    () => evaluatePost(build, bios, software),
    [build, bios, software],
  );

  const activeContractIndex = useMemo(
    () => CLIENT_CONTRACTS.findIndex((c) => c.id === selectedContractId),
    [selectedContractId],
  );
  const activeContract =
    activeContractIndex >= 0
      ? CLIENT_CONTRACTS[activeContractIndex]
      : CLIENT_CONTRACTS[0];
  const hasNextContract = activeContractIndex < CLIENT_CONTRACTS.length - 1;

  const jobChecklist = useMemo(
    () =>
      mode === 'career' && activeContract
        ? evaluateJobChecklist(
            activeContract,
            build,
            bios,
            software,
            metrics,
            bootStage,
          )
        : null,
    [mode, activeContract, build, bios, software, metrics, bootStage],
  );

  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const buildRef = useRef(build);
  buildRef.current = build;
  const autoFrameRef = useRef(autoFrame);
  autoFrameRef.current = autoFrame;
  const bootStageRef = useRef(bootStage);
  bootStageRef.current = bootStage;
  const navigationModeRef = useRef(navigationMode);
  navigationModeRef.current = navigationMode;
  const activeCameraRef = useRef(activeCamera);
  activeCameraRef.current = activeCamera;

  const handleSelectSlot = useCallback(
    (slot: SlotId, shouldFocus = true) => {
      setActiveSlot(slot);
      setDockOpen(true);
      soundEngine.playClick();
      engineRef.current?.setActiveSlot(slot, buildRef.current);

      const meta = SLOT_ORDER.find((s) => s.id === slot);
      if (navigationModeRef.current === 'freeroam') {
        const focusCam = meta?.cameraFocus ?? 'setup';
        setNavigationMode('build');
        setActiveCamera(focusCam);
        engineRef.current?.setNavigationMode('build', focusCam);
        return;
      }

      if (shouldFocus && autoFrameRef.current && meta) {
        setActiveCamera(meta.cameraFocus);
        engineRef.current?.focusCamera(meta.cameraFocus);
      }
    },
    [],
  );

  // Initialize Three.js WebGL scene on next frame so the UI paints immediately
  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    let cancelled = false;
    let engine: PCBuilderEngine | null = null;

    const rafId = window.requestAnimationFrame(() => {
      if (cancelled) return;
      try {
        engine = new PCBuilderEngine(
          mountEl,
          {
            onSelectSlot: (slot) => {
              if (phaseRef.current === 'playing') {
                if (bootStageRef.current !== 'off' && slot === 'monitor') {
                  setDockOpen(false);
                  setActiveCamera('monitor');
                  if (navigationModeRef.current === 'freeroam') {
                    setNavigationMode('build');
                    engineRef.current?.setNavigationMode('build', 'monitor');
                  } else {
                    engineRef.current?.focusCamera('monitor');
                  }
                  return;
                }
                handleSelectSlot(slot, navigationModeRef.current === 'freeroam');
              }
            },
            onHoverSlot: (slot) => {
              if (phaseRef.current === 'playing') {
                setHoveredSlot(slot);
              }
            },
          },
          buildRef.current,
        );
        engine.setTitleShowcase(phaseRef.current === 'title');
        engineRef.current = engine;
        setMonitorPortalEl(engine.getMonitorPortalElement());
      } catch (err) {
        setWebglError(
          err instanceof Error ? err.message : 'WebGL initialization failed',
        );
      }
    });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      setMonitorPortalEl(null);
      engine?.dispose();
      engineRef.current = null;
    };
  }, [handleSelectSlot]);

  useEffect(() => {
    engineRef.current?.syncBuild(build);
  }, [build]);

  useEffect(() => {
    engineRef.current?.setActiveSlot(activeSlot, buildRef.current);
  }, [activeSlot]);

  useEffect(() => {
    engineRef.current?.setTitleShowcase(phase === 'title');
  }, [phase]);

  useEffect(() => {
    engineRef.current?.setCaseFinish(caseFinish);
  }, [caseFinish]);

  useEffect(() => {
    engineRef.current?.setRgbPreset(rgbPreset);
  }, [rgbPreset]);

  useEffect(() => {
    engineRef.current?.setRgbEffect(rgbEffect);
  }, [rgbEffect]);

  useEffect(() => {
    const duty = computeFanDutyAtTemp(
      metrics.cpuTempIdleC,
      bios.fanCurvePoints,
    );
    engineRef.current?.setFanDuty(duty);
  }, [metrics.cpuTempIdleC, bios.fanCurvePoints]);

  useEffect(() => {
    engineRef.current?.setExplodedFactor(explodedFactor);
  }, [explodedFactor]);

  useEffect(() => {
    engineRef.current?.setGlassOpen(glassOpen);
  }, [glassOpen]);

  useEffect(() => {
    if (phase === 'benchmark') return;
    const liveCpuTemp = Math.round(
      metrics.cpuTempIdleC +
        (metrics.cpuTempLoadC - metrics.cpuTempIdleC) * stressLoad,
    );
    const liveDuty = computeFanDutyAtTemp(liveCpuTemp, bios.fanCurvePoints);
    engineRef.current?.setFanDuty(liveDuty);
    engineRef.current?.setPowerState(
      poweredOn,
      stressLoad,
      liveCpuTemp,
      metrics.estimatedFps || 144,
      poweredOn ? (bootStage === 'off' ? 'post' : bootStage) : 'off',
    );
  }, [
    poweredOn,
    phase,
    stressLoad,
    metrics.cpuTempIdleC,
    metrics.cpuTempLoadC,
    metrics.estimatedFps,
    bios.fanCurvePoints,
    bootStage,
  ]);

  useEffect(() => {
    engineRef.current?.setMonitorOverlayActive(
      phase === 'playing' &&
        bootStage !== 'off' &&
        Boolean(build.monitor) &&
        !flatPopout,
    );
  }, [phase, bootStage, build.monitor, flatPopout]);

  const startBootSequence = useCallback(
    (
      targetBuild: InstalledBuild,
      targetBios: BiosSettings,
      targetSoftware: SystemSoftwareState,
    ) => {
      const diag = evaluatePost(targetBuild, targetBios, targetSoftware);
      soundEngine.playPostBeepCode(diag.beepCode);

      if (!targetBuild.monitor) {
        setPoweredOn(diag.canPowerOn);
        setBootStage('off');
        setNavigationMode('build');
        setDockOpen(true);
        setActiveSlot('monitor');
        setActiveCamera('peripherals');
        engineRef.current?.setNavigationMode('build', 'peripherals');
        setHudNotice(
          diag.canPowerOn
            ? 'Tower powered on — install a Monitor in Peripherals to view the OS.'
            : 'POST fault detected — resolve hardware issues and install a Monitor.',
        );
        return;
      }

      setHudNotice(null);
      setFlatPopout(false);
      setNavigationMode('build');
      setPoweredOn(diag.canPowerOn);
      setGlassOpen(false);
      setExplodedFactor(0);
      setDockOpen(false);
      setBootStage('post');
      setActiveCamera('monitor');
      engineRef.current?.setNavigationMode('build', 'monitor');
    },
    [],
  );

  // Auto-advance POST -> OS / Boot Menu / Installer after brief delay unless stopped by user or error
  useEffect(() => {
    if (bootStage !== 'post' || !postDiagnostic.postPassed) return;
    const delayMs = bios.fastBoot ? 900 : 2100;
    const timer = window.setTimeout(() => {
      // Check unstable overclock crash during boot
      if (metrics.ocStability === 'unstable') {
        setCrashReason('CLOCK_WATCHDOG_OVERCLOCK_TIMEOUT');
        setBootStage('crash');
        return;
      }

      const firstDev = bios.bootOrder[0];
      if (firstDev === 'usb') {
        setBootStage('installer');
        return;
      }
      if (firstDev === 'network') {
        // Stay on POST showing PXE failure message
        return;
      }

      const oses = getInstalledOses(software.drives);
      if (oses.length === 0) {
        // No OS installed yet -> stay on POST prompt so player picks F12 / USB
        return;
      }
      if (oses.length > 1) {
        setBootStage('boot-menu');
        return;
      }
      setBootStage(oses[0]);
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [
    bootStage,
    postDiagnostic.postPassed,
    bios.fastBoot,
    bios.bootOrder,
    software.drives,
    metrics.ocStability,
  ]);

  const handleStartGame = useCallback(
    (chosenMode?: GameMode) => {
      soundEngine.playClick();
      try {
        const orient = screen.orientation as ScreenOrientation & {
          lock?: (mode: string) => Promise<void>;
        };
        orient?.lock?.('landscape')?.catch?.(() => {});
      } catch {
        // Ignore when browser disallows lock outside fullscreen
      }
      const targetMode = chosenMode ?? mode;
      if (chosenMode) setMode(chosenMode);
      setPoweredOn(false);
      setBootStage('off');
      setNavigationMode('build');
      setExplodedFactor(0);
      setStressLoad(0);
      setDockOpen(true);

      if (
        targetMode === 'career' &&
        activeContract &&
        activeContract.scenario !== 'hardware-build'
      ) {
        const setup = createJobSetup(activeContract);
        setBuild(setup.build);
        setBios(setup.bios);
        setSoftware(setup.software);
        setGlassOpen(false);
        setActiveSlot('motherboard');
        setActiveCamera('setup');
        setPhase('playing');
        engineRef.current?.setNavigationMode('build', 'setup');
        return;
      }

      setBuild({});
      setBios({
        ...DEFAULT_BIOS_SETTINGS,
        bootOrder: [...DEFAULT_BIOS_SETTINGS.bootOrder],
        fanCurvePoints: [...DEFAULT_BIOS_SETTINGS.fanCurvePoints] as [
          number,
          number,
          number,
          number,
        ],
      });
      setGlassOpen(true);
      setActiveSlot('motherboard');
      setActiveCamera('setup');
      setSoftware(createInitialSoftwareState(undefined, true));
      setPhase('playing');
      engineRef.current?.setNavigationMode('build', 'setup');
    },
    [mode, activeContract],
  );

  const handleInstallPart = useCallback(
    (part: AnyHardwarePart) => {
      const check = canInstallPart(build, part);
      if (!check.ok) {
        soundEngine.playError();
        return;
      }

      const wasEmpty = !build[part.slot];
      const nextBuild: InstalledBuild = { ...build, [part.slot]: part };
      setBuild(nextBuild);
      setPoweredOn(false);
      setBootStage('off');
      setFlatPopout(false);
      if (part.slot === 'monitor') setHudNotice(null);
      soundEngine.playInstall(
        part.slot === 'gpu' || part.slot === 'psu' || part.slot === 'monitor',
      );

      if (part.slot === 'ssd') {
        setSoftware((prev) => ({
          ...prev,
          drives: prev.drives.map((d) =>
            d.id === 'nvme0'
              ? {
                  ...d,
                  name: `${part.brand} ${part.name}`,
                  totalGb: (part as SsdPart).capacityTb * 1000,
                }
              : d,
          ),
        }));
      }

      if (wasEmpty) {
        const isPeripheral = PERIPHERAL_SLOT_ORDER.some(
          (s) => s.id === part.slot,
        );
        const currentList = isPeripheral
          ? PERIPHERAL_SLOT_ORDER
          : CORE_SLOT_ORDER;
        let nextEmpty = currentList.find((s) => !nextBuild[s.id]);

        if (
          !nextEmpty &&
          !isPeripheral &&
          mode === 'career' &&
          activeContract?.requiresPeripherals
        ) {
          nextEmpty = PERIPHERAL_SLOT_ORDER.find((s) => !nextBuild[s.id]);
        }

        if (nextEmpty) {
          setActiveSlot(nextEmpty.id);
          if (autoFrameRef.current) {
            setActiveCamera(nextEmpty.cameraFocus);
            engineRef.current?.focusCamera(nextEmpty.cameraFocus);
          }
        }
      }
    },
    [build, mode, activeContract],
  );

  const handleInstallParts = useCallback((parts: AnyHardwarePart[]) => {
    if (parts.length === 0) return;
    let nextBuild: InstalledBuild = { ...buildRef.current };
    let installedAny = false;
    let installedHeavy = false;
    let installedSsd: SsdPart | null = null;
    let installedMonitor = false;

    for (const part of parts) {
      const check = canInstallPart(nextBuild, part);
      if (!check.ok) continue;
      nextBuild = { ...nextBuild, [part.slot]: part };
      installedAny = true;
      if (part.slot === 'gpu' || part.slot === 'psu' || part.slot === 'monitor') {
        installedHeavy = true;
      }
      if (part.slot === 'ssd') {
        installedSsd = part as SsdPart;
      }
      if (part.slot === 'monitor') {
        installedMonitor = true;
      }
    }

    if (!installedAny) {
      soundEngine.playError();
      return;
    }

    setBuild(nextBuild);
    setPoweredOn(false);
    setBootStage('off');
    setFlatPopout(false);
    if (installedMonitor) setHudNotice(null);
    soundEngine.playInstall(installedHeavy);

    if (installedSsd) {
      const ssdPart = installedSsd;
      setSoftware((prev) => ({
        ...prev,
        drives: prev.drives.map((d) =>
          d.id === 'nvme0'
            ? {
                ...d,
                name: `${ssdPart.brand} ${ssdPart.name}`,
                totalGb: ssdPart.capacityTb * 1000,
              }
            : d,
        ),
      }));
    }
  }, []);

  const handleRemoveSlot = useCallback((slot: SlotId) => {
    soundEngine.playRemove();
    setPoweredOn(false);
    setBootStage('off');
    setFlatPopout(false);
    setDockOpen(true);
    setBuild((prev) => {
      const next = { ...prev };
      delete next[slot];
      if (slot === 'motherboard') {
        delete next.cpu;
        delete next.ram;
        delete next.ssd;
        delete next.cooler;
        delete next.gpu;
      } else if (slot === 'cpu') {
        delete next.cooler;
      }
      return next;
    });
  }, []);

  const handleTogglePower = useCallback(() => {
    if (poweredOn || bootStage !== 'off') {
      soundEngine.playClick();
      setPoweredOn(false);
      setBootStage('off');
      setFlatPopout(false);
      setDockOpen(true);
      return;
    }
    startBootSequence(build, bios, software);
  }, [poweredOn, bootStage, build, bios, software, startBootSequence]);

  const handleRunBenchmark = useCallback(() => {
    if (!metrics.canBoot) {
      soundEngine.playError();
      return;
    }
    if (!poweredOn) {
      soundEngine.playPowerOn();
      setPoweredOn(true);
    } else {
      soundEngine.playClick();
    }
    setGlassOpen(false);
    setExplodedFactor(0);
    setBenchmarkProgress(0);
    setRewardGrantedThisRun(false);
    setPhase('benchmark');
  }, [metrics.canBoot, poweredOn]);

  // Animate benchmark stress test progress & record career reward on pass (once per contract)
  useEffect(() => {
    if (phase !== 'benchmark') return;

    let raf = 0;
    const durationMs = 4200;
    const start = performance.now();
    let lastUiUpdate = 0;
    let finalized = false;

    const step = (now: number) => {
      const p = Math.min(1, (now - start) / durationMs);
      const temp =
        metrics.cpuTempIdleC +
        (metrics.cpuTempLoadC - metrics.cpuTempIdleC) * p;
      engineRef.current?.setPowerState(
        true,
        p,
        temp,
        metrics.estimatedFps || 144,
        'pane-os',
      );

      if (now - lastUiUpdate >= 50 || p >= 1) {
        lastUiUpdate = now;
        setBenchmarkProgress(p);
      }

      if (p < 1) {
        raf = requestAnimationFrame(step);
      } else if (!finalized) {
        finalized = true;
        soundEngine.playBenchmarkComplete();

        if (mode === 'career' && activeContract && jobChecklist?.passed) {
          setCareerState((prev) => {
            if (prev.completed.includes(activeContract.id)) {
              return prev;
            }
            setRewardGrantedThisRun(true);
            const next = {
              completed: [...prev.completed, activeContract.id],
              earnings: prev.earnings + activeContract.reward,
            };
            try {
              localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
            } catch {
              // ignore storage quota errors
            }
            return next;
          });
        }
      }
    };
    raf = requestAnimationFrame(step);

    return () => cancelAnimationFrame(raf);
  }, [phase, mode, activeContract, jobChecklist, metrics]);

  const handleVerifyJob = useCallback(() => {
    if (!activeContract) return;
    soundEngine.playClick();
    setStressLoad(0);
    setFlatPopout(false);
    setBenchmarkProgress(1);

    if (mode === 'career' && jobChecklist?.passed) {
      soundEngine.playBenchmarkComplete();
      let granted = false;
      setCareerState((prev) => {
        if (prev.completed.includes(activeContract.id)) {
          return prev;
        }
        granted = true;
        const next = {
          completed: [...prev.completed, activeContract.id],
          earnings: prev.earnings + activeContract.reward,
        };
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore storage quota errors
        }
        return next;
      });
      setRewardGrantedThisRun(granted);
    } else {
      setRewardGrantedThisRun(false);
    }
    setPhase('benchmark');
  }, [activeContract, mode, jobChecklist]);

  const handleResetBuild = useCallback(() => {
    soundEngine.playRemove();
    setPoweredOn(false);
    setBootStage('off');
    setFlatPopout(false);
    setDockOpen(true);
    setExplodedFactor(0);
    setGlassOpen(true);
    setBuild({});
    setActiveSlot('motherboard');
    setActiveCamera('setup');
    engineRef.current?.focusCamera('setup');
  }, []);

  const handleLoadSampleRig = useCallback(() => {
    soundEngine.playInstall(true);
    const showcase = createShowcaseBuild();
    const freshSoft = createInitialSoftwareState(
      showcase.ssd as SsdPart,
      true,
    );
    setBuild(showcase);
    setSoftware(freshSoft);
    setGlassOpen(false);
    setExplodedFactor(0);
    startBootSequence(showcase, bios, freshSoft);
  }, [bios, startBootSequence]);

  const handleLoadPrebuilt = useCallback(
    (
      preset: PrebuiltRigPreset,
      includePeripherals: boolean,
      autoBoot: boolean,
    ) => {
      soundEngine.playInstall(true);
      const byId = (id?: string) =>
        id ? HARDWARE_CATALOG.find((p) => p.id === id) : undefined;
      const cur = buildRef.current;

      const nextBuild: InstalledBuild = {
        motherboard: byId(preset.partIds.motherboard),
        psu: byId(preset.partIds.psu),
        cpu: byId(preset.partIds.cpu),
        ram: byId(preset.partIds.ram),
        ssd: byId(preset.partIds.ssd),
        cooler: byId(preset.partIds.cooler),
        gpu: byId(preset.partIds.gpu),
        monitor: includePeripherals
          ? byId(preset.partIds.monitor)
          : cur.monitor,
        keyboard: includePeripherals
          ? byId(preset.partIds.keyboard)
          : cur.keyboard,
        mouse: includePeripherals ? byId(preset.partIds.mouse) : cur.mouse,
        headset: includePeripherals
          ? byId(preset.partIds.headset)
          : cur.headset,
      };

      const defaultBios: BiosSettings = {
        ...DEFAULT_BIOS_SETTINGS,
        bootOrder: [...DEFAULT_BIOS_SETTINGS.bootOrder],
        fanCurvePoints: [...DEFAULT_BIOS_SETTINGS.fanCurvePoints] as [
          number,
          number,
          number,
          number,
        ],
      };

      const ssdPart = nextBuild.ssd as SsdPart | undefined;
      const freshSoft: SystemSoftwareState = {
        ...createInitialSoftwareState(ssdPart, true),
        drives: createInitialDrives(ssdPart, true, Boolean(preset.dualBoot)),
      };

      setBuild(nextBuild);
      setCaseFinish(preset.caseFinish);
      setRgbPreset(preset.rgbPreset);
      setRgbEffect(preset.rgbEffect);
      setBios(defaultBios);
      setSoftware(freshSoft);
      setStressLoad(0);
      setExplodedFactor(0);
      setHudNotice(null);

      if (autoBoot) {
        startBootSequence(nextBuild, defaultBios, freshSoft);
      } else {
        setPoweredOn(false);
        setBootStage('off');
        setFlatPopout(false);
        setGlassOpen(true);
        setDockOpen(true);
        setActiveCamera('setup');
        engineRef.current?.focusCamera('setup');
      }
    },
    [startBootSequence],
  );

  const handleNextContract = useCallback(() => {
    if (!hasNextContract) return;
    soundEngine.playClick();
    const nextContract = CLIENT_CONTRACTS[activeContractIndex + 1];
    setSelectedContractId(nextContract.id);
    setPoweredOn(false);
    setBootStage('off');
    setNavigationMode('build');
    setFlatPopout(false);
    setDockOpen(true);
    setExplodedFactor(0);
    setStressLoad(0);
    setActiveSlot('motherboard');
    setActiveCamera('setup');
    setPhase('playing');
    engineRef.current?.setNavigationMode('build', 'setup');

    if (nextContract.scenario !== 'hardware-build') {
      const setup = createJobSetup(nextContract);
      setBuild(setup.build);
      setBios(setup.bios);
      setSoftware(setup.software);
      setGlassOpen(false);
    } else {
      setGlassOpen(true);
      setBuild({});
      setBios({
        ...DEFAULT_BIOS_SETTINGS,
        bootOrder: [...DEFAULT_BIOS_SETTINGS.bootOrder],
        fanCurvePoints: [...DEFAULT_BIOS_SETTINGS.fanCurvePoints] as [
          number,
          number,
          number,
          number,
        ],
      });
      setSoftware(createInitialSoftwareState(undefined, true));
    }
  }, [activeContractIndex, hasNextContract]);

  const handleReturnTitle = useCallback(() => {
    soundEngine.playClick();
    setPoweredOn(false);
    setBootStage('off');
    setNavigationMode('build');
    setFlatPopout(false);
    setDockOpen(true);
    setExplodedFactor(0);
    setGlassOpen(false);
    setBuild(createShowcaseBuild());
    setActiveCamera('setup');
    engineRef.current?.setNavigationMode('build', 'setup');
    setPhase('title');
  }, []);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      soundEngine.setMuted(next);
      return next;
    });
  }, []);

  const handleSelectCamera = useCallback((id: CameraPresetId) => {
    soundEngine.playClick();
    setActiveCamera(id);
    if (navigationModeRef.current === 'freeroam') {
      setNavigationMode('build');
      engineRef.current?.setNavigationMode('build', id);
    } else {
      engineRef.current?.focusCamera(id);
    }
  }, []);

  const handleChangeNavigationMode = useCallback((nextMode: NavigationMode) => {
    soundEngine.playClick();
    setNavigationMode(nextMode);
    if (nextMode === 'freeroam') {
      setDockOpen(false);
      setFlatPopout(false);
      engineRef.current?.setNavigationMode('freeroam');
    } else {
      engineRef.current?.setNavigationMode('build', activeCameraRef.current);
    }
  }, []);

  const handleFreeRoamMove = useCallback((forward: number, strafe: number) => {
    engineRef.current?.setFreeRoamInput(forward, strafe);
  }, []);

  const handleToggleAutoFrame = useCallback(() => {
    soundEngine.playClick();
    setAutoFrame((prev) => !prev);
  }, []);

  const handleToggleDock = useCallback(() => {
    if (navigationModeRef.current === 'freeroam') {
      setNavigationMode('build');
      engineRef.current?.setNavigationMode('build', activeCameraRef.current);
      setDockOpen(true);
      return;
    }
    setDockOpen((p) => !p);
  }, []);

  const handleChangeCaseFinish = useCallback((id: CaseFinishId) => {
    soundEngine.playClick();
    setCaseFinish(id);
  }, []);

  const handleChangeRgbPreset = useCallback((id: RgbPresetId) => {
    soundEngine.playClick();
    setRgbPreset(id);
  }, []);

  const handleToggleGlass = useCallback(() => {
    soundEngine.playClick();
    setGlassOpen((p) => !p);
  }, []);

  const handlePause = useCallback(() => {
    soundEngine.playClick();
    setPhase('paused');
  }, []);

  const handleResume = useCallback(() => {
    soundEngine.playClick();
    setPhase('playing');
  }, []);

  const handleSwitchMode = useCallback((nextMode: GameMode) => {
    soundEngine.playClick();
    setMode(nextMode);
  }, []);

  // Keyboard shortcuts (disabled while interactive BIOS/OS screen is expanded)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const targetTag = (e.target as HTMLElement | null)?.tagName;
      const isInteractiveTarget =
        targetTag === 'BUTTON' ||
        targetTag === 'INPUT' ||
        targetTag === 'SELECT' ||
        targetTag === 'TEXTAREA' ||
        targetTag === 'A';

      if (phase === 'title') {
        if ((e.key === 'Enter' || e.key === ' ') && !isInteractiveTarget) {
          e.preventDefault();
          handleStartGame();
        }
        return;
      }

      if (e.key === 'Escape') {
        if (bootStage !== 'off' && flatPopout) {
          if (bootStage === 'bios') return;
          setFlatPopout(false);
          return;
        }
        if (bootStage === 'bios') return; // BIOS handles its own Esc
        e.preventDefault();
        if (phase === 'playing') {
          setPhase('paused');
        } else if (
          phase === 'paused' ||
          (phase === 'benchmark' && benchmarkProgress >= 1)
        ) {
          setPhase('playing');
        }
        return;
      }

      if (
        phase === 'playing' &&
        targetTag !== 'INPUT' &&
        targetTag !== 'TEXTAREA' &&
        targetTag !== 'SELECT' &&
        !flatPopout
      ) {
        if ((e.key === 'h' || e.key === 'H') && bootStage === 'off') {
          if (navigationModeRef.current === 'freeroam') {
            setNavigationMode('build');
            engineRef.current?.setNavigationMode('build', activeCameraRef.current);
            setDockOpen(true);
          } else {
            setDockOpen((prev) => !prev);
          }
          return;
        }
        if ((e.key === 'f' || e.key === 'F') && bootStage === 'off') {
          handleChangeNavigationMode(
            navigationModeRef.current === 'freeroam' ? 'build' : 'freeroam',
          );
          return;
        }
        if (bootStage === 'off' && navigationModeRef.current === 'build') {
          const num = parseInt(e.key, 10);
          if (num >= 1 && num <= CORE_SLOT_ORDER.length) {
            handleSelectSlot(CORE_SLOT_ORDER[num - 1].id, true);
          }
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    phase,
    benchmarkProgress,
    bootStage,
    flatPopout,
    dockOpen,
    handleStartGame,
    handleSelectSlot,
    handleChangeNavigationMode,
  ]);

  const continueBootFromPost = useCallback(() => {
    if (!postDiagnostic.postPassed) return;
    if (metrics.ocStability === 'unstable') {
      setCrashReason('CLOCK_WATCHDOG_OVERCLOCK_TIMEOUT');
      setBootStage('crash');
      return;
    }
    const first = bios.bootOrder[0];
    if (first === 'usb') {
      setBootStage('installer');
      return;
    }
    const oses = getInstalledOses(software.drives);
    if (first === 'nvme' && oses.length === 1) {
      setBootStage(oses[0]);
      return;
    }
    setBootStage('boot-menu');
  }, [postDiagnostic.postPassed, metrics.ocStability, bios.bootOrder, software.drives]);

  const installedMonitor = build.monitor as MonitorPart | undefined;
  const monitorLabel = installedMonitor
    ? `${installedMonitor.sizeInches}" ${installedMonitor.panelType} · ${installedMonitor.refreshHz}Hz`
    : 'No DisplayPort Monitor';

  const installedOses = getInstalledOses(software.drives);

  return (
    <div className="w-screen h-screen bg-[#070a0f] flex flex-col items-center justify-center overflow-hidden">
      <main
        className={
          isPortraitViewport
            ? 'relative w-full aspect-video max-h-full overflow-hidden bg-[#0e1117] border-y border-white/12 shadow-2xl'
            : 'relative w-full h-full overflow-hidden bg-[#0e1117]'
        }
      >
        {/* Dedicated WebGL + CSS3D Mount Container */}
        <div
          ref={canvasMountRef}
          className="absolute inset-0 z-0 w-full h-full"
        />

        {webglError && (
          <div className="absolute inset-0 z-10 flex items-center justify-center pointer-events-none">
            <div className="bg-[#12161f] border border-white/10 rounded-xl px-6 py-4 text-sm text-slate-300 max-w-md text-center">
              3D WebGL preview is unavailable in this browser ({webglError}). You
              can still configure parts and run compatibility/benchmark checks
              below.
            </div>
          </div>
        )}

      {phase === 'title' && (
        <TitleScreen
          mode={mode}
          onSelectMode={setMode}
          selectedContractId={selectedContractId}
          onSelectContract={setSelectedContractId}
          completedContracts={careerState.completed}
          careerEarnings={careerState.earnings}
          onStart={handleStartGame}
        />
      )}

      {phase !== 'title' && (
        <WorkbenchHUD
          build={build}
          metrics={metrics}
          activeSlot={activeSlot}
          hoveredSlot={hoveredSlot}
          onSelectSlot={handleSelectSlot}
          onInstallPart={handleInstallPart}
          onInstallParts={handleInstallParts}
          onRemoveSlot={handleRemoveSlot}
          dockOpen={dockOpen}
          onToggleDock={handleToggleDock}
          poweredOn={poweredOn}
          onTogglePower={handleTogglePower}
          onRunBenchmark={handleRunBenchmark}
          caseFinish={caseFinish}
          onChangeCaseFinish={handleChangeCaseFinish}
          rgbPreset={rgbPreset}
          onChangeRgbPreset={handleChangeRgbPreset}
          explodedFactor={explodedFactor}
          onChangeExploded={setExplodedFactor}
          glassOpen={glassOpen}
          onToggleGlass={handleToggleGlass}
          activeCamera={activeCamera}
          onSelectCamera={handleSelectCamera}
          autoFrame={autoFrame}
          onToggleAutoFrame={handleToggleAutoFrame}
          muted={muted}
          onToggleMute={handleToggleMute}
          onResetBuild={handleResetBuild}
          onLoadSampleRig={handleLoadSampleRig}
          onLoadPrebuilt={handleLoadPrebuilt}
          onPause={handlePause}
          mode={mode}
          activeContract={activeContract}
          careerEarnings={careerState.earnings}
          jobReady={Boolean(jobChecklist?.passed)}
          onVerifyJob={handleVerifyJob}
          monitorModeActive={
            bootStage !== 'off' && Boolean(build.monitor) && !flatPopout
          }
          navigationMode={navigationMode}
          onChangeNavigationMode={handleChangeNavigationMode}
          onFreeRoamMove={handleFreeRoamMove}
          hudNotice={hudNotice}
          onDismissNotice={() => setHudNotice(null)}
        />
      )}

      {/* Interactive Monitor Display (projected directly onto the 3D monitor via CSS3D) */}
      {phase === 'playing' && bootStage !== 'off' && (
        <MonitorViewportShell
          bootStage={bootStage}
          hasMonitor={Boolean(build.monitor)}
          monitorLabel={monitorLabel}
          portalEl={monitorPortalEl}
          flatPopout={flatPopout}
          dockOpen={dockOpen}
          navigationMode={navigationMode}
          onChangeNavigationMode={handleChangeNavigationMode}
          onToggleFlatPopout={() => setFlatPopout((p) => !p)}
          onFocusMonitorCamera={() => {
            setDockOpen(false);
            setNavigationMode('build');
            setActiveCamera('monitor');
            engineRef.current?.setNavigationMode('build', 'monitor');
          }}
          onOpenDeskParts={() => {
            setFlatPopout(false);
            setNavigationMode('build');
            setDockOpen(true);
            setActiveCamera('setup');
            engineRef.current?.setNavigationMode('build', 'setup');
          }}
          onReboot={() => startBootSequence(build, bios, software)}
          onEnterBios={() => {
            if (postDiagnostic.postPassed) setBootStage('bios');
          }}
          onPowerOff={() => {
            soundEngine.playClick();
            setPoweredOn(false);
            setBootStage('off');
            setFlatPopout(false);
            setNavigationMode('build');
            setDockOpen(true);
            engineRef.current?.setNavigationMode('build', 'setup');
          }}
          onPause={handlePause}
          contractBrief={
            mode === 'career' && activeContract
              ? `${activeContract.title} · ${activeContract.brief}`
              : undefined
          }
          jobAction={
            mode === 'career' &&
            activeContract &&
            activeContract.scenario !== 'hardware-build'
              ? {
                  label: jobChecklist?.passed
                    ? `Complete & Claim +$${activeContract.reward}`
                    : 'Verify Job',
                  ready: Boolean(jobChecklist?.passed),
                  onSubmit: handleVerifyJob,
                }
              : undefined
          }
        >
          {bootStage === 'post' && (
            <PostScreen
              diagnostic={postDiagnostic}
              onEnterBios={() => setBootStage('bios')}
              onEnterBootMenu={() => setBootStage('boot-menu')}
              onContinueBoot={continueBootFromPost}
              onPowerOff={() => {
                setPoweredOn(false);
                setBootStage('off');
                setFlatPopout(false);
                setDockOpen(true);
              }}
            />
          )}

          {bootStage === 'bios' && (
            <BiosScreen
              build={build}
              metrics={metrics}
              bios={bios}
              drives={software.drives}
              onSaveAndExit={(nextBios) => {
                setBios(nextBios);
                startBootSequence(build, nextBios, software);
              }}
              onDiscardAndExit={() => startBootSequence(build, bios, software)}
              onBootUsb={(nextBios) => {
                setBios(nextBios);
                setBootStage('installer');
              }}
            />
          )}

          {bootStage === 'boot-menu' && (
            <BootMenuScreen
              availableOses={installedOses}
              defaultBootOs={software.defaultBootOs}
              hasSsd={Boolean(build.ssd)}
              onBootOs={(os: OsId) => setBootStage(os)}
              onBootUsb={() => setBootStage('installer')}
              onEnterBios={() => setBootStage('bios')}
            />
          )}

          {bootStage === 'crash' && (
            <div className="w-full h-full bg-[#0a3c8c] text-white p-8 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="text-6xl font-bold">:(</div>
                <div className="text-xl font-semibold">
                  RigForge encountered an unstable hardware fault and shut down
                  to protect components.
                </div>
                <div className="font-mono-tabular text-xs text-sky-200 space-y-1">
                  <div>STOP CODE: {crashReason}</div>
                  <div>
                    Active OC: +{(bios.cpuMultiplierOffset * 100).toFixed(0)}{' '}
                    MHz · VCore {bios.cpuVoltageOffsetMv >= 0 ? '+' : ''}
                    {bios.cpuVoltageOffsetMv} mV · Draw {metrics.estimatedDrawW}W /{' '}
                    {metrics.psuCapacityW}W
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setBootStage('bios')}
                  className="px-4 py-2 bg-white text-slate-950 font-semibold text-xs rounded cursor-pointer"
                >
                  Enter BIOS to Fix Settings
                </button>
                <button
                  type="button"
                  onClick={() => startBootSequence(build, bios, software)}
                  className="px-4 py-2 bg-white/15 hover:bg-white/25 text-white text-xs rounded cursor-pointer"
                >
                  Reboot
                </button>
              </div>
            </div>
          )}

          {bootStage === 'installer' && (
            <OsInstallerScreen
              hasSsd={Boolean(build.ssd)}
              drives={software.drives}
              bios={bios}
              defaultBootOs={software.defaultBootOs}
              onUpdateDrives={(nextDrives, nextDefaultOs) => {
                setSoftware((prev) => ({
                  ...prev,
                  drives: nextDrives,
                  defaultBootOs: nextDefaultOs,
                }));
              }}
              onFinishAndReboot={(target, makeNvmeFirst) => {
                if (makeNvmeFirst) {
                  setBios((prev) => ({
                    ...prev,
                    bootOrder: ['nvme', 'usb', 'network'],
                  }));
                }
                setBootStage(target);
              }}
              onExitToBios={() => setBootStage('bios')}
            />
          )}

          {bootStage === 'pane-os' && (
            <PaneOsDesktop
              build={build}
              metrics={metrics}
              bios={bios}
              software={software}
              rgbPreset={rgbPreset}
              rgbEffect={rgbEffect}
              onUpdateSoftware={(updater) => setSoftware(updater)}
              onUpdateBios={(updater) => setBios(updater)}
              onInstallPartFromShop={(part) => handleInstallPart(part)}
              onInstallPartsFromShop={handleInstallParts}
              onChangeRgbPreset={handleChangeRgbPreset}
              onChangeRgbEffect={(eff) => {
                soundEngine.playClick();
                setRgbEffect(eff);
              }}
              onTriggerCrash={(reason) => {
                setCrashReason(reason);
                setStressLoad(0);
                setBootStage('crash');
              }}
              onReboot={() => {
                setStressLoad(0);
                startBootSequence(build, bios, software);
              }}
              onEnterBios={() => {
                setStressLoad(0);
                setBootStage('bios');
              }}
              onPowerOff={() => {
                setStressLoad(0);
                setPoweredOn(false);
                setBootStage('off');
                setFlatPopout(false);
                setDockOpen(true);
              }}
              renderSharedApp={(appId) =>
                renderSharedApp(appId as SharedAppId, {
                  os: 'pane-os',
                  build,
                  metrics,
                  bios,
                  software,
                  rgbPreset,
                  rgbEffect,
                  stressLoad,
                  onUpdateBios: (updater) => setBios(updater),
                  onUpdateSoftware: (updater) => setSoftware(updater),
                  onChangeRgbPreset: handleChangeRgbPreset,
                  onChangeRgbEffect: (eff) => {
                    soundEngine.playClick();
                    setRgbEffect(eff);
                  },
                  onTriggerCrash: (reason) => {
                    setCrashReason(reason);
                    setStressLoad(0);
                    setBootStage('crash');
                  },
                  onStressLoadChange: setStressLoad,
                })
              }
            />
          )}

          {bootStage === 'tux-lab' && (
            <TuxLabDesktop
              build={build}
              metrics={metrics}
              bios={bios}
              software={software}
              onUpdateSoftware={(updater) => setSoftware(updater)}
              onReboot={() => {
                setStressLoad(0);
                startBootSequence(build, bios, software);
              }}
              onEnterBios={() => {
                setStressLoad(0);
                setBootStage('bios');
              }}
              onPowerOff={() => {
                setStressLoad(0);
                setPoweredOn(false);
                setBootStage('off');
                setFlatPopout(false);
                setDockOpen(true);
              }}
              renderSharedApp={(appId) =>
                renderSharedApp(appId as SharedAppId, {
                  os: 'tux-lab',
                  build,
                  metrics,
                  bios,
                  software,
                  rgbPreset,
                  rgbEffect,
                  stressLoad,
                  onUpdateBios: (updater) => setBios(updater),
                  onUpdateSoftware: (updater) => setSoftware(updater),
                  onChangeRgbPreset: handleChangeRgbPreset,
                  onChangeRgbEffect: (eff) => {
                    soundEngine.playClick();
                    setRgbEffect(eff);
                  },
                  onTriggerCrash: (reason) => {
                    setCrashReason(reason);
                    setStressLoad(0);
                    setBootStage('crash');
                  },
                  onStressLoadChange: setStressLoad,
                })
              }
            />
          )}
        </MonitorViewportShell>
      )}

      {(phase === 'paused' || phase === 'benchmark') && (
        <BenchmarkModal
          type={phase}
          benchmarkProgress={benchmarkProgress}
          rewardGranted={rewardGrantedThisRun}
          metrics={metrics}
          build={build}
          mode={mode}
          activeContract={activeContract}
          jobChecklist={jobChecklist}
          hasNextContract={hasNextContract}
          onNextContract={handleNextContract}
          onSwitchMode={handleSwitchMode}
          onResume={handleResume}
          onReturnTitle={handleReturnTitle}
          onResetBuild={handleResetBuild}
        />
      )}
      </main>

      {isPortraitViewport && (
        <div className="w-full px-4 py-2.5 bg-[#090d14] border-t border-white/10 flex items-center justify-between gap-3 text-xs text-slate-300 shrink-0">
          <span className="text-slate-400">
            Landscape 16:9 mode active · Rotate device for full-bleed view
          </span>
          <button
            type="button"
            onClick={handleEnterLandscapeFullscreen}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold rounded-lg cursor-pointer whitespace-nowrap shrink-0"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>Fullscreen Landscape</span>
          </button>
        </div>
      )}
    </div>
  );
}
