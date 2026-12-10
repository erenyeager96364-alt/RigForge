import { Maximize2, Trophy } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { soundEngine } from './audio/synth';
import { ACHIEVEMENTS, AchievementDefinition } from './data/achievements';
import { BenchmarkModal } from './components/BenchmarkModal';
import { BiosScreen } from './components/os/BiosScreen';
import {
  ForgePlayGameViewport,
  loadForgePlayHighScores,
  saveForgePlayHighScore,
} from './components/os/ForgePlayApp';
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
import { SmartphoneModal, SmartphoneState } from './components/os/SmartphoneModal';
import {
  CABLE_SPECS,
  CLIENT_CONTRACTS,
  CORE_SLOT_ORDER,
  createDefaultCables,
  DEFAULT_BIOS_SETTINGS,
  HARDWARE_CATALOG,
  ISP_PLANS,
  PERIPHERAL_SLOT_ORDER,
  SLOT_ORDER,
} from './data/catalog';
import { PCBuilderEngine } from './three/pcBuilderScene';
import {
  getBoxDimensionsForPart,
  getLoosePartBaseOffsetY,
  WORKSHOP_FLOOR_Y,
} from './three/workshopProps';
import {
  AnyHardwarePart,
  BiosSettings,
  BootStage,
  CableConnections,
  CableId,
  CameraPresetId,
  CaseFinishId,
  ForgePlayGameId,
  FreeRoamActionState,
  GameMode,
  GamePhase,
  GraphicsQualityPreset,
  InstalledBuild,
  IspPlanId,
  MONITOR_UI_SCALE_KEY,
  MONITOR_UI_SCALE_ORDER,
  MonitorPart,
  MonitorUiScale,
  NavigationMode,
  OsId,
  PrebuiltRigPreset,
  RgbEffectId,
  RgbPresetId,
  SlotId,
  SsdPart,
  SystemSoftwareState,
  WorkshopItemRecord,
} from './types/hardware';
import {
  canInstallPart,
  computeFanDutyAtTemp,
  createInitialDrives,
  createInitialSoftwareState,
  createJobSetup,
  evaluateBuild,
  evaluateInternetStatus,
  evaluateJobChecklist,
  evaluatePost,
  getInstalledOses,
} from './utils/simulation';

const STORAGE_KEY = 'rigforge_career_v1';
const WORKSHOP_STORAGE_KEY = 'rigforge_workshop_v1';
const PHONE_STORAGE_KEY = 'rigforge_phone_state_v1';
const ACHIEVEMENTS_STORAGE_KEY = 'rigforge_achievements_v1';
const INTERNET_STORAGE_KEY = 'rigforge_internet_v1';

function loadUnlockedAchievements(): string[] {
  try {
    const raw = localStorage.getItem(ACHIEVEMENTS_STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as string[];
  } catch {
    return [];
  }
}

function loadInternetState(): { ispPlan: IspPlanId; wifiEnabled: boolean } {
  try {
    const raw = localStorage.getItem(INTERNET_STORAGE_KEY);
    if (!raw) return { ispPlan: 'fast', wifiEnabled: true };
    const parsed = JSON.parse(raw) as {
      ispPlan?: IspPlanId;
      wifiEnabled?: boolean;
    };
    return {
      ispPlan: parsed.ispPlan && parsed.ispPlan in ISP_PLANS ? parsed.ispPlan : 'fast',
      wifiEnabled: typeof parsed.wifiEnabled === 'boolean' ? parsed.wifiEnabled : true,
    };
  } catch {
    return { ispPlan: 'fast', wifiEnabled: true };
  }
}

function loadPhoneState(): SmartphoneState {
  try {
    const raw = localStorage.getItem(PHONE_STORAGE_KEY);
    if (!raw) {
      return {
        wallpaper: 's26-violet',
        finish: 'violet',
        ringtone: 'classic',
        joystickSize: 100,
        soundEnabled: true,
        cash: 1250,
        btcBalance: 0.045,
        btcPrice: 68420,
        btcHistory: [65000, 66200, 67400, 68420],
        billsDue: 180,
        miningActive: true,
        photos: [],
        messages: [],
        deliveries: [],
        paymentHistory: [],
      };
    }
    const parsed = JSON.parse(raw) as SmartphoneState;
    return {
      ...parsed,
      finish: parsed.finish ?? 'violet',
    };
  } catch {
    return {
      wallpaper: 's26-violet',
      finish: 'violet',
      ringtone: 'classic',
      joystickSize: 100,
      soundEnabled: true,
      cash: 1250,
      btcBalance: 0.045,
      btcPrice: 68420,
      btcHistory: [65000, 66200, 67400, 68420],
      billsDue: 180,
      miningActive: true,
      photos: [],
      messages: [],
      deliveries: [],
      paymentHistory: [],
    };
  }
}

function loadMonitorUiScale(): MonitorUiScale {
  try {
    const raw = localStorage.getItem(MONITOR_UI_SCALE_KEY);
    if (raw && MONITOR_UI_SCALE_ORDER.includes(raw as MonitorUiScale)) {
      return raw as MonitorUiScale;
    }
  } catch {
    // Ignore storage errors
  }
  return 'large';
}

const DEFAULT_FREE_ROAM_ACTION: FreeRoamActionState = {
  holdingKind: null,
  holdingPartId: null,
  holdingLabel: null,
  targetPrompt: null,
  canPickUp: false,
  pickUpLabel: 'Pick Up',
  canDrop: false,
  dropLabel: 'Drop',
  canOpen: false,
  openLabel: 'Open',
  canRotate: false,
  canJump: true,
  canCrouch: true,
  isCrouching: false,
  canToggleDoor: false,
  doorLabel: 'Open Door',
  isOutdoors: false,
};

function loadWorkshopStorage(): {
  items: WorkshopItemRecord[];
  held: WorkshopItemRecord | null;
} {
  try {
    const raw = localStorage.getItem(WORKSHOP_STORAGE_KEY);
    if (!raw) return { items: [], held: null };
    const parsed = JSON.parse(raw) as {
      items?: unknown;
      held?: unknown;
    };
    const items = Array.isArray(parsed.items)
      ? (parsed.items as WorkshopItemRecord[])
      : [];
    const held =
      parsed.held && typeof parsed.held === 'object'
        ? (parsed.held as WorkshopItemRecord)
        : null;
    return { items, held };
  } catch {
    return { items: [], held: null };
  }
}

function getShelfSpotForIndex(index: number): [number, number, number] {
  // Alternating side bench (-8.6.. -6.4, z=1.9..2.9) and spare shelf (-12.5, y/z)
  const spots: [number, number, number][] = [
    [-7.35, 0, 2.25],
    [-8.35, 0, 2.25],
    [-7.35, 0, 1.35],
    [-12.5, -0.35, -3.55],
    [-11.5, -0.35, -3.55],
    [-13.5, -0.35, -3.55],
    [-12.5, 1.25, -3.55],
    [-11.5, 1.25, -3.55],
  ];
  return spots[index % spots.length];
}

function unplugCablesForSlots(
  prev: CableConnections,
  slots: SlotId[],
): CableConnections {
  let changed = false;
  const next = { ...prev };
  for (const spec of CABLE_SPECS) {
    if (next[spec.id] && spec.requiredSlots.some((s) => slots.includes(s))) {
      next[spec.id] = false;
      changed = true;
    }
  }
  return changed ? next : prev;
}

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
    router: byId('router-pro'),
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
  const [gamingLoad, setGamingLoad] = useState(0);
  const [fullscreenGame, setFullscreenGame] = useState<{
    gameId: ForgePlayGameId;
    quality: GraphicsQualityPreset;
  } | null>(null);
  const [gameHighScores, setGameHighScores] = useState(() =>
    loadForgePlayHighScores(),
  );

  const [uiScale, setUiScale] = useState<MonitorUiScale>(() =>
    loadMonitorUiScale(),
  );

  useEffect(() => {
    try {
      localStorage.setItem(MONITOR_UI_SCALE_KEY, uiScale);
    } catch {
      // Ignore storage errors
    }
    engineRef.current?.setMonitorUiScale(uiScale);
  }, [uiScale]);

  const [smartphoneOpen, setSmartphoneOpen] = useState(false);
  const [phoneState, setPhoneState] = useState<SmartphoneState>(() => loadPhoneState());
  const [currentDay, setCurrentDay] = useState(1);
  const [currentTimeStr, setCurrentTimeStr] = useState('09:42 AM');

  const [unlockedAchievements, setUnlockedAchievements] = useState<string[]>(() =>
    loadUnlockedAchievements(),
  );
  const [achievementToast, setAchievementToast] =
    useState<AchievementDefinition | null>(null);
  const achievementToastTimerRef = useRef<number | null>(null);

  const initialInternet = useMemo(() => loadInternetState(), []);
  const [ispPlan, setIspPlan] = useState<IspPlanId>(initialInternet.ispPlan);
  const [wifiEnabled, setWifiEnabled] = useState<boolean>(
    initialInternet.wifiEnabled,
  );

  useEffect(() => {
    try {
      localStorage.setItem(PHONE_STORAGE_KEY, JSON.stringify(phoneState));
    } catch {}
  }, [phoneState]);

  useEffect(() => {
    try {
      localStorage.setItem(
        ACHIEVEMENTS_STORAGE_KEY,
        JSON.stringify(unlockedAchievements),
      );
    } catch {}
  }, [unlockedAchievements]);

  useEffect(() => {
    try {
      localStorage.setItem(
        INTERNET_STORAGE_KEY,
        JSON.stringify({ ispPlan, wifiEnabled }),
      );
    } catch {}
  }, [ispPlan, wifiEnabled]);

  useEffect(() => {
    return () => {
      if (achievementToastTimerRef.current) {
        window.clearTimeout(achievementToastTimerRef.current);
      }
    };
  }, []);

  const [crashCountdown, setCrashCountdown] = useState(10);

  const crashDetails = useMemo(() => {
    if (crashReason.includes('THERMAL') || crashReason.includes('PROCHOT')) {
      return {
        title: 'THERMAL THROTTLE / OVERHEATING FAULT',
        fix: 'Upgrade your CPU cooler or increase fan curve points in BIOS settings.',
      };
    }
    if (crashReason.includes('PSU') || crashReason.includes('CURRENT')) {
      return {
        title: 'POWER SUPPLY OVERLOAD (OCP TRIP)',
        fix: 'Install a higher wattage power supply unit from the parts shop.',
      };
    }
    if (crashReason.includes('CLOCK') || crashReason.includes('OVERCLOCK')) {
      return {
        title: 'UNSTABLE CPU OVERCLOCK',
        fix: 'Lower CPU multiplier offset or increase VCore voltage offset in BIOS.',
      };
    }
    return {
      title: 'INACCESSIBLE BOOT DEVICE / M.2 FAULT',
      fix: 'Check NVMe M.2 SSD installation and Drive data cable connection.',
    };
  }, [crashReason]);

  // Delivery boxes, loose parts & Free Roam inventory
  const initialWorkshop = useMemo(() => loadWorkshopStorage(), []);
  const [workshopItems, setWorkshopItems] = useState<WorkshopItemRecord[]>(
    initialWorkshop.items,
  );
  const [heldItem, setHeldItem] = useState<WorkshopItemRecord | null>(
    initialWorkshop.held,
  );
  const [freeRoamAction, setFreeRoamAction] = useState<FreeRoamActionState>(
    DEFAULT_FREE_ROAM_ACTION,
  );

  // Physical PC cables (Feature 1)
  const [cables, setCables] = useState<CableConnections>(() =>
    createDefaultCables(true),
  );
  const [selectedPlugCableId, setSelectedPlugCableId] =
    useState<CableId | null>(null);
  const [cableModeActive, setCableModeActive] = useState(false);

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
    () => evaluateBuild(build, bios, software, cables),
    [build, bios, software, cables],
  );

  const postDiagnostic = useMemo(
    () => evaluatePost(build, bios, software, cables),
    [build, bios, software, cables],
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

  const internetStatus = useMemo(
    () => evaluateInternetStatus(build, cables, ispPlan, wifiEnabled, software),
    [build, cables, ispPlan, wifiEnabled, software],
  );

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
            internetStatus,
          )
        : null,
    [mode, activeContract, build, bios, software, metrics, bootStage, internetStatus],
  );

  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const modeRef = useRef(mode);
  modeRef.current = mode;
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
  const workshopItemsRef = useRef(workshopItems);
  workshopItemsRef.current = workshopItems;
  const heldItemRef = useRef(heldItem);
  heldItemRef.current = heldItem;
  const cablesRef = useRef(cables);
  cablesRef.current = cables;
  const biosRef = useRef(bios);
  biosRef.current = bios;
  const softwareRef = useRef(software);
  softwareRef.current = software;
  const uiScaleRef = useRef(uiScale);
  uiScaleRef.current = uiScale;
  const phoneStateRef = useRef(phoneState);
  phoneStateRef.current = phoneState;
  const unlockedRef = useRef(unlockedAchievements);
  unlockedRef.current = unlockedAchievements;
  const wasCrashedRef = useRef(false);

  const unlockAchievement = useCallback((id: string) => {
    if (phaseRef.current !== 'playing') return;
    if (unlockedRef.current.includes(id)) return;
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    if (!def) return;

    unlockedRef.current = [...unlockedRef.current, id];
    setUnlockedAchievements(unlockedRef.current);
    soundEngine.playAchievementUnlock();
    setAchievementToast(def);

    if (achievementToastTimerRef.current) {
      window.clearTimeout(achievementToastTimerRef.current);
    }
    achievementToastTimerRef.current = window.setTimeout(() => {
      setAchievementToast(null);
    }, 4500);

    if (modeRef.current === 'career' && def.rewardCash > 0) {
      setCareerState((prev) => {
        const next = { ...prev, earnings: prev.earnings + def.rewardCash };
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage errors
        }
        return next;
      });
      setPhoneState((prev) => ({
        ...prev,
        cash: prev.cash + def.rewardCash,
        paymentHistory: [
          {
            id: `ach-${id}-${Date.now()}`,
            label: `Achievement Reward: ${def.title}`,
            amount: def.rewardCash,
            type: 'income',
            date: 'Unlocked',
          },
          ...prev.paymentHistory,
        ],
      }));
    }
  }, []);

  const achievementProgress = useMemo(() => {
    const coreConnectedCount = (
      [
        'psu-mains',
        'atx-24pin',
        'eps-cpu',
        'pcie-gpu',
        'drive-data',
        'displayport',
      ] as CableId[]
    ).filter((id) => cables[id]).length;
    const osCount = getInstalledOses(software.drives).length;
    const driversDone = Object.values(software.drivers).filter(Boolean).length;
    const drawRatioPct =
      metrics.psuCapacityW > 0
        ? Math.min(86, Math.round((metrics.estimatedDrawW / metrics.psuCapacityW) * 100))
        : 0;
    const isConnected = internetStatus.connected;

    return {
      cable_master: { current: coreConnectedCount, target: 6 },
      dual_boot: { current: osCount, target: 2 },
      driver_pro: { current: driversDone, target: 4 },
      multi_screen: {
        current: Math.min(4, metrics.peripheralCount),
        target: 4,
      },
      contract_master: {
        current: Math.min(3, careerState.completed.length),
        target: 3,
      },
      speed_builder: {
        current: Math.min(1, careerState.completed.length),
        target: 1,
      },
      heavy_draw: { current: drawRatioPct, target: 85 },
      router_connected: {
        current: isConnected ? 1 : build.router ? 0 : 0,
        target: 1,
      },
      fiber_optic: {
        current: ispPlan === 'fiber' && isConnected ? 1 : 0,
        target: 1,
      },
    } as Record<string, { current: number; target: number }>;
  }, [
    cables,
    software.drives,
    software.drivers,
    metrics.peripheralCount,
    metrics.psuCapacityW,
    metrics.estimatedDrawW,
    careerState.completed.length,
    internetStatus.connected,
    build.router,
    ispPlan,
  ]);

  // Persist workshop boxes and loose parts
  useEffect(() => {
    try {
      localStorage.setItem(
        WORKSHOP_STORAGE_KEY,
        JSON.stringify({ items: workshopItems, held: heldItem }),
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [workshopItems, heldItem]);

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

  const handleConnectCable = useCallback((cableId: CableId) => {
    soundEngine.playCablePlug();
    setSelectedPlugCableId(null);
    setCables((prev) => ({ ...prev, [cableId]: true }));
    const spec = CABLE_SPECS.find((s) => s.id === cableId);
    if (spec) {
      setHudNotice(`Plugged ${spec.label} (${spec.plugLabel} → ${spec.portLabel}).`);
    }
  }, []);

  const handleDisconnectCable = useCallback((cableId: CableId) => {
    soundEngine.playCableUnplug();
    setCables((prev) => ({ ...prev, [cableId]: false }));
    if (
      bootStageRef.current !== 'off' &&
      (cableId === 'psu-mains' ||
        cableId === 'atx-24pin' ||
        cableId === 'eps-cpu' ||
        cableId === 'pcie-gpu')
    ) {
      setPoweredOn(false);
      setBootStage('off');
      setFullscreenGame(null);
      setFlatPopout(false);
      setDockOpen(true);
      setHudNotice('Critical power cable unplugged — system shut down!');
    }
  }, []);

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
            onOpenPhone: () => {
              if (phaseRef.current === 'playing') {
                soundEngine.playClick();
                setSmartphoneOpen(true);
              }
            },
            onFreeRoamActionChange: (state) => {
              setFreeRoamAction(state);
            },
            onFreeRoamPickUpItem: (itemId) => {
              if (heldItemRef.current) return;
              const target = workshopItemsRef.current.find(
                (i) => i.id === itemId,
              );
              if (!target) return;
              soundEngine.playClick();
              setHeldItem(target);
              setWorkshopItems((prev) => prev.filter((i) => i.id !== itemId));
            },
            onFreeRoamPickUpInstalled: (slot) => {
              if (heldItemRef.current) return;
              const part = buildRef.current[slot];
              if (!part) return;
              soundEngine.playRemove();
              setPoweredOn(false);
              setBootStage('off');
              setFullscreenGame(null);
              setFlatPopout(false);

              const curBuild = buildRef.current;
              const removedExtras: AnyHardwarePart[] = [];
              const clearedSlots: SlotId[] = [slot];
              if (slot === 'motherboard') {
                (['cpu', 'ram', 'ssd', 'cooler', 'gpu'] as SlotId[]).forEach(
                  (dep) => {
                    const dp = curBuild[dep];
                    if (dp) {
                      removedExtras.push(dp);
                      clearedSlots.push(dep);
                    }
                  },
                );
              } else if (slot === 'cpu' && curBuild.cooler) {
                removedExtras.push(curBuild.cooler);
                clearedSlots.push('cooler');
              }

              setBuild((prev) => {
                const next = { ...prev };
                clearedSlots.forEach((s) => delete next[s]);
                return next;
              });
              setCables((prev) => unplugCablesForSlots(prev, clearedSlots));

              setHeldItem({
                id: `held-${Date.now().toString(36)}`,
                kind: 'loose-part',
                partId: part.id,
                position: [0, 0, 0],
                rotationY: 0,
              });

              if (removedExtras.length > 0) {
                const baseIdx = workshopItemsRef.current.length;
                const extraRecords: WorkshopItemRecord[] = removedExtras.map(
                  (ep, idx) => {
                    const spot = getShelfSpotForIndex(baseIdx + idx);
                    return {
                      id: `loose-${Date.now().toString(36)}-${idx}`,
                      kind: 'loose-part',
                      partId: ep.id,
                      position: [
                        spot[0],
                        spot[1] + getLoosePartBaseOffsetY(ep),
                        spot[2],
                      ],
                      rotationY: 0,
                    };
                  },
                );
                setWorkshopItems((prev) => [...prev, ...extraRecords]);
              }
              setHudNotice(`Removed ${part.brand} ${part.name}.`);
            },
            onFreeRoamDropAt: (pos, rotY) => {
              const held = heldItemRef.current;
              if (!held) return;
              soundEngine.playDrop();
              const dropped: WorkshopItemRecord = {
                ...held,
                position: pos,
                rotationY: rotY,
              };
              setHeldItem(null);
              setWorkshopItems((prev) => [...prev, dropped]);
            },
            onFreeRoamInstallHeld: (slot) => {
              const held = heldItemRef.current;
              if (!held || held.kind !== 'loose-part') return;
              const part = HARDWARE_CATALOG.find((p) => p.id === held.partId);
              if (!part || part.slot !== slot) return;
              const check = canInstallPart(buildRef.current, part);
              if (!check.ok) {
                soundEngine.playError();
                setHudNotice(check.reason ?? 'Incompatible part for this slot.');
                return;
              }
              const displaced = buildRef.current[slot];
              setBuild((prev) => ({ ...prev, [slot]: part }));
              setPoweredOn(false);
              setBootStage('off');
              setFullscreenGame(null);
              setFlatPopout(false);
              soundEngine.playInstall(
                slot === 'gpu' || slot === 'psu' || slot === 'monitor',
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

              if (displaced) {
                setCables((prev) => unplugCablesForSlots(prev, [slot]));
                setHeldItem({
                  id: `swap-${Date.now().toString(36)}`,
                  kind: 'loose-part',
                  partId: displaced.id,
                  position: [0, 0, 0],
                  rotationY: 0,
                });
                setHudNotice(
                  `Installed ${part.name} (holding removed ${displaced.name}).`,
                );
              } else {
                setHeldItem(null);
                setHudNotice(
                  `Installed ${part.brand} ${part.name}! Wire matching cables in Cables tab.`,
                );
              }
            },
            onFreeRoamOpenBox: (itemId, dropEmptyPos, dropEmptyRotY) => {
              if (itemId === null) {
                const held = heldItemRef.current;
                if (!held || held.kind !== 'box-sealed') return;
                const part = HARDWARE_CATALOG.find((p) => p.id === held.partId);
                if (!part) return;
                soundEngine.playUnbox();
                unlockAchievement('unboxer');
                const dims = getBoxDimensionsForPart(part);
                const emptyBox: WorkshopItemRecord = {
                  id: `empty-${Date.now().toString(36)}`,
                  kind: 'box-empty',
                  partId: part.id,
                  position: [
                    dropEmptyPos[0],
                    Math.max(
                      WORKSHOP_FLOOR_Y + dims[1] / 2,
                      dropEmptyPos[1],
                    ),
                    dropEmptyPos[2],
                  ],
                  rotationY: dropEmptyRotY,
                };
                setHeldItem({
                  ...held,
                  kind: 'loose-part',
                });
                setWorkshopItems((prev) => [...prev, emptyBox]);
                setHudNotice(`Unboxed ${part.brand} ${part.name}!`);
                return;
              }

              const target = workshopItemsRef.current.find(
                (i) => i.id === itemId && i.kind === 'box-sealed',
              );
              if (!target) return;
              const part = HARDWARE_CATALOG.find((p) => p.id === target.partId);
              if (!part) return;
              soundEngine.playUnbox();
              unlockAchievement('unboxer');

              const dims = getBoxDimensionsForPart(part);
              const emptyBox: WorkshopItemRecord = {
                id: `empty-${Date.now().toString(36)}`,
                kind: 'box-empty',
                partId: part.id,
                position: [
                  dropEmptyPos[0] + 0.52,
                  Math.max(WORKSHOP_FLOOR_Y + dims[1] / 2, dropEmptyPos[1]),
                  dropEmptyPos[2],
                ],
                rotationY: dropEmptyRotY,
              };

              if (!heldItemRef.current) {
                setHeldItem({
                  id: target.id,
                  kind: 'loose-part',
                  partId: part.id,
                  position: [0, 0, 0],
                  rotationY: 0,
                });
                setWorkshopItems((prev) => [
                  ...prev.filter((i) => i.id !== target.id),
                  emptyBox,
                ]);
              } else {
                const looseFloorY =
                  dropEmptyPos[1] - dims[1] / 2 + getLoosePartBaseOffsetY(part);
                const unboxedPart: WorkshopItemRecord = {
                  ...target,
                  kind: 'loose-part',
                  position: [dropEmptyPos[0], looseFloorY, dropEmptyPos[2]],
                };
                setWorkshopItems((prev) => [
                  ...prev.filter((i) => i.id !== target.id),
                  unboxedPart,
                  emptyBox,
                ]);
              }
              setHudNotice(`Unboxed ${part.brand} ${part.name}!`);
            },
            onFreeRoamTrashHeld: () => {
              if (!heldItemRef.current) return;
              soundEngine.playTrash();
              setHeldItem(null);
              setHudNotice('Tossed empty box into trash bin.');
            },
            onFreeRoamSellHeld: () => {
              const held = heldItemRef.current;
              if (!held || held.kind !== 'loose-part') return;
              const part = HARDWARE_CATALOG.find((p) => p.id === held.partId);
              if (!part) return;
              const value = Math.round(part.price * 0.75);
              soundEngine.playSell();
              setHeldItem(null);
              setCareerState((prev) => {
                const next = { ...prev, earnings: prev.earnings + value };
                try {
                  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
                } catch {
                  // Ignore
                }
                return next;
              });
              setHudNotice(`Sold ${part.name} for +$${value}!`);
            },
            onSelectCablePlug: (cableId) => {
              soundEngine.playClick();
              setSelectedPlugCableId(cableId);
            },
            onConnectCable: handleConnectCable,
            onDisconnectCable: handleDisconnectCable,
          },
          buildRef.current,
        );
        engine.setTitleShowcase(phaseRef.current === 'title');
        engine.syncWorkshopItems(workshopItemsRef.current, heldItemRef.current);
        engine.setCables(cablesRef.current);
        engine.setMonitorUiScale(uiScaleRef.current);
        engine.setDeskPhoneAppearance(
          phoneStateRef.current.finish ?? 'violet',
          phoneStateRef.current.wallpaper,
        );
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
  }, [handleSelectSlot, handleConnectCable, handleDisconnectCable, unlockAchievement]);

  useEffect(() => {
    engineRef.current?.syncBuild(build);
  }, [build]);

  useEffect(() => {
    engineRef.current?.syncWorkshopItems(workshopItems, heldItem);
  }, [workshopItems, heldItem]);

  useEffect(() => {
    engineRef.current?.setCables(cables);
  }, [cables]);

  useEffect(() => {
    engineRef.current?.setCableWiringMode(cableModeActive, selectedPlugCableId);
  }, [cableModeActive, selectedPlugCableId]);

  useEffect(() => {
    engineRef.current?.setWorkshopRenderPaused(
      Boolean(fullscreenGame) || smartphoneOpen,
    );
  }, [fullscreenGame, smartphoneOpen]);

  useEffect(() => {
    engineRef.current?.setDeskPhoneAppearance(
      phoneState.finish ?? 'violet',
      phoneState.wallpaper,
    );
  }, [phoneState.finish, phoneState.wallpaper]);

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

  const effectiveLoad = Math.max(stressLoad, gamingLoad);

  useEffect(() => {
    if (phase === 'benchmark') return;
    const liveCpuTemp = Math.round(
      metrics.cpuTempIdleC +
        (metrics.cpuTempLoadC - metrics.cpuTempIdleC) * effectiveLoad,
    );
    const liveDuty = computeFanDutyAtTemp(liveCpuTemp, bios.fanCurvePoints);
    engineRef.current?.setFanDuty(liveDuty);
    engineRef.current?.setPowerState(
      poweredOn,
      effectiveLoad,
      liveCpuTemp,
      metrics.estimatedFps || 144,
      poweredOn ? (bootStage === 'off' ? 'post' : bootStage) : 'off',
    );
  }, [
    poweredOn,
    phase,
    effectiveLoad,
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
        !flatPopout &&
        !fullscreenGame,
    );
  }, [phase, bootStage, build.monitor, flatPopout, fullscreenGame]);

  // Real-action Achievement triggers
  useEffect(() => {
    if (phase !== 'playing') return;

    if (bootStage === 'crash') {
      wasCrashedRef.current = true;
    } else if (
      wasCrashedRef.current &&
      (bootStage === 'post' ||
        bootStage === 'bios' ||
        bootStage === 'pane-os' ||
        bootStage === 'tux-lab')
    ) {
      wasCrashedRef.current = false;
      unlockAchievement('bsod_survivor');
    }

    if (bootStage === 'pane-os' || bootStage === 'tux-lab') {
      unlockAchievement('first_boot');
      if (getInstalledOses(software.drives).length >= 2) {
        unlockAchievement('dual_boot');
      }
    }

    const coreWired = (
      [
        'psu-mains',
        'atx-24pin',
        'eps-cpu',
        'pcie-gpu',
        'drive-data',
        'displayport',
      ] as CableId[]
    ).every((id) => cables[id]);
    if (coreWired) {
      unlockAchievement('cable_master');
    }

    if (internetStatus.connected) {
      unlockAchievement('router_connected');
      if (ispPlan === 'fiber') {
        unlockAchievement('fiber_optic');
      }
    }

    if (build.cooler?.id.includes('aio')) {
      unlockAchievement('water_cooled');
    }
    if (build.ssd) {
      unlockAchievement('nvme_tycoon');
    }
    if (metrics.peripheralCount >= 4) {
      unlockAchievement('multi_screen');
    }
    if (
      metrics.psuCapacityW > 0 &&
      metrics.estimatedDrawW > metrics.psuCapacityW * 0.85
    ) {
      unlockAchievement('heavy_draw');
    }
    if (effectiveLoad > 0.2 && metrics.cpuTempLoadC >= 90) {
      unlockAchievement('thermal_throttle');
    }
    if (careerState.completed.length >= 1) {
      unlockAchievement('speed_builder');
    }
    if (careerState.completed.length >= 3) {
      unlockAchievement('contract_master');
    }
  }, [
    phase,
    bootStage,
    software.drives,
    cables,
    internetStatus.connected,
    ispPlan,
    build.cooler,
    build.ssd,
    metrics.peripheralCount,
    metrics.psuCapacityW,
    metrics.estimatedDrawW,
    metrics.cpuTempLoadC,
    effectiveLoad,
    careerState.completed.length,
    unlockAchievement,
  ]);

  const startBootSequence = useCallback(
    (
      targetBuild: InstalledBuild,
      targetBios: BiosSettings,
      targetSoftware: SystemSoftwareState,
      targetCables: CableConnections = cablesRef.current,
    ) => {
      const diag = evaluatePost(
        targetBuild,
        targetBios,
        targetSoftware,
        targetCables,
      );
      soundEngine.playPostBeepCode(diag.beepCode);

      if (!targetBuild.monitor) {
        setPoweredOn(diag.canPowerOn);
        setBootStage('off');
        setFullscreenGame(null);
        setNavigationMode('build');
        setDockOpen(true);
        setActiveSlot('monitor');
        setActiveCamera('peripherals');
        engineRef.current?.setNavigationMode('build', 'peripherals');
        setHudNotice(
          diag.canPowerOn
            ? 'Tower powered on — install a Monitor in Peripherals to view the OS.'
            : diag.headline,
        );
        return;
      }

      if (!diag.canPowerOn) {
        setPoweredOn(false);
        setBootStage('off');
        setFullscreenGame(null);
        setDockOpen(true);
        setHudNotice(diag.headline);
        return;
      }

      setHudNotice(null);
      setFullscreenGame(null);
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

  // Crash screen countdown & clean auto-reboot (without side effects inside state updater)
  useEffect(() => {
    if (bootStage !== 'crash') {
      setCrashCountdown(10);
      return;
    }
    soundEngine.playCrashBuzz();
    setCrashCountdown(10);
    const timer = window.setInterval(() => {
      setCrashCountdown((c) => Math.max(0, c - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [bootStage]);

  useEffect(() => {
    if (bootStage === 'crash' && crashCountdown === 0) {
      startBootSequence(
        buildRef.current,
        biosRef.current,
        softwareRef.current,
        cablesRef.current,
      );
    }
  }, [bootStage, crashCountdown, startBootSequence]);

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

      const oses = postDiagnostic.driveConnected
        ? getInstalledOses(software.drives)
        : [];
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
    postDiagnostic.driveConnected,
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
      setFullscreenGame(null);
      setNavigationMode('build');
      setExplodedFactor(0);
      setStressLoad(0);
      setGamingLoad(0);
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
        if (activeContract.scenario === 'repair-network') {
          setIspPlan('none');
          setWifiEnabled(false);
          setCables({
            ...createDefaultCables(true),
            'lan-ethernet': false,
          });
        } else {
          setIspPlan((prev) => (prev === 'none' ? 'fast' : prev));
          setWifiEnabled(true);
          setCables(createDefaultCables(true));
        }
        setSelectedPlugCableId(null);
        setGlassOpen(false);
        setActiveSlot('motherboard');
        setActiveCamera('setup');
        setPhase('playing');
        engineRef.current?.setNavigationMode('build', 'setup');
        return;
      }

      setBuild({});
      setCables(createDefaultCables(false));
      setSelectedPlugCableId(null);
      setIspPlan((prev) => (prev === 'none' ? 'fast' : prev));
      setWifiEnabled(true);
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
    setFullscreenGame(null);
    setFlatPopout(false);
    setDockOpen(true);

    const cur = buildRef.current;
    const removedParts: AnyHardwarePart[] = [];
    const clearedSlots: SlotId[] = [slot];
    if (cur[slot]) removedParts.push(cur[slot]!);

    if (slot === 'motherboard') {
      (['cpu', 'ram', 'ssd', 'cooler', 'gpu'] as SlotId[]).forEach((dep) => {
        if (cur[dep]) {
          removedParts.push(cur[dep]!);
          clearedSlots.push(dep);
        }
      });
    } else if (slot === 'cpu' && cur.cooler) {
      removedParts.push(cur.cooler);
      clearedSlots.push('cooler');
    }

    setBuild((prev) => {
      const next = { ...prev };
      clearedSlots.forEach((s) => delete next[s]);
      return next;
    });
    setCables((prev) => unplugCablesForSlots(prev, clearedSlots));

    if (removedParts.length > 0) {
      const baseIdx = workshopItemsRef.current.length;
      const spawned: WorkshopItemRecord[] = removedParts.map((rp, idx) => {
        const spot = getShelfSpotForIndex(baseIdx + idx);
        return {
          id: `rem-${Date.now().toString(36)}-${idx}`,
          kind: 'loose-part',
          partId: rp.id,
          position: [
            spot[0],
            spot[1] + getLoosePartBaseOffsetY(rp),
            spot[2],
          ],
          rotationY: 0,
        };
      });
      setWorkshopItems((prev) => [...prev, ...spawned]);
    }
  }, []);

  const handleOrderDelivery = useCallback((parts: AnyHardwarePart[]) => {
    if (parts.length === 0) return;
    soundEngine.playDoorbell();
    const startIdx = workshopItemsRef.current.filter(
      (i) => i.position[2] > 9.5,
    ).length;
    const delivered: WorkshopItemRecord[] = parts.map((part, idx) => {
      const slotIdx = startIdx + idx;
      const col = slotIdx % 4;
      const row = Math.floor(slotIdx / 4) % 3;
      const stack = Math.floor(slotIdx / 12);
      const dims = getBoxDimensionsForPart(part);
      const x = -3.4 + col * 1.45;
      const z = 12.6 + row * 1.15;
      const y = WORKSHOP_FLOOR_Y + dims[1] / 2 + stack * (dims[1] + 0.04);
      return {
        id: `box-${Date.now().toString(36)}-${idx}`,
        kind: 'box-sealed',
        partId: part.id,
        position: [x, y, z],
        rotationY: (idx % 3) * 0.06,
      };
    });
    setWorkshopItems((prev) => [...prev, ...delivered]);
    setHudNotice(
      `Delivery (${parts.length} box${parts.length > 1 ? 'es' : ''}) dropped at workshop door! Switch to Roam to pick up & unbox.`,
    );
  }, []);

  const handleSellLoosePart = useCallback((itemId: string) => {
    const item = workshopItemsRef.current.find((i) => i.id === itemId);
    if (!item) return;
    const part = HARDWARE_CATALOG.find((p) => p.id === item.partId);
    if (!part) return;
    const val = Math.round(part.price * 0.75);
    soundEngine.playSell();
    setWorkshopItems((prev) => prev.filter((i) => i.id !== itemId));
    setCareerState((prev) => {
      const next = { ...prev, earnings: prev.earnings + val };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore
      }
      return next;
    });
    setHudNotice(`Sold ${part.name} for +$${val}.`);
  }, []);

  const handleTogglePower = useCallback(() => {
    if (poweredOn || bootStage !== 'off') {
      soundEngine.playClick();
      setPoweredOn(false);
      setBootStage('off');
      setFullscreenGame(null);
      setFlatPopout(false);
      setDockOpen(true);
      return;
    }
    startBootSequence(build, bios, software, cables);
  }, [poweredOn, bootStage, build, bios, software, cables, startBootSequence]);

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
    setFullscreenGame(null);
    setFlatPopout(false);
    setDockOpen(true);
    setExplodedFactor(0);
    setGlassOpen(true);
    setBuild({});
    setCables(createDefaultCables(false));
    setSelectedPlugCableId(null);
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
    const allWired = createDefaultCables(true);
    setBuild(showcase);
    setCables(allWired);
    setIspPlan((prev) => (prev === 'none' ? 'fast' : prev));
    setWifiEnabled(true);
    setSelectedPlugCableId(null);
    setSoftware(freshSoft);
    setGlassOpen(false);
    setExplodedFactor(0);
    startBootSequence(showcase, bios, freshSoft, allWired);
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
        router: byId(preset.partIds.router ?? 'router-pro'),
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
      const allWired = createDefaultCables(true);

      setBuild(nextBuild);
      setCables(allWired);
      setIspPlan((prev) => (prev === 'none' ? 'fast' : prev));
      setWifiEnabled(true);
      setSelectedPlugCableId(null);
      setCaseFinish(preset.caseFinish);
      setRgbPreset(preset.rgbPreset);
      setRgbEffect(preset.rgbEffect);
      setBios(defaultBios);
      setSoftware(freshSoft);
      setStressLoad(0);
      setGamingLoad(0);
      setFullscreenGame(null);
      setExplodedFactor(0);
      setHudNotice(null);

      if (autoBoot) {
        startBootSequence(nextBuild, defaultBios, freshSoft, allWired);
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
    setFullscreenGame(null);
    setNavigationMode('build');
    setFlatPopout(false);
    setDockOpen(true);
    setExplodedFactor(0);
    setStressLoad(0);
    setGamingLoad(0);
    setActiveSlot('motherboard');
    setActiveCamera('setup');
    setPhase('playing');
    engineRef.current?.setNavigationMode('build', 'setup');

    if (nextContract.scenario !== 'hardware-build') {
      const setup = createJobSetup(nextContract);
      setBuild(setup.build);
      if (nextContract.scenario === 'repair-network') {
        setIspPlan('none');
        setWifiEnabled(false);
        setCables({
          ...createDefaultCables(true),
          'lan-ethernet': false,
        });
      } else {
        setIspPlan((prev) => (prev === 'none' ? 'fast' : prev));
        setWifiEnabled(true);
        setCables(createDefaultCables(true));
      }
      setSelectedPlugCableId(null);
      setBios(setup.bios);
      setSoftware(setup.software);
      setGlassOpen(false);
    } else {
      setGlassOpen(true);
      setBuild({});
      setCables(createDefaultCables(false));
      setIspPlan((prev) => (prev === 'none' ? 'fast' : prev));
      setWifiEnabled(true);
      setSelectedPlugCableId(null);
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
    setFullscreenGame(null);
    setGamingLoad(0);
    setNavigationMode('build');
    setFlatPopout(false);
    setDockOpen(true);
    setExplodedFactor(0);
    setGlassOpen(false);
    setBuild(createShowcaseBuild());
    setCables(createDefaultCables(true));
    setIspPlan((prev) => (prev === 'none' ? 'fast' : prev));
    setWifiEnabled(true);
    setSelectedPlugCableId(null);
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

  const handleChangeNavigationMode = useCallback(
    (nextMode: NavigationMode) => {
      soundEngine.playClick();
      setNavigationMode(nextMode);
      if (nextMode === 'freeroam') {
        unlockAchievement('roam_explorer');
        setDockOpen(false);
        setFlatPopout(false);
        engineRef.current?.setNavigationMode('freeroam');
      } else {
        engineRef.current?.setNavigationMode('build', activeCameraRef.current);
      }
    },
    [unlockAchievement],
  );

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
        if (smartphoneOpen) {
          e.preventDefault();
          setSmartphoneOpen(false);
          return;
        }
        if (fullscreenGame) {
          e.preventDefault();
          setGamingLoad(0);
          setFullscreenGame(null);
          return;
        }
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
        !flatPopout &&
        !smartphoneOpen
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
    fullscreenGame,
    smartphoneOpen,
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

  const loosePartsList = useMemo(
    () =>
      workshopItems
        .filter((i) => i.kind === 'loose-part')
        .map((i) => ({
          itemId: i.id,
          part: HARDWARE_CATALOG.find((p) => p.id === i.partId)!,
        }))
        .filter((entry) => Boolean(entry.part)),
    [workshopItems],
  );

  const installedMonitor = build.monitor as MonitorPart | undefined;
  const monitorLabel = installedMonitor
    ? `${installedMonitor.sizeInches}" ${installedMonitor.panelType} · ${installedMonitor.refreshHz}Hz`
    : 'No DisplayPort Monitor';

  const installedOses = postDiagnostic.driveConnected
    ? getInstalledOses(software.drives)
    : [];

  const hideFreeRoamControls =
    phase !== 'playing' ||
    flatPopout ||
    Boolean(fullscreenGame) ||
    smartphoneOpen ||
    bootStage === 'post' ||
    bootStage === 'bios' ||
    bootStage === 'boot-menu' ||
    bootStage === 'installer' ||
    bootStage === 'crash';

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
          freeRoamAction={freeRoamAction}
          onFreeRoamPickUp={() => engineRef.current?.performPickUp()}
          onFreeRoamDrop={() => engineRef.current?.performDrop()}
          onFreeRoamOpen={() => engineRef.current?.performOpen()}
          onFreeRoamRotate={() => engineRef.current?.rotateHeldItem()}
          onFreeRoamJump={() => engineRef.current?.triggerJump()}
          onFreeRoamCrouch={() => engineRef.current?.toggleCrouch()}
          onFreeRoamToggleDoor={() => engineRef.current?.toggleWorkshopDoor()}
          hideFreeRoamControls={hideFreeRoamControls}
          onOrderDelivery={handleOrderDelivery}
          looseParts={loosePartsList}
          onSellLoosePart={handleSellLoosePart}
          cables={cables}
          selectedPlugCableId={selectedPlugCableId}
          onSelectPlugCable={setSelectedPlugCableId}
          onConnectCable={handleConnectCable}
          onDisconnectCable={handleDisconnectCable}
          onCableModeChange={setCableModeActive}
          hudNotice={hudNotice}
          onDismissNotice={() => setHudNotice(null)}
          onOpenPhone={() => setSmartphoneOpen(true)}
          joystickSize={phoneState.joystickSize}
        />
      )}

      <SmartphoneModal
        isOpen={smartphoneOpen}
        onClose={() => setSmartphoneOpen(false)}
        phoneState={phoneState}
        onUpdatePhoneState={setPhoneState}
        build={build}
        software={software}
        activeContract={activeContract}
        careerEarnings={careerState.earnings}
        onOrderDelivery={handleOrderDelivery}
        onTakeSnapshot={() => engineRef.current?.captureCanvasDataUrl() ?? ''}
        onSendPhotoToCustomer={(photoId, contractId) => {
          soundEngine.playSell();
          setHudNotice(`Photo sent to ${activeContract?.clientName ?? 'customer'}! Job verified.`);
          handleVerifyJob();
        }}
        currentDay={currentDay}
        currentTimeStr={currentTimeStr}
        ispPlan={ispPlan}
        unlockedAchievements={unlockedAchievements}
        achievementProgress={achievementProgress}
        onUnlockAchievement={unlockAchievement}
        onSkipDay={() => {
          soundEngine.playSuccessBeep();
          setCurrentDay((d) => d + 1);
          setPhoneState((prev) => {
            const deltaPct = (Math.random() * 0.18 - 0.07);
            const nextPrice = Math.round(prev.btcPrice * (1 + deltaPct));
            const weeklyKwh = Math.round((metrics.estimatedDrawW / 1000) * 12 * 0.16 * 7);
            const powerBill = Math.max(28, Math.min(280, weeklyKwh));
            const ispBill = ISP_PLANS[ispPlan]?.weeklyCost ?? 0;
            const totalBill = powerBill + ispBill;
            return {
              ...prev,
              btcPrice: nextPrice,
              btcHistory: [...prev.btcHistory.slice(-7), nextPrice],
              billsDue: prev.billsDue + totalBill,
              paymentHistory: [
                {
                  id: `bill-${Date.now()}`,
                  label:
                    ispBill > 0
                      ? `Power ($${powerBill}) & ${ISP_PLANS[ispPlan].label} ($${ispBill}) (Day ${currentDay + 1})`
                      : `Weekly Power Utility Bill (Day ${currentDay + 1})`,
                  amount: totalBill,
                  type: 'expense',
                  date: `Day ${currentDay + 1}`,
                },
                ...prev.paymentHistory,
              ],
            };
          });
        }}
      />

      {/* Interactive Monitor Display (projected directly onto the 3D monitor via CSS3D) */}
      {phase === 'playing' && bootStage !== 'off' && (
        <MonitorViewportShell
          bootStage={bootStage}
          hasMonitor={Boolean(build.monitor)}
          displaySignal={postDiagnostic.displaySignal}
          monitorLabel={monitorLabel}
          portalEl={monitorPortalEl}
          flatPopout={flatPopout}
          dockOpen={dockOpen}
          uiScale={uiScale}
          onChangeUiScale={setUiScale}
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
          onReboot={() => startBootSequence(build, bios, software, cables)}
          onEnterBios={() => {
            if (postDiagnostic.postPassed) setBootStage('bios');
          }}
          onPowerOff={() => {
            soundEngine.playClick();
            setPoweredOn(false);
            setBootStage('off');
            setFullscreenGame(null);
            setGamingLoad(0);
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
              keyboardConnected={postDiagnostic.keyboardConnected}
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
              keyboardConnected={postDiagnostic.keyboardConnected}
              driveConnected={postDiagnostic.driveConnected}
              onSaveAndExit={(nextBios) => {
                unlockAchievement('bios_master');
                if (nextBios.cpuMultiplierOffset > 0) {
                  unlockAchievement('overclocker');
                }
                if (nextBios.ramProfile !== 'jedec-4800') {
                  unlockAchievement('ram_expert');
                }
                if (
                  nextBios.fanCurvePoints.some(
                    (pt, idx) => pt !== DEFAULT_BIOS_SETTINGS.fanCurvePoints[idx],
                  )
                ) {
                  unlockAchievement('silent_running');
                }
                setBios(nextBios);
                startBootSequence(build, nextBios, software, cables);
              }}
              onDiscardAndExit={() =>
                startBootSequence(build, bios, software, cables)
              }
              onBootUsb={(nextBios) => {
                unlockAchievement('bios_master');
                if (nextBios.cpuMultiplierOffset > 0) {
                  unlockAchievement('overclocker');
                }
                if (nextBios.ramProfile !== 'jedec-4800') {
                  unlockAchievement('ram_expert');
                }
                if (
                  nextBios.fanCurvePoints.some(
                    (pt, idx) => pt !== DEFAULT_BIOS_SETTINGS.fanCurvePoints[idx],
                  )
                ) {
                  unlockAchievement('silent_running');
                }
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
              keyboardConnected={postDiagnostic.keyboardConnected}
              onBootOs={(os: OsId) => setBootStage(os)}
              onBootUsb={() => setBootStage('installer')}
              onEnterBios={() => setBootStage('bios')}
            />
          )}

          {bootStage === 'crash' && (
            <div className="w-full h-full bg-[#0a3c8c] text-white p-5 flex flex-col justify-between gap-4 animate-glitch-brief crt-scanlines relative overflow-y-auto rig-scroll">
              <div className="space-y-3.5 relative z-10">
                <div className="text-5xl font-bold animate-pulse text-sky-200 leading-none">:(</div>
                <div className="text-2xl font-bold tracking-tight leading-snug">
                  {crashDetails.title}
                </div>
                <div className="p-3.5 bg-black/40 rounded-xl border border-white/15 text-sm space-y-1 shadow-inner">
                  <div className="font-semibold text-amber-300">Plain-Language Fix:</div>
                  <div className="text-slate-100">{crashDetails.fix}</div>
                </div>
                <div className="font-mono-tabular text-sm text-sky-200 space-y-2">
                  <div className="font-semibold text-white/90">
                    STOP CODE: <span className="text-amber-200">{crashReason}</span>
                  </div>
                  <div className="text-xs">
                    Fans Spinning Down (0 RPM) · Progress: {Math.round(((10 - crashCountdown) / 10) * 100)}%
                  </div>
                  <div className="w-full h-3 bg-black/50 rounded-full overflow-hidden border border-white/20">
                    <div
                      className="h-full bg-gradient-to-r from-sky-400 to-amber-300 transition-all duration-1000 ease-linear"
                      style={{ width: `${Math.round(((10 - crashCountdown) / 10) * 100)}%` }}
                    />
                  </div>
                  <div className="text-amber-300 font-bold text-sm">
                    Auto-rebooting in {crashCountdown}s...
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3 relative z-10 shrink-0">
                <button
                  type="button"
                  onClick={() => setBootStage('bios')}
                  className="min-h-[46px] px-5 py-2.5 bg-white hover:bg-slate-200 text-slate-950 font-bold text-sm rounded-xl cursor-pointer shadow-lg active:scale-95 transition-transform"
                >
                  Enter BIOS to Fix Settings
                </button>
                <button
                  type="button"
                  onClick={() => startBootSequence(build, bios, software, cables)}
                  className="min-h-[46px] px-5 py-2.5 bg-white/20 hover:bg-white/30 text-white font-semibold text-sm rounded-xl cursor-pointer active:scale-95 transition-transform"
                >
                  Reboot Now
                </button>
              </div>
            </div>
          )}

          {bootStage === 'installer' && (
            <OsInstallerScreen
              hasSsd={Boolean(build.ssd)}
              driveConnected={postDiagnostic.driveConnected}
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
              sandboxFree={mode === 'sandbox'}
              keyboardConnected={postDiagnostic.keyboardConnected}
              mouseConnected={postDiagnostic.mouseConnected}
              looseParts={loosePartsList}
              uiScale={uiScale}
              onChangeUiScale={setUiScale}
              onSellLoosePart={handleSellLoosePart}
              onUpdateSoftware={(updater) => setSoftware(updater)}
              onUpdateBios={(updater) => setBios(updater)}
              onInstallPartFromShop={(part) => {
                unlockAchievement('shopaholic');
                handleInstallPart(part);
              }}
              onInstallPartsFromShop={(parts) => {
                unlockAchievement('shopaholic');
                handleInstallParts(parts);
              }}
              onOrderDeliveryFromShop={(parts) => {
                unlockAchievement('shopaholic');
                handleOrderDelivery(parts);
              }}
              onChangeRgbPreset={handleChangeRgbPreset}
              onChangeRgbEffect={(eff) => {
                soundEngine.playClick();
                setRgbEffect(eff);
              }}
              onTriggerCrash={(reason) => {
                setCrashReason(reason);
                setStressLoad(0);
                setGamingLoad(0);
                setFullscreenGame(null);
                setBootStage('crash');
              }}
              onReboot={() => {
                setStressLoad(0);
                setGamingLoad(0);
                setFullscreenGame(null);
                startBootSequence(build, bios, software, cables);
              }}
              onEnterBios={() => {
                setStressLoad(0);
                setGamingLoad(0);
                setFullscreenGame(null);
                setBootStage('bios');
              }}
              onPowerOff={() => {
                setStressLoad(0);
                setGamingLoad(0);
                setFullscreenGame(null);
                setPoweredOn(false);
                setBootStage('off');
                setFlatPopout(false);
                setDockOpen(true);
              }}
              internetStatus={internetStatus}
              wifiEnabled={wifiEnabled}
              onToggleWifi={() => {
                soundEngine.playClick();
                setWifiEnabled((w) => !w);
              }}
              onChangeIspPlan={(plan) => {
                soundEngine.playClick();
                setIspPlan(plan);
              }}
              onUnlockAchievement={unlockAchievement}
              unlockedAchievements={unlockedAchievements}
              achievementProgress={achievementProgress}
              renderSharedApp={(appId) =>
                renderSharedApp(appId as SharedAppId, {
                  os: 'pane-os',
                  build,
                  metrics,
                  bios,
                  software,
                  rgbPreset,
                  rgbEffect,
                  stressLoad: effectiveLoad,
                  driveConnected: postDiagnostic.driveConnected,
                  internetConnected: internetStatus.connected,
                  downloadSpeedMbps: internetStatus.speedMbps,
                  isFullscreenGameActive: Boolean(fullscreenGame),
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
                    setGamingLoad(0);
                    setFullscreenGame(null);
                    setBootStage('crash');
                  },
                  onStressLoadChange: setStressLoad,
                  onGamingLoadChange: setGamingLoad,
                  onLaunchFullscreenGame: (gameId, quality) =>
                    setFullscreenGame({ gameId, quality }),
                  onUnlockAchievement: unlockAchievement,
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
              keyboardConnected={postDiagnostic.keyboardConnected}
              mouseConnected={postDiagnostic.mouseConnected}
              uiScale={uiScale}
              onChangeUiScale={setUiScale}
              onUpdateSoftware={(updater) => setSoftware(updater)}
              onReboot={() => {
                setStressLoad(0);
                setGamingLoad(0);
                setFullscreenGame(null);
                startBootSequence(build, bios, software, cables);
              }}
              onEnterBios={() => {
                setStressLoad(0);
                setGamingLoad(0);
                setFullscreenGame(null);
                setBootStage('bios');
              }}
              onPowerOff={() => {
                setStressLoad(0);
                setGamingLoad(0);
                setFullscreenGame(null);
                setPoweredOn(false);
                setBootStage('off');
                setFlatPopout(false);
                setDockOpen(true);
              }}
              onUnlockAchievement={unlockAchievement}
              renderSharedApp={(appId) =>
                renderSharedApp(appId as SharedAppId, {
                  os: 'tux-lab',
                  build,
                  metrics,
                  bios,
                  software,
                  rgbPreset,
                  rgbEffect,
                  stressLoad: effectiveLoad,
                  driveConnected: postDiagnostic.driveConnected,
                  internetConnected: internetStatus.connected,
                  downloadSpeedMbps: internetStatus.speedMbps,
                  isFullscreenGameActive: Boolean(fullscreenGame),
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
                    setGamingLoad(0);
                    setFullscreenGame(null);
                    setBootStage('crash');
                  },
                  onStressLoadChange: setStressLoad,
                  onGamingLoadChange: setGamingLoad,
                  onLaunchFullscreenGame: (gameId, quality) =>
                    setFullscreenGame({ gameId, quality }),
                  onUnlockAchievement: unlockAchievement,
                })
              }
            />
          )}
        </MonitorViewportShell>
      )}

      {/* Fullscreen ForgePlay Overlay (Pauses workshop Three.js loop for zero lag on mobile) */}
      {phase === 'playing' && fullscreenGame && (
        <div className="absolute inset-0 z-[45] @container bg-[#050810]">
          <ForgePlayGameViewport
            gameId={fullscreenGame.gameId}
            quality={fullscreenGame.quality}
            isFullscreen={true}
            build={build}
            metrics={metrics}
            software={software}
            highScores={gameHighScores}
            onChangeQuality={(q) =>
              setFullscreenGame((prev) => (prev ? { ...prev, quality: q } : prev))
            }
            onUpdateHighScore={(gId, sc) =>
              setGameHighScores(saveForgePlayHighScore(gId, sc))
            }
            onGamingLoadChange={setGamingLoad}
            onToggleFullscreen={() => {
              setGamingLoad(0);
              setFullscreenGame(null);
            }}
            onExitGame={() => {
              setGamingLoad(0);
              setFullscreenGame(null);
            }}
          />
        </div>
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

      {achievementToast && (
        <div
          role="status"
          className="fixed top-4 left-1/2 -translate-x-1/2 z-[120] pointer-events-none max-w-sm w-[92vw]"
        >
          <div className="bg-[#0e141f] border border-amber-400/50 rounded-2xl px-4 py-3 shadow-2xl flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center shrink-0">
              <Trophy className="w-5 h-5 text-amber-400" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                Achievement Unlocked
              </div>
              <div className="text-sm font-bold text-white truncate">
                {achievementToast.title}
              </div>
              <div className="text-xs text-slate-300 truncate">
                {achievementToast.description}
              </div>
            </div>
            {mode === 'career' && achievementToast.rewardCash > 0 && (
              <div className="px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-bold font-mono-tabular shrink-0">
                +${achievementToast.rewardCash}
              </div>
            )}
          </div>
        </div>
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
