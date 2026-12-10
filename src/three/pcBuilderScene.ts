import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CSS3DObject,
  CSS3DRenderer,
} from 'three/addons/renderers/CSS3DRenderer.js';
import {
  CABLE_SPECS,
  CASE_FINISHES,
  createDefaultCables,
  HARDWARE_CATALOG,
  RGB_PRESETS,
  SLOT_ORDER,
} from '../data/catalog';
import {
  AnyHardwarePart,
  CableConnections,
  CableId,
  CameraPresetId,
  CaseFinishId,
  FreeRoamActionState,
  GpuPart,
  InstalledBuild,
  MonitorPart,
  NavigationMode,
  RgbEffectId,
  RgbPresetId,
  SlotId,
  WorkshopItemRecord,
} from '../types/hardware';
import { canInstallPart } from '../utils/simulation';
import {
  AnimatedFanRef,
  buildHardwareModel,
  BuiltPartResult,
  clearFanGeoCache,
  clearSharedMaterialCache,
  createSpinningFanGroup,
} from './componentModels';
import {
  clearTextureCache,
  createContactShadowTexture,
  createWorkbenchMatTexture,
  createWorkshopFloorTexture,
  createWorkshopSignTexture,
  drawAioScreen,
  drawMonitorScreen,
  MonitorScreenVisualMode,
} from './textures';
import {
  buildSamsungS26UltraModel,
  BuiltPhoneModel,
  PhoneFinishId,
} from './phoneModel';
import {
  buildDeliveryBoxMesh,
  BUYBACK_TRAY_POS,
  clearWorkshopPropTextureCache,
  createSignBannerTexture,
  DELIVERY_DOOR_ZONE,
  getBoxDimensionsForPart,
  getLoosePartBaseOffsetY,
  TRASH_BIN_POS,
  WORKSHOP_FLOOR_Y,
} from './workshopProps';
import { buildTownAndParkEnvironment } from './townEnvironment';

interface SlotMountConfig {
  basePos: THREE.Vector3;
  explodeOffset: THREE.Vector3;
  installEntryOffset: THREE.Vector3;
  hitSize: THREE.Vector3;
  hitOffset: THREE.Vector3;
  rotationY?: number;
}

const SLOT_MOUNTS: Record<SlotId, SlotMountConfig> = {
  motherboard: {
    basePos: new THREE.Vector3(-0.62, 2.75, -0.54),
    explodeOffset: new THREE.Vector3(0, 0, 0.22),
    installEntryOffset: new THREE.Vector3(0, 0, 1.35),
    hitSize: new THREE.Vector3(2.45, 2.95, 0.24),
    hitOffset: new THREE.Vector3(0, 0, 0.05),
  },
  psu: {
    basePos: new THREE.Vector3(-1.35, 0.56, -0.05),
    explodeOffset: new THREE.Vector3(0, 0, 1.15),
    installEntryOffset: new THREE.Vector3(0, 0, 1.45),
    hitSize: new THREE.Vector3(1.48, 0.84, 1.34),
    hitOffset: new THREE.Vector3(0, 0, 0),
  },
  cpu: {
    basePos: new THREE.Vector3(-0.78, 3.3, -0.46),
    explodeOffset: new THREE.Vector3(0, 0, 0.58),
    installEntryOffset: new THREE.Vector3(0, 0, 1.1),
    hitSize: new THREE.Vector3(0.56, 0.58, 0.2),
    hitOffset: new THREE.Vector3(0, 0, 0.03),
  },
  ram: {
    basePos: new THREE.Vector3(-0.08, 3.33, -0.37),
    explodeOffset: new THREE.Vector3(0, 0, 0.95),
    installEntryOffset: new THREE.Vector3(0, 0, 1.15),
    hitSize: new THREE.Vector3(0.42, 1.06, 0.34),
    hitOffset: new THREE.Vector3(0, 0, 0.08),
  },
  ssd: {
    basePos: new THREE.Vector3(-0.78, 2.52, -0.46),
    explodeOffset: new THREE.Vector3(0, 0, 0.72),
    installEntryOffset: new THREE.Vector3(0, 0, 1.0),
    hitSize: new THREE.Vector3(0.8, 0.26, 0.22),
    hitOffset: new THREE.Vector3(0, 0, 0.04),
  },
  cooler: {
    basePos: new THREE.Vector3(-0.78, 3.3, -0.41),
    explodeOffset: new THREE.Vector3(0, 0, 1.4),
    installEntryOffset: new THREE.Vector3(0, 0, 1.3),
    hitSize: new THREE.Vector3(0.86, 0.86, 0.75),
    hitOffset: new THREE.Vector3(0, 0, 0.36),
  },
  gpu: {
    basePos: new THREE.Vector3(-0.86, 2.15, -0.46),
    explodeOffset: new THREE.Vector3(0, 0, 1.25),
    installEntryOffset: new THREE.Vector3(0, 0, 1.45),
    hitSize: new THREE.Vector3(2.35, 0.48, 0.95),
    hitOffset: new THREE.Vector3(0.15, 0, 0.46),
  },
  monitor: {
    basePos: new THREE.Vector3(-4.55, 0.0, -0.35),
    explodeOffset: new THREE.Vector3(0, 0, 0),
    installEntryOffset: new THREE.Vector3(0, 0.85, 0),
    hitSize: new THREE.Vector3(2.75, 2.35, 0.72),
    hitOffset: new THREE.Vector3(0, 1.22, 0),
    rotationY: 0.22,
  },
  keyboard: {
    basePos: new THREE.Vector3(-4.45, 0.0, 1.32),
    explodeOffset: new THREE.Vector3(0, 0, 0),
    installEntryOffset: new THREE.Vector3(0, 0.55, 0.4),
    hitSize: new THREE.Vector3(1.75, 0.26, 0.72),
    hitOffset: new THREE.Vector3(0, 0.13, 0.05),
    rotationY: 0.14,
  },
  mouse: {
    basePos: new THREE.Vector3(-3.0, 0.0, 1.32),
    explodeOffset: new THREE.Vector3(0, 0, 0),
    installEntryOffset: new THREE.Vector3(0, 0.55, 0.4),
    hitSize: new THREE.Vector3(0.95, 0.22, 0.92),
    hitOffset: new THREE.Vector3(0, 0.11, 0),
    rotationY: 0.14,
  },
  headset: {
    basePos: new THREE.Vector3(-6.3, 0.0, 0.52),
    explodeOffset: new THREE.Vector3(0, 0, 0),
    installEntryOffset: new THREE.Vector3(0, 0.7, 0),
    hitSize: new THREE.Vector3(0.82, 1.35, 0.72),
    hitOffset: new THREE.Vector3(0, 0.68, 0),
    rotationY: 0.34,
  },
  router: {
    basePos: new THREE.Vector3(2.45, 0.0, -1.45),
    explodeOffset: new THREE.Vector3(0, 0, 0),
    installEntryOffset: new THREE.Vector3(0, 0.7, 0),
    hitSize: new THREE.Vector3(1.1, 0.78, 0.75),
    hitOffset: new THREE.Vector3(0, 0.34, 0),
    rotationY: -0.25,
  },
};

const CAMERA_TARGETS: Record<
  CameraPresetId,
  { pos: THREE.Vector3; target: THREE.Vector3 }
> = {
  setup: {
    pos: new THREE.Vector3(-1.45, 2.95, 9.55),
    target: new THREE.Vector3(-2.15, 1.38, 0.2),
  },
  monitor: {
    pos: new THREE.Vector3(-3.84, 1.66, 2.82),
    target: new THREE.Vector3(-4.55, 1.6, -0.35),
  },
  overview: {
    pos: new THREE.Vector3(0.9, 2.55, 8.15),
    target: new THREE.Vector3(-0.1, 1.38, 0),
  },
  motherboard: {
    pos: new THREE.Vector3(-0.55, 2.55, 4.15),
    target: new THREE.Vector3(-0.62, 2.25, -0.4),
  },
  cpu: {
    pos: new THREE.Vector3(-0.35, 3.25, 3.05),
    target: new THREE.Vector3(-0.55, 2.95, -0.25),
  },
  gpu: {
    pos: new THREE.Vector3(0.3, 2.05, 3.65),
    target: new THREE.Vector3(-0.45, 1.75, -0.1),
  },
  psu: {
    pos: new THREE.Vector3(-0.85, 1.25, 3.65),
    target: new THREE.Vector3(-1.25, 0.45, 0),
  },
  peripherals: {
    pos: new THREE.Vector3(-3.35, 2.55, 5.25),
    target: new THREE.Vector3(-4.45, 0.85, 0.55),
  },
};

const SLOT_KEYS = Object.keys(SLOT_MOUNTS) as SlotId[];

// Reusable scratch math objects (zero allocations in tick)
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _eulerScratch = new THREE.Euler(0, 0, 0, 'YXZ');
const _colorScratch = new THREE.Color();

export interface SceneCallbacks {
  onSelectSlot: (slot: SlotId) => void;
  onHoverSlot: (slot: SlotId | null) => void;
  onFreeRoamActionChange?: (state: FreeRoamActionState) => void;
  onFreeRoamPickUpItem?: (itemId: string) => void;
  onFreeRoamPickUpInstalled?: (slot: SlotId) => void;
  onFreeRoamDropAt?: (pos: [number, number, number], rotY: number) => void;
  onFreeRoamInstallHeld?: (slot: SlotId) => void;
  onFreeRoamOpenBox?: (
    itemId: string | null,
    dropEmptyPos: [number, number, number],
    dropEmptyRotY: number,
  ) => void;
  onFreeRoamTrashHeld?: () => void;
  onFreeRoamSellHeld?: () => void;
  onSelectCablePlug?: (cableId: CableId | null) => void;
  onConnectCable?: (cableId: CableId) => void;
  onDisconnectCable?: (cableId: CableId) => void;
  onOpenPhone?: () => void;
}

export class PCBuilderEngine {
  private container: HTMLElement;
  private callbacks: SceneCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private cssRenderer: CSS3DRenderer;
  private monitorPortalEl: HTMLDivElement;
  private monitorCssObj: CSS3DObject;
  private monitorOverlayActive = false;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private pmremGenerator: THREE.PMREMGenerator;
  private maxAnisotropy: number;

  // Chassis materials & groups
  private chassisGroup = new THREE.Group();
  private chassisPrimaryMat: THREE.MeshStandardMaterial;
  private chassisTrimMat: THREE.MeshStandardMaterial;
  private chassisShroudMat: THREE.MeshStandardMaterial;
  private glassPanelGroup = new THREE.Group();
  private caseFans: AnimatedFanRef[] = [];
  private caseRgbMaterials: THREE.MeshStandardMaterial[] = [];
  private interiorRgbLight: THREE.PointLight;

  // Installed hardware tracking
  private currentBuild: InstalledBuild = {};
  private installedMeshes: Partial<Record<SlotId, BuiltPartResult>> = {};
  private installAnimProgress: Partial<Record<SlotId, number>> = {};
  private cablesGroup = new THREE.Group();
  private cableState: CableConnections = createDefaultCables(true);
  private cableHitList: THREE.Mesh[] = [];
  private cableWiringMode = false;
  private selectedPlugCableId: CableId | null = null;
  private hoveredCableHit: { kind: 'plug' | 'port'; cableId: CableId } | null = null;
  private sharedCableMat = new THREE.MeshStandardMaterial({
    color: 0x1a1e26,
    roughness: 0.72,
    metalness: 0.12,
  });
  private sharedCombMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.3,
    metalness: 0.8,
  });

  // Interactive slot raycast hitboxes + wireframe outlines
  private raycaster = new THREE.Raycaster();
  private cableRaycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();
  private slotHitMeshes: Partial<Record<SlotId, THREE.Mesh>> = {};
  private slotHitList: THREE.Mesh[] = [];
  private slotOutlines: Partial<Record<SlotId, THREE.LineSegments>> = {};
  private activeSlot: SlotId | null = 'motherboard';
  private hoveredSlot: SlotId | null = null;
  private deskPhoneModel: BuiltPhoneModel | null = null;
  private deskPhoneStandGroup = new THREE.Group();
  private lastPointerMoveTs = 0;
  private pointerDownPos = { x: 0, y: 0 };

  // Dynamic simulation state
  private isTitleShowcase = true;
  private workshopRenderPaused = false;
  private explodedTarget = 0;
  private explodedCurrent = 0;
  private explodedApplied = -1;
  private glassOpenTarget = true;
  private glassOpenFactor = 1; // 1 = open/removed, 0 = closed
  private poweredOn = false;
  private stressLoad = 0; // 0..1
  private fanSpeedCurrent = 0;
  private fanDutyPct = 52;
  private rgbPreset: RgbPresetId = 'amber';
  private rgbEffect: RgbEffectId = 'static';
  private activeRgbHex = '#f59e0b';
  private simTempC = 36;
  private simFps = 144;
  private monitorScreenMode: MonitorScreenVisualMode = 'pane-os';
  private monitorUiScale: 'normal' | 'large' | 'xlarge' = 'large';
  private lastAioKey = '';
  private lastMonitorKey = '';

  // Camera transition & Free Roam navigation state
  private navigationMode: NavigationMode = 'build';
  private freeRoamYaw = 0;
  private freeRoamPitch = -0.14;
  private lookPointerId: number | null = null;
  private freeRoamLastPointer = { x: 0, y: 0 };
  private isCrouching = false;
  private jumpOffsetY = 0;
  private velY = 0;
  private moveKeys = {
    forward: false,
    backward: false,
    left: false,
    right: false,
    sprint: false,
  };
  private virtualInput = { forward: 0, strafe: 0 };
  private camTransitioning = false;
  private camGoalPos = new THREE.Vector3();
  private camGoalTarget = new THREE.Vector3();

  // Workshop delivery boxes, loose parts & Free Roam interaction
  private freeRoamRaycaster = new THREE.Raycaster();
  private centerNdc = new THREE.Vector2(0, 0);
  private workshopItemsGroup = new THREE.Group();
  private workshopItemHitList: THREE.Mesh[] = [];
  private workshopItemGroups = new Map<string, THREE.Group>();
  private workshopItems: WorkshopItemRecord[] = [];
  private heldItem: WorkshopItemRecord | null = null;
  private heldItemGroup = new THREE.Group();
  private heldRotationY = 0;
  private surfaceHitList: THREE.Mesh[] = [];
  private placementGhostGroup = new THREE.Group();
  private placementGhostBox: THREE.LineSegments;
  private placementGhostFill: THREE.Mesh;
  private lastActionEvalTs = 0;
  private lastActionSig = '';
  private doorPivotGroup = new THREE.Group();
  private doorHitMesh: THREE.Mesh | null = null;
  private doorOpenTarget = false;
  private doorOpenFactor = 0;
  private townColliders: [number, number, number, number][] = [];
  private fountainWaterMesh: THREE.Mesh | null = null;
  private pondWaterMesh: THREE.Mesh | null = null;
  private currentFreeRoamAction: FreeRoamActionState = {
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
    canToggleDoor: false,
    doorLabel: 'Open Door',
    isOutdoors: false,
    canRotate: false,
    canJump: true,
    canCrouch: true,
    isCrouching: false,
  };
  private resolvedInteraction: {
    targetItemId: string | null;
    targetInstalledSlot: SlotId | null;
    targetOpenBoxId: string | null;
    targetDoor: boolean;
    dropMode: 'world' | 'install' | 'trash' | 'sell' | null;
    dropSlot: SlotId | null;
    dropPos: [number, number, number];
    dropSize: [number, number, number];
    ghostValid: boolean;
  } = {
    targetItemId: null,
    targetInstalledSlot: null,
    targetOpenBoxId: null,
    targetDoor: false,
    dropMode: null,
    dropSlot: null,
    dropPos: [0, WORKSHOP_FLOOR_Y, 0],
    dropSize: [1, 0.5, 1],
    ghostValid: false,
  };

  // Loop management with smart idle sleep + adaptive pacing
  private frameId = 0;
  private loopRunning = false;
  private wakeFrames = 4;
  private slowFrameStreak = 0;
  private paceFrames = false;
  private shadowsDirty = true;
  private disposed = false;
  private clock = new THREE.Clock();
  private disposableTextures: THREE.Texture[] = [];
  private resizeObserver: ResizeObserver | null = null;

  constructor(
    container: HTMLElement,
    callbacks: SceneCallbacks,
    initialBuild?: InstalledBuild,
  ) {
    this.container = container;
    this.callbacks = callbacks;

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    const glCtx = this.renderer.getContext();
    const ext = glCtx?.getExtension('WEBGL_debug_renderer_info');
    const gpu = glCtx
      ? String(
          glCtx.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : glCtx.RENDERER),
        )
      : '';
    this.isSoftwareGl =
      !glCtx ||
      /SwiftShader|llvmpipe|softpipe|Software|Basic Render|SVGA3D|VirGL/i.test(
        gpu,
      );
    this.paceFrames = this.isSoftwareGl;

    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.25),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.renderer.setSize(width, height);
    container.appendChild(this.renderer.domElement);

    // 3D CSS layer projecting live OS/BIOS/Installer directly onto the physical 3D monitor
    this.cssRenderer = new CSS3DRenderer();
    this.cssRenderer.setSize(width, height);
    this.cssRenderer.domElement.style.position = 'absolute';
    this.cssRenderer.domElement.style.inset = '0';
    this.cssRenderer.domElement.style.pointerEvents = 'none';
    this.cssRenderer.domElement.style.overflow = 'hidden';
    container.appendChild(this.cssRenderer.domElement);

    this.monitorPortalEl = document.createElement('div');
    this.monitorPortalEl.style.width = '496px';
    this.monitorPortalEl.style.height = '288px';
    this.monitorPortalEl.style.overflow = 'hidden';
    this.monitorPortalEl.style.backfaceVisibility = 'hidden';
    this.monitorPortalEl.style.pointerEvents = 'auto';
    this.monitorPortalEl.style.display = 'none';
    this.monitorPortalEl.style.background = '#06090f';
    this.monitorPortalEl.style.borderRadius = '2px';
    this.monitorPortalEl.style.containerType = 'inline-size';
    this.monitorPortalEl.dataset.uiScale = this.monitorUiScale;

    this.monitorCssObj = new CSS3DObject(this.monitorPortalEl);
    this.monitorCssObj.visible = false;

    this.maxAnisotropy = Math.min(
      4,
      this.renderer.capabilities.getMaxAnisotropy(),
    );

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#172338');
    this.scene.fog = new THREE.FogExp2('#172338', 0.0021);
    this.scene.add(this.monitorCssObj);

    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    try {
      const roomEnv = new RoomEnvironment();
      this.scene.environment = this.pmremGenerator.fromScene(
        roomEnv,
        0.04,
      ).texture;
      roomEnv.dispose();
    } catch {
      // Fallback safely if PMREM render targets fail on constrained WebGL contexts
    }
    this.pmremGenerator.dispose();

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 720);
    this.camera.position.set(0.2, 3.0, 9.2);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enabled = false; // Enabled once user leaves Title Showcase
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 1.45;
    this.controls.maxDistance = 12.2;
    this.controls.maxPolarAngle = Math.PI * 0.49;
    this.controls.minPolarAngle = 0.2;
    this.controls.target.set(-2.9, 1.95, 0);
    this.controls.addEventListener('start', () => {
      this.camTransitioning = false;
      this.requestWake(6);
    });
    this.controls.addEventListener('change', () => {
      this.requestWake(4);
    });

    // Studio 3-point lighting rig (warm key + cool sky/ground fill + crisp rim)
    const hemi = new THREE.HemisphereLight('#c5d8f0', '#181c24', 0.85);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#fff2de', 1.85);
    keyLight.position.set(4.5, 9.5, 7.0);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.set(768, 768);
    keyLight.shadow.camera.left = -8.5;
    keyLight.shadow.camera.right = 5.0;
    keyLight.shadow.camera.top = 5.8;
    keyLight.shadow.camera.bottom = -4.5;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 25;
    keyLight.shadow.bias = -0.0006;
    keyLight.shadow.normalBias = 0.02;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#93c5fd', 0.95);
    rimLight.position.set(-5.0, 4.5, -4.5);
    this.scene.add(rimLight);

    // Interior ARGB accent light (illuminates components when powered on)
    this.interiorRgbLight = new THREE.PointLight('#f59e0b', 0, 5.5, 1.8);
    this.interiorRgbLight.position.set(0.15, 2.75, 0.55);
    this.scene.add(this.interiorRgbLight);

    // Chassis materials
    const initialFinish = CASE_FINISHES[0];
    this.chassisPrimaryMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(initialFinish.chassisHex),
      roughness: 0.48,
      metalness: 0.55,
    });
    this.chassisTrimMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(initialFinish.trimHex),
      roughness: 0.3,
      metalness: 0.8,
    });
    this.chassisShroudMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(initialFinish.shroudHex),
      roughness: 0.56,
      metalness: 0.4,
    });

    this.buildWorkbenchEnvironment();
    this.buildChassis();
    this.buildSlotHitboxes();
    this.scene.add(this.cablesGroup);
    this.scene.add(this.workshopItemsGroup);
    this.scene.add(this.heldItemGroup);

    const ghostGeo = new THREE.BoxGeometry(1, 1, 1);
    this.placementGhostBox = new THREE.LineSegments(
      new THREE.EdgesGeometry(ghostGeo),
      new THREE.LineBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.9,
      }),
    );
    this.placementGhostFill = new THREE.Mesh(
      ghostGeo,
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
      }),
    );
    this.placementGhostGroup.add(this.placementGhostFill);
    this.placementGhostGroup.add(this.placementGhostBox);
    this.placementGhostGroup.visible = false;
    this.scene.add(this.placementGhostGroup);

    this.freeRoamRaycaster.layers.enableAll();

    if (initialBuild) {
      this.syncBuild(initialBuild);
      // Snap showcase components cleanly into place on frame 1
      for (let i = 0; i < SLOT_KEYS.length; i++) {
        this.installAnimProgress[SLOT_KEYS[i]] = 1;
      }
      this.glassOpenFactor = 0;
    }

    this.raycaster.layers.set(1);
    this.cableRaycaster.layers.set(2);

    if (!this.isSoftwareGl) {
      try {
        this.renderer.compile(this.scene, this.camera);
      } catch {
        // Ignore non-fatal shader pre-compile issues
      }
    }

    this.bindEvents();
    this.clock.start();
    this.requestWake(6);
  }

  private requestWake(frames = 4) {
    if (this.disposed || document.hidden) return;
    if (frames > this.wakeFrames) this.wakeFrames = frames;
    if (!this.loopRunning) {
      this.loopRunning = true;
      this.clock.getDelta(); // reset delta after idle sleep so dt doesn't jump
      this.tick();
    }
  }

  private buildWorkbenchEnvironment() {
    const workshopGroup = new THREE.Group();
    const floorY = -4.2;

    // 1. Tiled Workshop Floor (cached procedural concrete-tile texture)
    const floorTex = createWorkshopFloorTexture(this.maxAnisotropy);
    this.disposableTextures.push(floorTex);
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.82,
      metalness: 0.08,
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 24.6), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(-1.5, floorY, 4.5);
    floor.receiveShadow = true;
    workshopGroup.add(floor);

    // 2. Workshop Walls & Ceiling Structure
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0x161c26,
      roughness: 0.86,
      metalness: 0.1,
    });
    const trimMetalMat = new THREE.MeshStandardMaterial({
      color: 0x263040,
      roughness: 0.45,
      metalness: 0.72,
    });
    const darkSteelMat = new THREE.MeshStandardMaterial({
      color: 0x131720,
      roughness: 0.55,
      metalness: 0.65,
    });
    const woodTopMat = new THREE.MeshStandardMaterial({
      color: 0x27211b,
      roughness: 0.68,
      metalness: 0.08,
    });
    const ledBarMat = new THREE.MeshBasicMaterial({ color: 0xe6f0ff });
    const amberLedMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
    const cyanLedMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

    // Back wall (z = -7.8)
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(32, 15.6, 0.3), wallMat);
    backWall.position.set(-1.5, floorY + 7.8, -7.8);
    workshopGroup.add(backWall);

    // Front wall split around the Walk-Through Town Doorway (x = 4.3..8.7, y = floorY..floorY + 11.0, z = 16.8)
    const frontWallLeft = new THREE.Mesh(new THREE.BoxGeometry(20.9, 15.6, 0.3), wallMat);
    frontWallLeft.position.set(-6.15, floorY + 7.8, 16.8);
    workshopGroup.add(frontWallLeft);

    const frontWallRight = new THREE.Mesh(new THREE.BoxGeometry(5.1, 15.6, 0.3), wallMat);
    frontWallRight.position.set(11.25, floorY + 7.8, 16.8);
    workshopGroup.add(frontWallRight);

    const frontWallLintel = new THREE.Mesh(new THREE.BoxGeometry(4.4, 4.6, 0.3), wallMat);
    frontWallLintel.position.set(6.5, floorY + 13.3, 16.8);
    workshopGroup.add(frontWallLintel);

    // Door Frame & Interactive Hinged Town Door (human-scale clearance for 7.3-unit eye height)
    for (const jx of [4.32, 8.68]) {
      const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.18, 11.05, 0.44), trimMetalMat);
      jamb.position.set(jx, floorY + 5.52, 16.8);
      workshopGroup.add(jamb);
    }
    const headerBar = new THREE.Mesh(new THREE.BoxGeometry(4.56, 0.24, 0.46), trimMetalMat);
    headerBar.position.set(6.5, floorY + 11.05, 16.8);
    workshopGroup.add(headerBar);

    const exitBannerTex = createSignBannerTexture(
      'TOWN & PARK',
      'OPEN DOOR TO EXPLORE',
      '#34d399',
      this.maxAnisotropy,
    );
    this.disposableTextures.push(exitBannerTex);
    const exitBanner = new THREE.Mesh(
      new THREE.PlaneGeometry(4.2, 1.05),
      new THREE.MeshBasicMaterial({ map: exitBannerTex }),
    );
    exitBanner.position.set(6.5, floorY + 11.95, 16.6);
    exitBanner.rotation.y = Math.PI;
    workshopGroup.add(exitBanner);

    this.doorPivotGroup = new THREE.Group();
    this.doorPivotGroup.position.set(4.38, floorY, 16.8);
    const doorPanelMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.42,
      metalness: 0.65,
    });
    const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(4.24, 10.88, 0.16), doorPanelMat);
    doorLeaf.position.set(2.12, 5.44, 0);
    this.doorPivotGroup.add(doorLeaf);

    const doorGlass = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 4.6, 0.18),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: new THREE.Color('#0ea5e9'),
        emissiveIntensity: 0.18,
        transparent: true,
        opacity: 0.42,
        roughness: 0.12,
        metalness: 0.8,
      }),
    );
    doorGlass.position.set(2.12, 7.25, 0);
    this.doorPivotGroup.add(doorGlass);

    const pushBarMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.28,
      metalness: 0.85,
    });
    const insidePushBar = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.22, 0.14), pushBarMat);
    insidePushBar.position.set(2.12, 4.65, -0.12);
    this.doorPivotGroup.add(insidePushBar);

    const outsideHandle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.3, 0.14), pushBarMat);
    outsideHandle.position.set(3.84, 4.95, 0.12);
    this.doorPivotGroup.add(outsideHandle);

    const doorHit = new THREE.Mesh(
      new THREE.BoxGeometry(4.36, 10.94, 1.1),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    doorHit.position.set(2.12, 5.47, 0);
    doorHit.userData.isWorkshopDoor = true;
    this.doorPivotGroup.add(doorHit);
    this.doorHitMesh = doorHit;
    workshopGroup.add(this.doorPivotGroup);

    // Left & Right workshop walls
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, 15.6, 25), wallMat);
    leftWall.position.set(-16.5, floorY + 7.8, 4.5);
    workshopGroup.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, 15.6, 25), wallMat);
    rightWall.position.set(13.5, floorY + 7.8, 4.5);
    workshopGroup.add(rightWall);

    // Ceiling & industrial overhead LED shop light fixtures
    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(31, 25), darkSteelMat);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(-1.5, 11.4, 4.5);
    workshopGroup.add(ceiling);

    for (const lz of [-2.4, 4.6, 10.6]) {
      const housing = new THREE.Mesh(
        new THREE.BoxGeometry(11.5, 0.18, 0.55),
        trimMetalMat,
      );
      housing.position.set(-1.5, 11.2, lz);
      workshopGroup.add(housing);

      const tube = new THREE.Mesh(
        new THREE.BoxGeometry(11.1, 0.08, 0.32),
        ledBarMat,
      );
      tube.position.set(-1.5, 11.09, lz);
      workshopGroup.add(tube);
    }

    // Subtle baseboard rails
    const backBase = new THREE.Mesh(
      new THREE.BoxGeometry(30, 0.35, 0.14),
      trimMetalMat,
    );
    backBase.position.set(-1.5, floorY + 0.175, -7.62);
    workshopGroup.add(backBase);

    // 3. Back Wall Pegboard, Hanging Tools & RigForge Sign
    const pegboard = new THREE.Mesh(
      new THREE.BoxGeometry(11.8, 4.4, 0.12),
      darkSteelMat,
    );
    pegboard.position.set(-1.6, 2.35, -7.58);
    workshopGroup.add(pegboard);

    const pegFrame = new THREE.Mesh(
      new THREE.BoxGeometry(12.0, 4.6, 0.06),
      trimMetalMat,
    );
    pegFrame.position.set(-1.6, 2.35, -7.64);
    workshopGroup.add(pegFrame);

    // Hanging workshop tool silhouettes on pegboard
    const toolHandleMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.45,
      metalness: 0.2,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.25,
      metalness: 0.85,
    });
    for (let i = 0; i < 6; i++) {
      const tx = -6.2 + i * 0.72;
      const handle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.09, 0.52, 8),
        toolHandleMat,
      );
      handle.position.set(tx, 3.25, -7.45);
      workshopGroup.add(handle);

      const shaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.025, 0.72, 6),
        chromeMat,
      );
      shaft.position.set(tx, 2.65, -7.45);
      workshopGroup.add(shaft);
    }

    // Illuminated RigForge Workshop Sign above pegboard
    const signTex = createWorkshopSignTexture(this.maxAnisotropy);
    this.disposableTextures.push(signTex);
    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(8.8, 2.2, 0.14),
      new THREE.MeshStandardMaterial({
        map: signTex,
        emissiveMap: signTex,
        emissive: new THREE.Color('#ffffff'),
        emissiveIntensity: 0.28,
        roughness: 0.4,
      }),
    );
    signBoard.position.set(-1.6, 6.2, -7.56);
    workshopGroup.add(signBoard);

    // 4. Heavy-Duty Workbench Desk (top flush at y = 0, mat sits on top)
    const deskTop = new THREE.Mesh(
      new THREE.BoxGeometry(14.8, 0.26, 6.6),
      woodTopMat,
    );
    deskTop.position.set(-1.6, -0.15, 0.35);
    deskTop.receiveShadow = true;
    workshopGroup.add(deskTop);

    const deskTrim = new THREE.Mesh(
      new THREE.BoxGeometry(14.9, 0.12, 6.7),
      trimMetalMat,
    );
    deskTrim.position.set(-1.6, -0.24, 0.35);
    workshopGroup.add(deskTrim);

    // Under-desk warm LED accent bar along back edge
    const deskLed = new THREE.Mesh(
      new THREE.BoxGeometry(12.2, 0.06, 0.08),
      amberLedMat,
    );
    deskLed.position.set(-1.6, -0.32, -2.9);
    workshopGroup.add(deskLed);

    // 4 Steel Workbench Legs down to workshop floor (y = -4.2)
    const legH = 4.02;
    const legGeo = new THREE.BoxGeometry(0.28, legH, 0.28);
    for (const [lx, lz] of [
      [-8.7, -2.7],
      [5.5, -2.7],
      [-8.7, 3.35],
      [5.5, 3.35],
    ]) {
      const leg = new THREE.Mesh(legGeo, darkSteelMat);
      leg.position.set(lx, floorY + legH / 2, lz);
      workshopGroup.add(leg);
    }

    // Side & rear structural crossbars
    const rearBeam = new THREE.Mesh(
      new THREE.BoxGeometry(14.2, 0.18, 0.18),
      darkSteelMat,
    );
    rearBeam.position.set(-1.6, floorY + 0.9, -2.7);
    workshopGroup.add(rearBeam);

    // Benchtop precision screwdriver block & RigForge USB drive
    const driverTray = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 0.12, 0.55),
      trimMetalMat,
    );
    driverTray.position.set(4.1, 0.04, 1.95);
    workshopGroup.add(driverTray);

    const usbBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.08, 0.16),
      amberLedMat,
    );
    usbBody.position.set(3.2, 0.04, 2.25);
    usbBody.rotation.y = 0.4;
    workshopGroup.add(usbBody);

    // Desk Rear-Left Surge Power Strip for AC Mains Cord
    const surgeStrip = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.12, 0.38),
      darkSteelMat,
    );
    surgeStrip.position.set(-2.95, 0.06, -1.75);
    workshopGroup.add(surgeStrip);
    const surgeSwitch = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.04, 0.12),
      amberLedMat,
    );
    surgeSwitch.position.set(-2.52, 0.13, -1.75);
    workshopGroup.add(surgeSwitch);

    // 3D Samsung Galaxy S26 Ultra on a sleek anodized desk charging dock beside the mouse
    this.deskPhoneStandGroup.position.set(-2.12, 0.0, 1.56);
    this.deskPhoneStandGroup.rotation.y = 0.24;
    const dockBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.27, 0.04, 24),
      trimMetalMat,
    );
    dockBase.position.y = 0.02;
    dockBase.castShadow = true;
    dockBase.receiveShadow = true;
    this.deskPhoneStandGroup.add(dockBase);

    const dockBackSupport = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.36, 0.045),
      darkSteelMat,
    );
    dockBackSupport.position.set(0, 0.2, -0.05);
    dockBackSupport.rotation.x = -0.34;
    this.deskPhoneStandGroup.add(dockBackSupport);

    this.deskPhoneModel = buildSamsungS26UltraModel(
      this.maxAnisotropy,
      'violet',
      () => this.requestWake(4),
    );
    this.deskPhoneModel.group.scale.setScalar(0.21);
    this.deskPhoneModel.group.position.set(0, 0.37, 0.02);
    this.deskPhoneModel.group.rotation.x = -0.34;
    this.deskPhoneStandGroup.add(this.deskPhoneModel.group);

    const deskPhoneHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.78, 0.36),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    deskPhoneHit.position.set(0, 0.38, 0.02);
    deskPhoneHit.layers.set(1);
    deskPhoneHit.userData.isDeskPhone = true;
    this.deskPhoneStandGroup.add(deskPhoneHit);
    this.slotHitList.push(deskPhoneHit);
    workshopGroup.add(this.deskPhoneStandGroup);

    const addSurfacePlane = (
      w: number,
      d: number,
      x: number,
      y: number,
      z: number,
      surfaceKind: 'floor' | 'desk' | 'shelf' | 'cart' | 'trash' | 'buyback',
      surfaceName: string,
      rotY = 0,
    ) => {
      const plane = new THREE.Mesh(
        new THREE.PlaneGeometry(w, d),
        new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide }),
      );
      plane.rotation.order = 'YXZ';
      plane.rotation.y = rotY;
      plane.rotation.x = -Math.PI / 2;
      plane.position.set(x, y, z);
      plane.userData.surfaceKind = surfaceKind;
      plane.userData.surfaceName = surfaceName;
      this.scene.add(plane);
      this.surfaceHitList.push(plane);
    };

    // Floor placement surfaces (workshop interior + expanded outdoor town/park)
    addSurfacePlane(30, 24.6, -1.5, floorY + 0.004, 4.5, 'floor', 'Workshop Floor');
    addSurfacePlane(278, 244, 0, floorY + 0.02, 106, 'floor', 'Town & Park Ground');

    // Workbench desk placement surface (y = 0.002)
    addSurfacePlane(14.5, 6.3, -1.6, 0.004, 0.35, 'desk', 'Workbench Desk');

    // 5. Left Parts Storage Rack (x = -12.6, z = -3.6) - shelves 0, 1, 2 open for player parts & boxes!
    const rackGroup = new THREE.Group();
    rackGroup.position.set(-12.6, floorY, -3.6);
    const postGeo = new THREE.BoxGeometry(0.16, 7.6, 0.16);
    for (const [px, pz] of [
      [-1.7, -1.0],
      [1.7, -1.0],
      [-1.7, 1.0],
      [1.7, 1.0],
    ]) {
      const post = new THREE.Mesh(postGeo, darkSteelMat);
      post.position.set(px, 3.8, pz);
      rackGroup.add(post);
    }
    const shelfGeo = new THREE.BoxGeometry(3.55, 0.1, 2.15);
    const boxColors = [0x14213d, 0x16a34a, 0xd97706];
    for (let s = 0; s < 4; s++) {
      const sy = 0.4 + s * 2.1;
      const shelf = new THREE.Mesh(shelfGeo, trimMetalMat);
      shelf.position.set(0, sy, 0);
      rackGroup.add(shelf);

      if (s < 3) {
        addSurfacePlane(
          3.3,
          1.9,
          -12.6,
          floorY + sy + 0.055,
          -3.6,
          'shelf',
          `Parts Shelf Tier ${s + 1}`,
        );
      } else {
        // Keep decorative stock only on the top shelf
        for (let b = 0; b < 3; b++) {
          const box = new THREE.Mesh(
            new THREE.BoxGeometry(0.85, 0.95, 1.1),
            new THREE.MeshStandardMaterial({
              color: boxColors[b % boxColors.length],
              roughness: 0.5,
              metalness: 0.15,
            }),
          );
          box.position.set(-1.05 + b * 1.02, sy + 0.52, 0);
          rackGroup.add(box);
        }
      }
    }
    const shelfBannerTex = createSignBannerTexture(
      'PARTS SHELVES',
      'STORE BOXES & REMOVED PARTS',
      '#38bdf8',
      this.maxAnisotropy,
    );
    this.disposableTextures.push(shelfBannerTex);
    const shelfSign = new THREE.Mesh(
      new THREE.PlaneGeometry(2.8, 0.72),
      new THREE.MeshBasicMaterial({ map: shelfBannerTex }),
    );
    shelfSign.position.set(0, 7.25, 1.05);
    rackGroup.add(shelfSign);
    workshopGroup.add(rackGroup);

    // 6. Right Burn-In & Diagnostics Cart + Buyback / Sell Tray (x = 9.2, z = -2.4)
    const cartGroup = new THREE.Group();
    cartGroup.position.set(9.2, floorY, -2.4);
    cartGroup.rotation.y = -0.35;
    const cartTop = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.18, 2.2),
      woodTopMat,
    );
    cartTop.position.set(0, 3.6, 0);
    cartGroup.add(cartTop);

    const cartBase = new THREE.Mesh(
      new THREE.BoxGeometry(3.1, 0.14, 2.1),
      darkSteelMat,
    );
    cartBase.position.set(0, 0.45, 0);
    cartGroup.add(cartBase);

    for (const [cx, cz] of [
      [-1.4, -0.9],
      [1.4, -0.9],
      [-1.4, 0.9],
      [1.4, 0.9],
    ]) {
      const leg = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 3.5, 0.14),
        darkSteelMat,
      );
      leg.position.set(cx, 1.85, cz);
      cartGroup.add(leg);
    }

    // Diagnostic oscilloscope & test monitor on cart
    const diagScreen = new THREE.Mesh(
      new THREE.BoxGeometry(1.45, 0.95, 0.12),
      darkSteelMat,
    );
    diagScreen.position.set(-0.65, 4.4, -0.35);
    cartGroup.add(diagScreen);

    const diagGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.28, 0.76),
      cyanLedMat,
    );
    diagGlow.position.set(-0.65, 4.4, -0.28);
    cartGroup.add(diagGlow);

    // Buyback / Sell Parts Drop Tray on right half of cart
    const buybackTray = new THREE.Mesh(
      new THREE.BoxGeometry(1.26, 0.08, 1.24),
      new THREE.MeshStandardMaterial({
        color: 0x0f3b2e,
        roughness: 0.45,
        metalness: 0.3,
      }),
    );
    buybackTray.position.set(0.76, 3.73, 0.25);
    cartGroup.add(buybackTray);

    const buybackRim = new THREE.Mesh(
      new THREE.BoxGeometry(1.32, 0.03, 1.3),
      new THREE.MeshBasicMaterial({ color: 0x10b981 }),
    );
    buybackRim.position.set(0.76, 3.7, 0.25);
    cartGroup.add(buybackRim);

    const buybackTex = createSignBannerTexture(
      'SELL PARTS',
      'DROP LOOSE PARTS (75%)',
      '#10b981',
      this.maxAnisotropy,
    );
    this.disposableTextures.push(buybackTex);
    const buybackSign = new THREE.Mesh(
      new THREE.PlaneGeometry(1.38, 0.46),
      new THREE.MeshBasicMaterial({ map: buybackTex }),
    );
    buybackSign.position.set(0.76, 4.18, -0.35);
    cartGroup.add(buybackSign);

    workshopGroup.add(cartGroup);

    // Surface plane on top of Buyback Tray (rotated cart coords mapped to world)
    const cosCart = Math.cos(-0.35);
    const sinCart = Math.sin(-0.35);
    const trayWorldX = 9.2 + 0.76 * cosCart + 0.25 * sinCart;
    const trayWorldZ = -2.4 - 0.76 * sinCart + 0.25 * cosCart;
    addSurfacePlane(
      1.3,
      1.3,
      trayWorldX,
      floorY + 3.78,
      trayWorldZ,
      'buyback',
      'Parts Buyback Tray (75%)',
      -0.35,
    );
    addSurfacePlane(
      1.5,
      1.9,
      BUYBACK_TRAY_POS.x - 0.7,
      floorY + 3.7,
      BUYBACK_TRAY_POS.z,
      'cart',
      'Diagnostics Cart',
      -0.35,
    );

    // 7. Trash Bin for Empty Boxes (x = -9.9, z = 1.85)
    const trashGroup = new THREE.Group();
    trashGroup.position.copy(TRASH_BIN_POS);
    const binWallMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.6,
      metalness: 0.35,
    });
    const binInnerMat = new THREE.MeshStandardMaterial({
      color: 0x090d14,
      roughness: 0.9,
    });
    const binBottom = new THREE.Mesh(
      new THREE.BoxGeometry(1.16, 0.1, 1.16),
      binWallMat,
    );
    binBottom.position.y = 0.05;
    trashGroup.add(binBottom);
    const binRimMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
    const binRim = new THREE.Mesh(
      new THREE.BoxGeometry(1.22, 0.06, 1.22),
      binRimMat,
    );
    binRim.position.y = 1.29;
    trashGroup.add(binRim);
    const binCav = new THREE.Mesh(
      new THREE.BoxGeometry(1.02, 1.24, 1.02),
      binInnerMat,
    );
    binCav.position.y = 0.68;
    trashGroup.add(binCav);
    const binOuter = new THREE.Mesh(
      new THREE.BoxGeometry(1.18, 1.26, 1.18),
      binWallMat,
    );
    binOuter.position.y = 0.63;
    trashGroup.add(binOuter);

    const trashTex = createSignBannerTexture(
      'TRASH BIN',
      'DROP EMPTY BOXES HERE',
      '#f59e0b',
      this.maxAnisotropy,
    );
    this.disposableTextures.push(trashTex);
    const trashSign = new THREE.Mesh(
      new THREE.PlaneGeometry(1.15, 0.42),
      new THREE.MeshBasicMaterial({ map: trashTex, side: THREE.DoubleSide }),
    );
    trashSign.position.set(0, 1.62, 0);
    trashSign.rotation.y = Math.PI / 4;
    trashGroup.add(trashSign);
    workshopGroup.add(trashGroup);

    addSurfacePlane(
      1.3,
      1.3,
      TRASH_BIN_POS.x,
      floorY + 1.35,
      TRASH_BIN_POS.z,
      'trash',
      'Trash Bin',
    );

    // 8. Workshop Delivery Bay Door + Drop Mat (z = 13.8..16.65)
    const bayFrame = new THREE.Mesh(
      new THREE.BoxGeometry(9.6, 8.6, 0.18),
      darkSteelMat,
    );
    bayFrame.position.set(-1.5, floorY + 4.3, 16.65);
    workshopGroup.add(bayFrame);

    // Doorbell chime light beside door
    const bellBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.42, 0.14),
      trimMetalMat,
    );
    bellBox.position.set(3.65, floorY + 4.1, 16.55);
    workshopGroup.add(bellBox);
    const bellBtn = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.12, 0.08),
      amberLedMat,
    );
    bellBtn.position.set(3.65, floorY + 4.1, 16.47);
    workshopGroup.add(bellBtn);

    // Glowing DELIVERY BAY header sign above door
    const delivBannerTex = createSignBannerTexture(
      'DELIVERY BAY',
      'PARTS ORDERS ARRIVE HERE',
      '#ff9f1c',
      this.maxAnisotropy,
    );
    this.disposableTextures.push(delivBannerTex);
    const delivBanner = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 1.55),
      new THREE.MeshBasicMaterial({ map: delivBannerTex }),
    );
    delivBanner.position.set(-1.5, floorY + 9.6, 16.52);
    delivBanner.rotation.y = Math.PI;
    workshopGroup.add(delivBanner);

    // Floor delivery mat inside door
    const delivMatBorder = new THREE.Mesh(
      new THREE.BoxGeometry(DELIVERY_DOOR_ZONE.width + 0.24, 0.02, DELIVERY_DOOR_ZONE.depth + 0.24),
      new THREE.MeshBasicMaterial({ color: 0xd97706 }),
    );
    delivMatBorder.position.set(DELIVERY_DOOR_ZONE.x, floorY + 0.008, DELIVERY_DOOR_ZONE.z);
    workshopGroup.add(delivMatBorder);

    const delivMatInner = new THREE.Mesh(
      new THREE.BoxGeometry(DELIVERY_DOOR_ZONE.width, 0.025, DELIVERY_DOOR_ZONE.depth),
      darkSteelMat,
    );
    delivMatInner.position.set(DELIVERY_DOOR_ZONE.x, floorY + 0.011, DELIVERY_DOOR_ZONE.z);
    workshopGroup.add(delivMatInner);

    this.scene.add(workshopGroup);

    // Detailed Town & Town Park outside the workshop front door
    const townEnv = buildTownAndParkEnvironment(floorY, this.maxAnisotropy);
    this.townColliders = townEnv.colliders;
    this.fountainWaterMesh = townEnv.fountainWaterMesh;
    this.pondWaterMesh = townEnv.pondWaterMesh;
    this.disposableTextures.push(...townEnv.textures);
    this.scene.add(townEnv.group);

    // ESD Anti-static Workbench Mat covering both Tower and Peripherals (flush at y = 0)
    const matTex = createWorkbenchMatTexture(this.maxAnisotropy);
    this.disposableTextures.push(matTex);
    const matGeo = new THREE.BoxGeometry(11.8, 0.04, 5.8);
    const matMaterial = new THREE.MeshStandardMaterial({
      map: matTex,
      roughness: 0.78,
      metalness: 0.06,
    });
    const workbenchMat = new THREE.Mesh(matGeo, matMaterial);
    workbenchMat.position.set(-1.6, -0.02, 0.35);
    workbenchMat.receiveShadow = true;
    this.scene.add(workbenchMat);

    // Contact shadow plane directly beneath PC case rubber feet
    const shadowTex = createContactShadowTexture();
    this.disposableTextures.push(shadowTex);
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 3.2),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      }),
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.set(0, 0.005, 0);
    this.scene.add(shadowPlane);
  }

  private buildChassis() {
    this.scene.add(this.chassisGroup);

    const rubberMat = new THREE.MeshStandardMaterial({
      color: 0x0c0e12,
      roughness: 0.88,
      metalness: 0.05,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xd4a349,
      roughness: 0.28,
      metalness: 0.92,
    });
    const meshDarkMat = new THREE.MeshStandardMaterial({
      color: 0x101319,
      roughness: 0.7,
      metalness: 0.35,
    });
    const fanFrameMat = new THREE.MeshStandardMaterial({
      color: 0x151922,
      roughness: 0.5,
      metalness: 0.25,
    });
    const fanBladeMat = new THREE.MeshStandardMaterial({
      color: 0x2a313d,
      roughness: 0.32,
      metalness: 0.3,
    });

    // 1. 4x Machined Isolation Feet (sit flush on y = 0, height = 0.12)
    const footGeo = new THREE.CylinderGeometry(0.18, 0.21, 0.12, 20);
    const footCoords: [number, number][] = [
      [-1.85, -0.82],
      [1.85, -0.82],
      [-1.85, 0.82],
      [1.85, 0.82],
    ];
    footCoords.forEach(([fx, fz]) => {
      const foot = new THREE.Mesh(footGeo, rubberMat);
      foot.position.set(fx, 0.06, fz);
      foot.castShadow = true;
      this.chassisGroup.add(foot);
    });

    // 2. Bottom Plate & Top Frame
    const bottomPlate = new THREE.Mesh(
      new THREE.BoxGeometry(4.42, 0.08, 2.22),
      this.chassisPrimaryMat,
    );
    bottomPlate.position.set(0, 0.16, 0);
    bottomPlate.castShadow = true;
    bottomPlate.receiveShadow = true;
    this.chassisGroup.add(bottomPlate);

    const topFrame = new THREE.Mesh(
      new THREE.BoxGeometry(4.42, 0.12, 2.22),
      this.chassisPrimaryMat,
    );
    topFrame.position.set(0, 4.46, 0);
    topFrame.castShadow = true;
    this.chassisGroup.add(topFrame);

    // Top magnetic dust filter inset
    const topVent = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.02, 1.35),
      meshDarkMat,
    );
    topVent.position.set(-0.2, 4.525, -0.05);
    this.chassisGroup.add(topVent);

    // 3. Back Right Solid Side Panel (-Z)
    const backPanel = new THREE.Mesh(
      new THREE.BoxGeometry(4.42, 4.3, 0.06),
      this.chassisPrimaryMat,
    );
    backPanel.position.set(0, 2.31, -1.08);
    backPanel.castShadow = true;
    backPanel.receiveShadow = true;
    this.chassisGroup.add(backPanel);

    // 4. Internal Motherboard Tray (z = -0.68)
    const moboTray = new THREE.Mesh(
      new THREE.BoxGeometry(4.18, 3.32, 0.04),
      this.chassisShroudMat,
    );
    moboTray.position.set(0.02, 2.74, -0.68);
    moboTray.receiveShadow = true;
    this.chassisGroup.add(moboTray);

    // Rubberized Cable Routing Grommets along right of motherboard
    for (const gy of [2.15, 2.95, 3.65]) {
      const grommet = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.44, 0.06),
        rubberMat,
      );
      grommet.position.set(0.84, gy, -0.66);
      this.chassisGroup.add(grommet);
    }

    // 5. 9x Brass Standoffs (InstancedMesh)
    const standoffGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.12, 6);
    standoffGeo.rotateX(Math.PI / 2);
    const standoffs = new THREE.InstancedMesh(standoffGeo, brassMat, 9);
    const dummy = new THREE.Object3D();
    const sx = [-1.72, -0.62, 0.48];
    const sy = [1.4, 2.75, 4.1];
    let idx = 0;
    for (const x of sx) {
      for (const y of sy) {
        dummy.position.set(x, y, -0.61);
        dummy.updateMatrix();
        standoffs.setMatrixAt(idx++, dummy.matrix);
      }
    }
    standoffs.instanceMatrix.needsUpdate = true;
    standoffs.computeBoundingSphere();
    this.chassisGroup.add(standoffs);

    // 6. Rear I/O Panel (-X)
    const rearWall = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 4.3, 2.2),
      this.chassisPrimaryMat,
    );
    rearWall.position.set(-2.18, 2.31, 0);
    rearWall.castShadow = true;
    this.chassisGroup.add(rearWall);

    // 7. Front Bezel & Perforated Airflow Intake (+X)
    const frontFrameTop = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.42, 2.2),
      this.chassisPrimaryMat,
    );
    frontFrameTop.position.set(2.13, 4.25, 0);
    this.chassisGroup.add(frontFrameTop);

    const frontMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 3.9, 1.95),
      meshDarkMat,
    );
    frontMesh.position.set(2.16, 2.15, 0);
    this.chassisGroup.add(frontMesh);

    // Front bevel trim rails (+Z / -Z edges)
    for (const tz of [-1.05, 1.05]) {
      const pillar = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 4.3, 0.1),
        this.chassisTrimMat,
      );
      pillar.position.set(2.14, 2.31, tz);
      this.chassisGroup.add(pillar);
    }

    // 8. PSU Shroud Basement (with open cutout on +Z for PSU spec visibility)
    const shroudTop = new THREE.Mesh(
      new THREE.BoxGeometry(4.24, 0.05, 2.08),
      this.chassisShroudMat,
    );
    shroudTop.position.set(-0.04, 1.05, 0);
    shroudTop.receiveShadow = true;
    this.chassisGroup.add(shroudTop);

    const shroudFrontWall = new THREE.Mesh(
      new THREE.BoxGeometry(2.58, 0.86, 0.05),
      this.chassisShroudMat,
    );
    shroudFrontWall.position.set(0.84, 0.62, 1.02);
    shroudFrontWall.castShadow = true;
    this.chassisGroup.add(shroudFrontWall);

    // 9. 3x Front 120mm ARGB Intake Fans + 1x Rear 120mm Exhaust Fan
    const rgbHex = RGB_PRESETS[0].hex;
    const makeCaseRgbMat = () => {
      const m = new THREE.MeshStandardMaterial({
        color: 0x161b24,
        emissive: new THREE.Color(rgbHex),
        emissiveIntensity: 0,
        roughness: 0.25,
        metalness: 0.1,
      });
      this.caseRgbMaterials.push(m);
      return m;
    };

    for (const fy of [1.55, 2.65, 3.75]) {
      const ringMat = makeCaseRgbMat();
      const { fanGroup, hub } = createSpinningFanGroup(
        0.46,
        0.14,
        9,
        fanFrameMat,
        fanBladeMat,
        ringMat,
      );
      fanGroup.rotation.y = -Math.PI / 2;
      fanGroup.position.set(1.94, fy, 0.04);
      this.chassisGroup.add(fanGroup);
      this.caseFans.push({ hub, rgbRingMat: ringMat });
    }

    const rearRingMat = makeCaseRgbMat();
    const { fanGroup: rearFan, hub: rearHub } = createSpinningFanGroup(
      0.44,
      0.14,
      9,
      fanFrameMat,
      fanBladeMat,
      rearRingMat,
    );
    rearFan.rotation.y = Math.PI / 2;
    rearFan.position.set(-2.06, 3.65, -0.08);
    this.chassisGroup.add(rearFan);
    this.caseFans.push({ hub: rearHub, rgbRingMat: rearRingMat });

    // 10. Tempered Glass Side Panel (+Z) - single-pass crisp physical reflection (no multi-pass transmission overhead)
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xcbe3ff,
      roughness: 0.05,
      metalness: 0.14,
      transparent: true,
      opacity: 0.22,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      reflectivity: 0.92,
      envMapIntensity: 1.8,
      depthWrite: false,
    });
    const glassPane = new THREE.Mesh(
      new THREE.BoxGeometry(4.26, 4.18, 0.03),
      glassMat,
    );
    glassPane.renderOrder = 10;
    this.glassPanelGroup.add(glassPane);

    // Brushed aluminum dark frame border around glass
    const borderTop = new THREE.Mesh(
      new THREE.BoxGeometry(4.32, 0.08, 0.045),
      this.chassisTrimMat,
    );
    borderTop.position.y = 2.09;
    this.glassPanelGroup.add(borderTop);

    const borderBottom = borderTop.clone();
    borderBottom.position.y = -2.09;
    this.glassPanelGroup.add(borderBottom);

    this.glassPanelGroup.position.set(0, 2.31, 1.11);
    this.chassisGroup.add(this.glassPanelGroup);
  }

  private buildSlotHitboxes() {
    SLOT_KEYS.forEach((slotId) => {
      const cfg = SLOT_MOUNTS[slotId];
      const hitGeo = new THREE.BoxGeometry(
        cfg.hitSize.x,
        cfg.hitSize.y,
        cfg.hitSize.z,
      );
      const hitMat = new THREE.MeshBasicMaterial({
        visible: false,
      });
      const hitMesh = new THREE.Mesh(hitGeo, hitMat);
      hitMesh.position.copy(cfg.basePos).add(cfg.hitOffset);
      if (cfg.rotationY) hitMesh.rotation.y = cfg.rotationY;
      hitMesh.userData.slotId = slotId;
      hitMesh.layers.set(1);
      this.scene.add(hitMesh);
      this.slotHitMeshes[slotId] = hitMesh;

      // Crisp wireframe slot indicator outline
      const edges = new THREE.EdgesGeometry(hitGeo);
      const lineMat = new THREE.LineBasicMaterial({
        color: 0x94a3b8,
        transparent: true,
        opacity: 0.22,
      });
      const outline = new THREE.LineSegments(edges, lineMat);
      outline.position.copy(hitMesh.position);
      if (cfg.rotationY) outline.rotation.y = cfg.rotationY;
      this.scene.add(outline);
      this.slotOutlines[slotId] = outline;
      this.slotHitList.push(hitMesh);
    });
  }

  public syncBuild(build: InstalledBuild) {
    this.currentBuild = build;

    for (let i = 0; i < SLOT_KEYS.length; i++) {
      const slotId = SLOT_KEYS[i];
      const desiredPart = build[slotId];
      const existing = this.installedMeshes[slotId];

      // Remove if uninstalled or replaced by another model
      if (
        existing &&
        (!desiredPart || existing.group.userData.partId !== desiredPart.id)
      ) {
        this.disposeObject3D(existing.group);
        this.scene.remove(existing.group);
        delete this.installedMeshes[slotId];
        if (slotId === 'cooler') {
          this.lastAioKey = '';
        } else if (slotId === 'monitor') {
          this.lastMonitorKey = '';
        }
      }

      // Build new 3D hardware group if newly installed
      if (desiredPart && !this.installedMeshes[slotId]) {
        const built = buildHardwareModel(
          desiredPart,
          this.maxAnisotropy,
          this.activeRgbHex,
        );
        built.group.userData.partId = desiredPart.id;
        const cfg = SLOT_MOUNTS[slotId];
        built.group.position.copy(cfg.basePos).add(cfg.installEntryOffset);
        if (cfg.rotationY) built.group.rotation.y = cfg.rotationY;
        this.scene.add(built.group);
        this.installedMeshes[slotId] = built;
        this.installAnimProgress[slotId] = 0;
      }
    }

    this.updateMonitorPortalSize();

    this.rebuildCables(build);
    this.updateSlotIndicators(build);
    this.shadowsDirty = true;
    this.requestWake(24);
  }

  public setCables(cables: CableConnections) {
    this.cableState = { ...cables };
    if (
      this.selectedPlugCableId &&
      this.cableState[this.selectedPlugCableId]
    ) {
      this.selectedPlugCableId = null;
    }
    this.rebuildCables(this.currentBuild);
    this.requestWake(6);
  }

  public setCableWiringMode(
    enabled: boolean,
    selectedPlug: CableId | null = this.selectedPlugCableId,
  ) {
    this.cableWiringMode = enabled;
    this.selectedPlugCableId = selectedPlug;
    this.rebuildCables(this.currentBuild);
    this.requestWake(6);
  }

  public setSelectedCablePlug(cableId: CableId | null) {
    this.selectedPlugCableId = cableId;
    this.rebuildCables(this.currentBuild);
    this.requestWake(6);
  }

  private getCableGeometryDef(
    cableId: CableId,
    build: InstalledBuild,
  ): {
    plugPos: THREE.Vector3;
    portPos: THREE.Vector3;
    curvePoints: THREE.Vector3[];
    radius: number;
    addGpuComb?: THREE.Vector3;
  } {
    const gpuPart = build.gpu as GpuPart | undefined;
    const plugX = gpuPart
      ? gpuPart.lengthTier === 'compact'
        ? -0.42
        : gpuPart.lengthTier === 'standard'
        ? -0.05
        : 0.25
      : -0.05;
    const plugZ = gpuPart?.lengthTier === 'flagship' ? 0.46 : 0.3;

    switch (cableId) {
      case 'psu-mains':
        return {
          plugPos: new THREE.Vector3(-2.62, 0.14, -1.35),
          portPos: new THREE.Vector3(-2.12, 0.52, -0.05),
          curvePoints: [
            new THREE.Vector3(-2.95, 0.14, -1.75),
            new THREE.Vector3(-2.78, 0.12, -1.1),
            new THREE.Vector3(-2.5, 0.28, -0.45),
            new THREE.Vector3(-2.12, 0.52, -0.05),
          ],
          radius: 0.036,
        };
      case 'atx-24pin':
        return {
          plugPos: new THREE.Vector3(0.84, 1.38, 0.15),
          portPos: new THREE.Vector3(0.44, 3.0, -0.46),
          curvePoints: [
            new THREE.Vector3(0.84, 2.95, -0.62),
            new THREE.Vector3(0.75, 2.98, -0.35),
            new THREE.Vector3(0.55, 3.0, -0.34),
            new THREE.Vector3(0.44, 3.0, -0.46),
          ],
          radius: 0.048,
        };
      case 'eps-cpu':
        return {
          plugPos: new THREE.Vector3(-1.48, 3.85, 0.12),
          portPos: new THREE.Vector3(-1.28, 4.02, -0.48),
          curvePoints: [
            new THREE.Vector3(-1.45, 4.25, -0.62),
            new THREE.Vector3(-1.42, 4.18, -0.4),
            new THREE.Vector3(-1.28, 4.02, -0.48),
          ],
          radius: 0.032,
        };
      case 'pcie-gpu':
        return {
          plugPos: new THREE.Vector3(plugX * 0.65 + 0.08, 1.24, 0.36),
          portPos: new THREE.Vector3(plugX, 2.15, plugZ),
          curvePoints: [
            new THREE.Vector3(plugX * 0.65 + 0.08, 1.05, 0.14),
            new THREE.Vector3(plugX + 0.08, 1.48, plugZ + 0.14),
            new THREE.Vector3(plugX + 0.04, 1.98, plugZ + 0.16),
            new THREE.Vector3(plugX, 2.15, plugZ),
          ],
          radius: 0.038,
          addGpuComb: new THREE.Vector3(plugX + 0.06, 1.68, plugZ + 0.15),
        };
      case 'drive-data':
        return {
          plugPos: new THREE.Vector3(-0.18, 1.68, -0.14),
          portPos: new THREE.Vector3(-0.78, 2.52, -0.42),
          curvePoints: [
            new THREE.Vector3(0.18, 1.78, -0.56),
            new THREE.Vector3(-0.12, 2.02, -0.42),
            new THREE.Vector3(-0.48, 2.34, -0.42),
            new THREE.Vector3(-0.78, 2.52, -0.42),
          ],
          radius: 0.022,
        };
      case 'displayport':
        return {
          plugPos: new THREE.Vector3(-3.65, 0.16, -0.72),
          portPos: new THREE.Vector3(-4.62, 1.35, -0.5),
          curvePoints: [
            new THREE.Vector3(-2.16, 2.02, -0.3),
            new THREE.Vector3(-2.55, 0.14, -0.82),
            new THREE.Vector3(-3.65, 0.04, -0.92),
            new THREE.Vector3(-4.62, 0.15, -0.78),
            new THREE.Vector3(-4.62, 1.35, -0.5),
          ],
          radius: 0.025,
        };
      case 'usb-keyboard':
        return {
          plugPos: new THREE.Vector3(-3.3, 0.12, 0.25),
          portPos: new THREE.Vector3(-2.15, 3.05, -0.52),
          curvePoints: [
            new THREE.Vector3(-4.15, 0.05, 0.92),
            new THREE.Vector3(-3.2, 0.05, 0.15),
            new THREE.Vector3(-2.5, 0.9, -0.55),
            new THREE.Vector3(-2.15, 3.05, -0.52),
          ],
          radius: 0.018,
        };
      case 'usb-mouse':
        return {
          plugPos: new THREE.Vector3(-2.65, 0.12, 0.45),
          portPos: new THREE.Vector3(-2.15, 2.75, -0.52),
          curvePoints: [
            new THREE.Vector3(-3.0, 0.05, 0.86),
            new THREE.Vector3(-2.55, 0.06, 0.35),
            new THREE.Vector3(-2.38, 0.85, -0.48),
            new THREE.Vector3(-2.15, 2.75, -0.52),
          ],
          radius: 0.016,
        };
      case 'lan-ethernet':
        return {
          plugPos: new THREE.Vector3(1.9, 0.12, -1.55),
          portPos: new THREE.Vector3(-2.15, 2.5, -0.55),
          curvePoints: [
            new THREE.Vector3(2.35, 0.09, -1.72),
            new THREE.Vector3(1.3, 0.05, -1.95),
            new THREE.Vector3(-0.95, 0.06, -1.75),
            new THREE.Vector3(-2.15, 2.5, -0.55),
          ],
          radius: 0.02,
        };
    }
  }

  private rebuildCables(build: InstalledBuild) {
    while (this.cablesGroup.children.length > 0) {
      const child = this.cablesGroup.children[0];
      this.disposeObject3D(child);
      this.cablesGroup.remove(child);
    }
    this.cableHitList = [];
    if (this.isTitleShowcase) return;

    for (const spec of CABLE_SPECS) {
      const slotsReady = spec.requiredSlots.every((s) => Boolean(build[s]));
      if (!slotsReady) continue;

      const def = this.getCableGeometryDef(spec.id, build);
      const isConnected = this.cableState[spec.id];
      const isSelectedPlug = this.selectedPlugCableId === spec.id;
      const isHoveredPlug =
        this.hoveredCableHit?.kind === 'plug' &&
        this.hoveredCableHit.cableId === spec.id;
      const isHoveredPort =
        this.hoveredCableHit?.kind === 'port' &&
        this.hoveredCableHit.cableId === spec.id;

      if (isConnected) {
        const curve = new THREE.CatmullRomCurve3(def.curvePoints);
        const tube = new THREE.Mesh(
          new THREE.TubeGeometry(curve, 16, def.radius, 7, false),
          this.sharedCableMat,
        );
        this.cablesGroup.add(tube);

        if (def.addGpuComb) {
          const comb = new THREE.Mesh(
            new THREE.BoxGeometry(0.11, 0.05, 0.09),
            this.sharedCombMat,
          );
          comb.position.copy(def.addGpuComb);
          this.cablesGroup.add(comb);
        }

        // Seated plug head + port hit target (clickable in Cable Mode to unplug)
        const seatedHead = new THREE.Mesh(
          new THREE.BoxGeometry(0.16, 0.14, 0.16),
          new THREE.MeshStandardMaterial({
            color: isHoveredPort ? 0xf43f5e : new THREE.Color(spec.colorHex),
            roughness: 0.4,
            metalness: 0.4,
            emissive: new THREE.Color(isHoveredPort ? '#f43f5e' : '#000000'),
            emissiveIntensity: isHoveredPort ? 0.6 : 0,
          }),
        );
        seatedHead.position.copy(def.portPos);
        this.cablesGroup.add(seatedHead);

        const portHit = new THREE.Mesh(
          new THREE.SphereGeometry(0.28, 10, 8),
          new THREE.MeshBasicMaterial({ visible: false }),
        );
        portHit.position.copy(def.portPos);
        portHit.layers.set(2);
        portHit.userData.cableHit = { kind: 'port', cableId: spec.id };
        this.cablesGroup.add(portHit);
        this.cableHitList.push(portHit);
      } else {
        // Unplugged cable: render clickable 3D dangling plug + highlighted matching port!
        const plugGroup = new THREE.Group();
        plugGroup.position.copy(def.plugPos);

        const plugMat = new THREE.MeshStandardMaterial({
          color: isSelectedPlug ? 0xf59e0b : new THREE.Color(spec.colorHex),
          roughness: 0.35,
          metalness: 0.45,
          emissive: new THREE.Color(
            isSelectedPlug ? '#f59e0b' : isHoveredPlug ? '#38bdf8' : spec.colorHex,
          ),
          emissiveIntensity: isSelectedPlug ? 0.95 : isHoveredPlug ? 0.75 : 0.35,
        });
        const plugBody = new THREE.Mesh(
          new THREE.BoxGeometry(0.19, 0.14, 0.22),
          plugMat,
        );
        plugGroup.add(plugBody);

        const pins = new THREE.Mesh(
          new THREE.BoxGeometry(0.11, 0.07, 0.08),
          new THREE.MeshStandardMaterial({
            color: 0xfacc15,
            roughness: 0.25,
            metalness: 0.9,
          }),
        );
        pins.position.set(0, 0, -0.14);
        plugGroup.add(pins);

        const plugRing = new THREE.Mesh(
          new THREE.TorusGeometry(0.22, 0.022, 8, 24),
          new THREE.MeshBasicMaterial({
            color: isSelectedPlug ? 0xf59e0b : 0xfbbf24,
            transparent: true,
            opacity: isSelectedPlug ? 0.95 : this.cableWiringMode ? 0.8 : 0.55,
          }),
        );
        plugRing.rotation.x = Math.PI / 2;
        plugGroup.add(plugRing);

        // Short trailing loose pigtail toward origin
        const originPt = def.curvePoints[0];
        const midPt = originPt.clone().lerp(def.plugPos, 0.55);
        midPt.y = Math.min(midPt.y, def.plugPos.y) - 0.04;
        const looseCurve = new THREE.CatmullRomCurve3([
          originPt,
          midPt,
          def.plugPos,
        ]);
        const looseTube = new THREE.Mesh(
          new THREE.TubeGeometry(looseCurve, 10, def.radius * 0.9, 6, false),
          this.sharedCableMat,
        );
        this.cablesGroup.add(looseTube);

        const plugHit = new THREE.Mesh(
          new THREE.SphereGeometry(0.32, 10, 8),
          new THREE.MeshBasicMaterial({ visible: false }),
        );
        plugHit.layers.set(2);
        plugHit.userData.cableHit = { kind: 'plug', cableId: spec.id };
        plugGroup.add(plugHit);
        this.cableHitList.push(plugHit);
        this.cablesGroup.add(plugGroup);

        // Matching Port Socket Target
        const portColor = isSelectedPlug
          ? 0x22d3ee
          : isHoveredPort
          ? 0x34d399
          : 0x94a3b8;
        const portRing = new THREE.Mesh(
          new THREE.TorusGeometry(
            isSelectedPlug ? 0.26 : 0.16,
            isSelectedPlug ? 0.032 : 0.02,
            8,
            24,
          ),
          new THREE.MeshBasicMaterial({
            color: portColor,
            transparent: true,
            opacity: isSelectedPlug
              ? 0.95
              : this.cableWiringMode
              ? 0.72
              : 0.35,
          }),
        );
        portRing.position.copy(def.portPos);
        this.cablesGroup.add(portRing);

        if (isSelectedPlug) {
          const portCore = new THREE.Mesh(
            new THREE.SphereGeometry(0.1, 10, 8),
            new THREE.MeshBasicMaterial({
              color: 0x22d3ee,
              transparent: true,
              opacity: 0.85,
            }),
          );
          portCore.position.copy(def.portPos);
          this.cablesGroup.add(portCore);
        }

        const portHit = new THREE.Mesh(
          new THREE.SphereGeometry(0.34, 10, 8),
          new THREE.MeshBasicMaterial({ visible: false }),
        );
        portHit.position.copy(def.portPos);
        portHit.layers.set(2);
        portHit.userData.cableHit = { kind: 'port', cableId: spec.id };
        this.cablesGroup.add(portHit);
        this.cableHitList.push(portHit);
      }
    }
  }

  public setActiveSlot(slot: SlotId | null, build?: InstalledBuild) {
    this.activeSlot = slot;
    this.updateSlotIndicators(build ?? this.currentBuild);
  }

  public updateSlotIndicators(build: InstalledBuild) {
    const heldLoosePart =
      this.heldItem?.kind === 'loose-part'
        ? HARDWARE_CATALOG.find((p) => p.id === this.heldItem?.partId)
        : undefined;

    for (let i = 0; i < SLOT_KEYS.length; i++) {
      const slotId = SLOT_KEYS[i];
      const outline = this.slotOutlines[slotId];
      if (!outline) continue;
      const mat = outline.material as THREE.LineBasicMaterial;
      const isInstalled = Boolean(build[slotId]);
      const isSelected = this.activeSlot === slotId;
      const isHovered = this.hoveredSlot === slotId;
      const isHeldTarget =
        this.navigationMode === 'freeroam' &&
        heldLoosePart?.slot === slotId;

      if (this.isTitleShowcase) {
        outline.visible = false;
        continue;
      }

      if (isHeldTarget) {
        const compat = heldLoosePart
          ? canInstallPart(build, heldLoosePart)
          : { ok: false };
        outline.visible = true;
        mat.color.set(compat.ok ? '#10b981' : '#f43f5e');
        mat.opacity = 0.92;
      } else if (isInstalled && !isSelected && !isHovered) {
        outline.visible = false;
      } else {
        outline.visible = true;
        if (isSelected) {
          mat.color.set('#f59e0b');
          mat.opacity = 0.85;
        } else if (isHovered) {
          mat.color.set('#38bdf8');
          mat.opacity = 0.72;
        } else {
          mat.color.set('#64748b');
          mat.opacity = 0.22;
        }
      }
    }
    this.requestWake(2);
  }

  public setCaseFinish(finishId: CaseFinishId) {
    const finish =
      CASE_FINISHES.find((f) => f.id === finishId) ?? CASE_FINISHES[0];
    this.chassisPrimaryMat.color.set(finish.chassisHex);
    this.chassisTrimMat.color.set(finish.trimHex);
    this.chassisShroudMat.color.set(finish.shroudHex);
    this.requestWake(2);
  }

  public setRgbPreset(presetId: RgbPresetId) {
    this.rgbPreset = presetId;
    this.activeRgbHex =
      RGB_PRESETS.find((r) => r.id === presetId)?.hex ?? '#f59e0b';
    this.requestWake(12);
  }

  public setRgbEffect(effectId: RgbEffectId) {
    this.rgbEffect = effectId;
    this.requestWake(12);
  }

  public setFanDuty(dutyPct: number) {
    this.fanDutyPct = THREE.MathUtils.clamp(dutyPct, 15, 100);
    this.requestWake(12);
  }

  public setMonitorScreenMode(mode: MonitorScreenVisualMode) {
    this.monitorScreenMode = mode;
    this.lastMonitorKey = '';
    this.requestWake(8);
  }

  public setExplodedFactor(val: number) {
    this.explodedTarget = THREE.MathUtils.clamp(val, 0, 1);
    this.shadowsDirty = true;
    this.requestWake(20);
  }

  public setGlassOpen(open: boolean) {
    this.glassOpenTarget = open;
    this.shadowsDirty = true;
    this.requestWake(24);
  }

  public setTitleShowcase(isTitle: boolean) {
    const wasTitle = this.isTitleShowcase;
    this.isTitleShowcase = isTitle;
    this.workshopItemsGroup.visible = !isTitle;
    if (isTitle) {
      this.navigationMode = 'build';
      this.controls.enabled = false;
      this.hoveredSlot = null;
      this.heldItemGroup.visible = false;
      this.placementGhostGroup.visible = false;
      this.renderer.domElement.style.cursor = 'default';
    } else {
      this.controls.enabled = this.navigationMode === 'build';
      this.renderer.domElement.style.cursor = 'grab';
      if (wasTitle) {
        this.focusCamera('setup');
      }
    }
    this.rebuildCables(this.currentBuild);
    this.updateSlotIndicators(this.currentBuild);
    this.requestWake(12);
  }

  public setWorkshopRenderPaused(paused: boolean) {
    if (this.workshopRenderPaused === paused) return;
    this.workshopRenderPaused = paused;
    if (paused) {
      this.loopRunning = false;
      cancelAnimationFrame(this.frameId);
      clearTimeout(this.frameId);
    } else {
      this.clock.getDelta();
      this.requestWake(8);
    }
  }

  public setNavigationMode(
    mode: NavigationMode,
    returnPreset: CameraPresetId = 'setup',
  ) {
    if (this.navigationMode === mode) {
      if (mode === 'build') {
        this.focusCamera(returnPreset);
      }
      return;
    }

    this.navigationMode = mode;
    this.lookPointerId = null;
    this.isCrouching = false;
    this.jumpOffsetY = 0;
    this.velY = 0;
    this.moveKeys.forward = false;
    this.moveKeys.backward = false;
    this.moveKeys.left = false;
    this.moveKeys.right = false;
    this.moveKeys.sprint = false;
    this.virtualInput.forward = 0;
    this.virtualInput.strafe = 0;

    if (mode === 'freeroam') {
      this.controls.enabled = false;
      this.camTransitioning = false;
      this.camera.getWorldDirection(_vec3A);
      this.freeRoamYaw = Math.atan2(-_vec3A.x, -_vec3A.z);
      this.freeRoamPitch = THREE.MathUtils.clamp(
        Math.asin(THREE.MathUtils.clamp(_vec3A.y, -0.99, 0.99)),
        -1.2,
        1.2,
      );
      this.camera.position.y = 3.1;
      // If camera started inside the workbench bounding box, step cleanly in front of desk
      if (
        this.camera.position.x > -9.4 &&
        this.camera.position.x < 6.2 &&
        this.camera.position.z > -3.3 &&
        this.camera.position.z < 4.2
      ) {
        this.camera.position.z = 5.4;
      }
      _eulerScratch.set(this.freeRoamPitch, this.freeRoamYaw, 0, 'YXZ');
      this.camera.quaternion.setFromEuler(_eulerScratch);
      this.renderer.domElement.style.cursor = 'crosshair';
      this.heldItemGroup.visible = Boolean(this.heldItem);
      this.updateSlotIndicators(this.currentBuild);
      this.evaluateFreeRoamInteraction(true);
    } else {
      this.camera.up.set(0, 1, 0);
      this.controls.enabled = !this.isTitleShowcase;
      this.heldItemGroup.visible = false;
      this.placementGhostGroup.visible = false;
      this.renderer.domElement.style.cursor = 'grab';
      this.updateSlotIndicators(this.currentBuild);
      this.focusCamera(returnPreset);
    }
    this.requestWake(24);
  }

  public triggerJump() {
    if (this.navigationMode !== 'freeroam') return;
    if (this.jumpOffsetY <= 0.02) {
      this.isCrouching = false;
      this.velY = 9.8;
      this.jumpOffsetY = 0.04;
      this.evaluateFreeRoamInteraction(true);
      this.requestWake(20);
    }
  }

  public toggleCrouch() {
    if (this.navigationMode !== 'freeroam') return;
    this.isCrouching = !this.isCrouching;
    this.evaluateFreeRoamInteraction(true);
    this.requestWake(12);
  }

  public rotateHeldItem() {
    if (this.navigationMode !== 'freeroam' || !this.heldItem) return;
    this.heldRotationY = (this.heldRotationY + Math.PI / 4) % (Math.PI * 2);
    this.evaluateFreeRoamInteraction(true);
    this.requestWake(6);
  }

  public syncWorkshopItems(
    items: WorkshopItemRecord[],
    held: WorkshopItemRecord | null,
  ) {
    this.workshopItems = items;
    const desiredIds = new Set(items.map((i) => i.id));

    // Remove stale item meshes
    for (const [id, grp] of this.workshopItemGroups.entries()) {
      if (!desiredIds.has(id)) {
        this.disposeObject3D(grp);
        this.workshopItemsGroup.remove(grp);
        this.workshopItemGroups.delete(id);
      }
    }

    this.workshopItemHitList = [];

    for (const item of items) {
      const part = HARDWARE_CATALOG.find((p) => p.id === item.partId);
      if (!part) continue;

      let grp = this.workshopItemGroups.get(item.id);
      const itemSig = `${item.kind}_${item.partId}`;
      if (grp && grp.userData.itemSig !== itemSig) {
        this.disposeObject3D(grp);
        this.workshopItemsGroup.remove(grp);
        grp = undefined;
      }

      if (!grp) {
        grp = new THREE.Group();
        grp.userData.itemSig = itemSig;
        grp.userData.itemId = item.id;

        if (item.kind === 'loose-part') {
          const built = buildHardwareModel(
            part,
            this.maxAnisotropy,
            this.activeRgbHex,
          );
          built.group.position.y = getLoosePartBaseOffsetY(part);
          if (part.slot === 'motherboard' || part.slot === 'ssd') {
            built.group.rotation.x = -Math.PI / 2;
            built.group.position.y = 0.08;
          }
          grp.add(built.group);

          const [bw, bh, bd] = getBoxDimensionsForPart(part);
          const hit = new THREE.Mesh(
            new THREE.BoxGeometry(
              Math.max(0.55, bw * 0.9),
              Math.max(0.45, bh * 0.85),
              Math.max(0.55, bd * 0.9),
            ),
            new THREE.MeshBasicMaterial({ visible: false }),
          );
          hit.position.y = Math.max(0.22, bh * 0.42);
          hit.userData.workshopItemId = item.id;
          grp.add(hit);
        } else {
          const boxMesh = buildDeliveryBoxMesh(
            part,
            item.kind === 'box-sealed',
            this.maxAnisotropy,
          );
          grp.add(boxMesh);

          const [bw, bh, bd] = getBoxDimensionsForPart(part);
          const hit = new THREE.Mesh(
            new THREE.BoxGeometry(bw + 0.08, bh + 0.08, bd + 0.08),
            new THREE.MeshBasicMaterial({ visible: false }),
          );
          hit.position.y = bh / 2;
          hit.userData.workshopItemId = item.id;
          grp.add(hit);
        }

        this.workshopItemsGroup.add(grp);
        this.workshopItemGroups.set(item.id, grp);
      }

      grp.position.set(item.position[0], item.position[1], item.position[2]);
      grp.rotation.set(0, item.rotationY, 0);

      const hitChild = grp.children.find(
        (c) => c instanceof THREE.Mesh && c.userData.workshopItemId,
      ) as THREE.Mesh | undefined;
      if (hitChild) {
        this.workshopItemHitList.push(hitChild);
      }
    }

    // Sync held viewmodel group
    const prevHeldSig = this.heldItem
      ? `${this.heldItem.id}_${this.heldItem.kind}`
      : '';
    const nextHeldSig = held ? `${held.id}_${held.kind}` : '';
    this.heldItem = held;

    if (prevHeldSig !== nextHeldSig) {
      while (this.heldItemGroup.children.length > 0) {
        const c = this.heldItemGroup.children[0];
        this.disposeObject3D(c);
        this.heldItemGroup.remove(c);
      }

      if (held) {
        const part = HARDWARE_CATALOG.find((p) => p.id === held.partId);
        if (part) {
          this.heldRotationY = held.rotationY;
          if (held.kind === 'loose-part') {
            const built = buildHardwareModel(
              part,
              this.maxAnisotropy,
              this.activeRgbHex,
            );
            built.group.scale.setScalar(0.55);
            this.heldItemGroup.add(built.group);
          } else {
            const boxMesh = buildDeliveryBoxMesh(
              part,
              held.kind === 'box-sealed',
              this.maxAnisotropy,
            );
            boxMesh.scale.setScalar(0.55);
            const [, bh] = getBoxDimensionsForPart(part);
            boxMesh.position.y = -(bh * 0.55) / 2;
            this.heldItemGroup.add(boxMesh);
          }
        }
      }
    }

    this.heldItemGroup.visible =
      this.navigationMode === 'freeroam' &&
      !this.isTitleShowcase &&
      Boolean(held);

    this.updateSlotIndicators(this.currentBuild);
    this.evaluateFreeRoamInteraction(true);
    this.shadowsDirty = true;
    this.requestWake(6);
  }

  public toggleWorkshopDoor() {
    this.doorOpenTarget = !this.doorOpenTarget;
    this.evaluateFreeRoamInteraction(true);
    this.requestWake(28);
  }

  public performPickUp() {
    if (this.navigationMode !== 'freeroam') return;
    this.evaluateFreeRoamInteraction(true);
    if (!this.heldItem) {
      if (this.resolvedInteraction.targetItemId) {
        this.callbacks.onFreeRoamPickUpItem?.(
          this.resolvedInteraction.targetItemId,
        );
        return;
      }
      if (this.resolvedInteraction.targetInstalledSlot) {
        this.callbacks.onFreeRoamPickUpInstalled?.(
          this.resolvedInteraction.targetInstalledSlot,
        );
        return;
      }
    }
    if (this.resolvedInteraction.targetDoor) {
      this.toggleWorkshopDoor();
    }
  }

  public performDrop() {
    if (this.navigationMode !== 'freeroam' || !this.heldItem) return;
    this.evaluateFreeRoamInteraction(true);
    const { dropMode, dropSlot, dropPos } = this.resolvedInteraction;
    if (dropMode === 'install' && dropSlot) {
      this.callbacks.onFreeRoamInstallHeld?.(dropSlot);
    } else if (dropMode === 'trash') {
      this.callbacks.onFreeRoamTrashHeld?.();
    } else if (dropMode === 'sell') {
      this.callbacks.onFreeRoamSellHeld?.();
    } else if (dropMode === 'world') {
      this.callbacks.onFreeRoamDropAt?.(dropPos, this.heldRotationY);
    }
  }

  public performOpen() {
    if (this.navigationMode !== 'freeroam') return;
    this.evaluateFreeRoamInteraction(true);
    if (this.heldItem?.kind === 'box-sealed') {
      const dropPos: [number, number, number] =
        this.resolvedInteraction.dropMode === 'world'
          ? this.resolvedInteraction.dropPos
          : [
              this.camera.position.x - Math.sin(this.freeRoamYaw) * 1.6,
              WORKSHOP_FLOOR_Y,
              this.camera.position.z - Math.cos(this.freeRoamYaw) * 1.6,
            ];
      this.callbacks.onFreeRoamOpenBox?.(
        null,
        dropPos,
        this.heldRotationY,
      );
      return;
    }

    if (!this.heldItem && this.resolvedInteraction.targetOpenBoxId) {
      const target = this.workshopItems.find(
        (i) => i.id === this.resolvedInteraction.targetOpenBoxId,
      );
      if (target) {
        this.callbacks.onFreeRoamOpenBox?.(
          target.id,
          target.position,
          target.rotationY,
        );
      }
    }
  }

  private evaluateFreeRoamInteraction(forceEmit = false) {
    if (this.navigationMode !== 'freeroam' || this.isTitleShowcase) {
      if (this.placementGhostGroup.visible) {
        this.placementGhostGroup.visible = false;
      }
      return;
    }

    const now = performance.now();
    if (!forceEmit && now - this.lastActionEvalTs < 75) return;
    this.lastActionEvalTs = now;

    this.freeRoamRaycaster.setFromCamera(this.centerNdc, this.camera);
    this.freeRoamRaycaster.far = 11.5;

    let targetItemId: string | null = null;
    let targetInstalledSlot: SlotId | null = null;
    let targetOpenBoxId: string | null = null;
    let targetDoor = false;
    let dropMode: 'world' | 'install' | 'trash' | 'sell' | null = null;
    let dropSlot: SlotId | null = null;
    let dropPos: [number, number, number] = [0, WORKSHOP_FLOOR_Y, 0];
    let dropSize: [number, number, number] = [1, 0.5, 1];
    let ghostValid = false;
    let targetPrompt: string | null = null;
    let pickUpLabel = 'Pick Up';
    let dropLabel = 'Drop';
    let openLabel = 'Open Box';
    const doorLabel = this.doorOpenTarget ? 'Close Door' : 'Open Door';

    const doorHits = this.doorHitMesh
      ? this.freeRoamRaycaster.intersectObject(this.doorHitMesh, false)
      : [];
    if (doorHits.length > 0 && doorHits[0].distance <= 11.0) {
      targetDoor = true;
    }

    const heldPart = this.heldItem
      ? HARDWARE_CATALOG.find((p) => p.id === this.heldItem?.partId)
      : undefined;

    if (!this.heldItem) {
      this.placementGhostGroup.visible = false;

      // 1. Check workshop boxes / loose parts
      const itemHits = this.freeRoamRaycaster.intersectObjects(
        this.workshopItemHitList,
        false,
      );
      if (itemHits.length > 0) {
        const hitId = itemHits[0].object.userData.workshopItemId as string;
        const item = this.workshopItems.find((i) => i.id === hitId);
        const part = item
          ? HARDWARE_CATALOG.find((p) => p.id === item.partId)
          : undefined;
        if (item && part) {
          targetItemId = item.id;
          if (item.kind === 'box-sealed') {
            targetPrompt = `Sealed Box: ${part.brand} ${part.name}`;
            pickUpLabel = 'Carry Box';
            targetOpenBoxId = item.id;
            openLabel = 'Open Box';
          } else if (item.kind === 'box-empty') {
            targetPrompt = `Empty Box (${part.name})`;
            pickUpLabel = 'Grab Empty Box';
          } else {
            targetPrompt = `Loose Part: ${part.brand} ${part.name}`;
            pickUpLabel = 'Grab Part';
          }
        }
      } else {
        // 2. Check installed PC parts or desk phone dock in Free Roam
        const slotHits = this.freeRoamRaycaster.intersectObjects(
          this.slotHitList,
          false,
        );
        if (slotHits.length > 0) {
          if (slotHits[0].object.userData.isDeskPhone) {
            targetPrompt = 'Galaxy S26 Ultra Dock (Click in Build Mode to Open)';
          } else {
            const slotId = slotHits[0].object.userData.slotId as SlotId;
            const part = slotId ? this.currentBuild[slotId] : undefined;
            if (part) {
              targetInstalledSlot = slotId;
              targetPrompt = `PC Installed: ${part.brand} ${part.name}`;
              pickUpLabel = `Remove ${part.slot.toUpperCase()}`;
            }
          }
        }
      }

      if (!targetPrompt && targetDoor) {
        targetPrompt = this.doorOpenTarget
          ? 'Shop Door (Open) — Walk Out to Town & Park'
          : 'Shop Door (Closed) — Press E or Tap Open Door';
      }
    } else if (heldPart) {
      // Holding an item! Check Trash Bin, Buyback Tray, PC Slot (if loose-part), or Stack / Surface
      const boxDims = getBoxDimensionsForPart(heldPart);
      dropSize =
        this.heldItem.kind === 'loose-part'
          ? [
              Math.max(0.45, boxDims[0] * 0.72),
              Math.max(0.28, boxDims[1] * 0.65),
              Math.max(0.45, boxDims[2] * 0.72),
            ]
          : boxDims;

      // Priority A: Empty Box near Trash Bin
      const trashHit = this.freeRoamRaycaster.intersectObjects(
        this.surfaceHitList.filter((m) => m.userData.surfaceKind === 'trash'),
        false,
      );
      if (this.heldItem.kind === 'box-empty' && trashHit.length > 0) {
        dropMode = 'trash';
        dropLabel = 'Trash Box';
        targetPrompt = 'Workshop Trash Bin — Discard Empty Box';
        ghostValid = false;
      } else if (this.heldItem.kind === 'loose-part') {
        // Priority B: Buyback Sell Tray on Cart
        const buybackHit = this.freeRoamRaycaster.intersectObjects(
          this.surfaceHitList.filter(
            (m) => m.userData.surfaceKind === 'buyback',
          ),
          false,
        );
        if (buybackHit.length > 0) {
          const sellVal = Math.round(heldPart.price * 0.75);
          dropMode = 'sell';
          dropLabel = `Sell +$${sellVal}`;
          targetPrompt = `Buyback Tray — Sell ${heldPart.name} for $${sellVal}`;
          ghostValid = false;
        } else {
          // Priority C: Matching PC Slot!
          const slotHits = this.freeRoamRaycaster.intersectObjects(
            this.slotHitList,
            false,
          );
          const matchedHit = slotHits.find(
            (h) => h.object.userData.slotId === heldPart.slot,
          );
          if (matchedHit) {
            const compat = canInstallPart(this.currentBuild, heldPart);
            if (compat.ok) {
              dropMode = 'install';
              dropSlot = heldPart.slot;
              dropLabel = `Install ${heldPart.slot.toUpperCase()}`;
              targetPrompt = `Highlighted PC Slot Ready — Install ${heldPart.name}`;
            } else {
              targetPrompt = compat.reason ?? 'Required parent part missing';
            }
          }
        }
      }

      // Priority D: Stack on another workshop box OR place on floor/desk/shelves
      if (!dropMode) {
        const stackHits = this.freeRoamRaycaster.intersectObjects(
          this.workshopItemHitList,
          false,
        );
        const topBoxHit = stackHits.find((h) => {
          const item = this.workshopItems.find(
            (i) => i.id === h.object.userData.workshopItemId,
          );
          return item && (item.kind === 'box-sealed' || item.kind === 'box-empty');
        });

        if (topBoxHit) {
          const baseItem = this.workshopItems.find(
            (i) => i.id === topBoxHit.object.userData.workshopItemId,
          )!;
          const basePart = HARDWARE_CATALOG.find(
            (p) => p.id === baseItem.partId,
          );
          const baseDims = basePart
            ? getBoxDimensionsForPart(basePart)
            : [1, 0.5, 1];
          dropMode = 'world';
          dropPos = [
            baseItem.position[0],
            Number((baseItem.position[1] + baseDims[1]).toFixed(3)),
            baseItem.position[2],
          ];
          dropLabel = 'Stack Here';
          ghostValid = true;
          targetPrompt = targetPrompt ?? `Stack on ${basePart?.name ?? 'Box'}`;
        } else {
          const surfHits = this.freeRoamRaycaster.intersectObjects(
            this.surfaceHitList.filter(
              (m) =>
                m.userData.surfaceKind !== 'trash' &&
                m.userData.surfaceKind !== 'buyback',
            ),
            false,
          );
          if (surfHits.length > 0) {
            const pt = surfHits[0].point;
            const kind = surfHits[0].object.userData.surfaceKind as string;
            const surfName = surfHits[0].object.userData.surfaceName as string;
            const placingOutdoors = pt.z > 16.8 || pt.x < -16.8 || pt.x > 13.8;
            dropMode = 'world';
            dropPos = [
              Number(
                THREE.MathUtils.clamp(
                  pt.x,
                  placingOutdoors ? -133.0 : -14.8,
                  placingOutdoors ? 133.0 : 11.8,
                ).toFixed(3),
              ),
              Number(pt.y.toFixed(3)),
              Number(
                THREE.MathUtils.clamp(
                  pt.z,
                  placingOutdoors ? -10.5 : -6.2,
                  placingOutdoors ? 222.0 : 14.8,
                ).toFixed(3),
              ),
            ];
            dropLabel =
              kind === 'shelf'
                ? 'Place on Shelf'
                : kind === 'desk'
                ? 'Place on Desk'
                : 'Drop Here';
            ghostValid = true;
            targetPrompt = targetPrompt ?? surfName;
          }
        }
      }

      if (this.heldItem.kind === 'box-sealed') {
        openLabel = 'Unbox Part';
      }

      if (ghostValid) {
        this.placementGhostGroup.visible = true;
        this.placementGhostGroup.position.set(
          dropPos[0],
          dropPos[1] + dropSize[1] / 2,
          dropPos[2],
        );
        this.placementGhostGroup.rotation.set(0, this.heldRotationY, 0);
        this.placementGhostGroup.scale.set(
          dropSize[0],
          dropSize[1],
          dropSize[2],
        );
      } else {
        this.placementGhostGroup.visible = false;
      }
    }

    this.resolvedInteraction = {
      targetItemId,
      targetInstalledSlot,
      targetOpenBoxId,
      targetDoor,
      dropMode,
      dropSlot,
      dropPos,
      dropSize,
      ghostValid,
    };

    const nextAction: FreeRoamActionState = {
      holdingKind: this.heldItem?.kind ?? null,
      holdingPartId: this.heldItem?.partId ?? null,
      holdingLabel: heldPart
        ? `${
            this.heldItem?.kind === 'box-sealed'
              ? 'Sealed Box: '
              : this.heldItem?.kind === 'box-empty'
              ? 'Empty Box: '
              : 'Part: '
          }${heldPart.name}`
        : null,
      targetPrompt,
      canPickUp: Boolean(targetItemId || targetInstalledSlot),
      pickUpLabel,
      canDrop: Boolean(this.heldItem && dropMode),
      dropLabel,
      canOpen: Boolean(
        this.heldItem?.kind === 'box-sealed' || targetOpenBoxId,
      ),
      openLabel,
      canToggleDoor: targetDoor,
      doorLabel,
      isOutdoors:
        this.camera.position.z > 16.8 ||
        this.camera.position.x < -16.8 ||
        this.camera.position.x > 13.8,
      canRotate: Boolean(this.heldItem),
      canJump: true,
      canCrouch: true,
      isCrouching: this.isCrouching,
    };

    const sig = JSON.stringify(nextAction);
    if (forceEmit || sig !== this.lastActionSig) {
      this.lastActionSig = sig;
      this.currentFreeRoamAction = nextAction;
      this.callbacks.onFreeRoamActionChange?.(nextAction);
    }
  }

  public setFreeRoamInput(forward: number, strafe: number) {
    this.virtualInput.forward = THREE.MathUtils.clamp(forward, -1, 1);
    this.virtualInput.strafe = THREE.MathUtils.clamp(strafe, -1, 1);
    if (forward !== 0 || strafe !== 0) {
      this.requestWake(6);
    }
  }

  public setPowerState(
    poweredOn: boolean,
    stressLoad = 0,
    tempC = 36,
    fps = 144,
    screenMode?: MonitorScreenVisualMode,
  ) {
    this.poweredOn = poweredOn;
    this.stressLoad = stressLoad;
    this.simTempC = tempC;
    this.simFps = fps;
    if (screenMode !== undefined) {
      this.monitorScreenMode = screenMode;
    }
    this.requestWake(30);
  }

  public getMonitorPortalElement(): HTMLDivElement {
    return this.monitorPortalEl;
  }

  public captureCanvasDataUrl(): string {
    try {
      this.renderer.render(this.scene, this.camera);
      return this.renderer.domElement.toDataURL('image/jpeg', 0.88);
    } catch {
      return '';
    }
  }

  public setMonitorOverlayActive(active: boolean) {
    this.monitorOverlayActive = active;
    if (!active) {
      this.monitorCssObj.visible = false;
      this.monitorPortalEl.style.display = 'none';
    }
    this.requestWake(6);
  }

  public setDeskPhoneAppearance(finish: PhoneFinishId, wallpaper: string) {
    if (!this.deskPhoneModel) return;
    this.deskPhoneModel.setFinish(finish);
    this.deskPhoneModel.setWallpaperVariant(
      wallpaper === 's26-obsidian' || wallpaper === 'obsidian'
        ? 'obsidian'
        : 'violet',
    );
    this.requestWake(4);
  }

  public setMonitorUiScale(scale: 'normal' | 'large' | 'xlarge') {
    if (this.monitorUiScale === scale) return;
    this.monitorUiScale = scale;
    this.monitorPortalEl.dataset.uiScale = scale;
    this.updateMonitorPortalSize();
    this.requestWake(6);
  }

  private updateMonitorPortalSize() {
    const monPart =
      this.currentBuild.monitor?.slot === 'monitor'
        ? (this.currentBuild.monitor as MonitorPart)
        : undefined;
    const ultrawide = Boolean(monPart?.ultrawide);
    const screenW = ultrawide ? 3.15 : 2.38;
    const screenH = ultrawide ? 1.34 : 1.38;
    let pixW: number;
    if (this.monitorUiScale === 'normal') {
      pixW = ultrawide ? 900 : 720;
    } else if (this.monitorUiScale === 'xlarge') {
      pixW = ultrawide ? 528 : 416;
    } else {
      pixW = ultrawide ? 632 : 496;
    }
    const pixH = Math.round(pixW * (screenH / screenW));
    this.monitorPortalEl.style.width = `${pixW}px`;
    this.monitorPortalEl.style.height = `${pixH}px`;
    const scale = screenW / pixW;
    this.monitorCssObj.scale.set(scale, scale, scale);
  }

  public focusCamera(preset: CameraPresetId) {
    if (preset === 'monitor') {
      const monPart =
        this.currentBuild.monitor?.slot === 'monitor'
          ? (this.currentBuild.monitor as MonitorPart)
          : undefined;
      const screenW = monPart?.ultrawide ? 3.15 : 2.38;
      const screenH = monPart?.ultrawide ? 1.34 : 1.38;
      const vFovRad = THREE.MathUtils.degToRad(this.camera.fov);
      const tanHalfV = Math.tan(vFovRad / 2);
      const tanHalfH = tanHalfV * Math.max(0.75, this.camera.aspect);
      // Leave ~14% headroom above the monitor for the top HUD bar, while filling ~78% of screen height
      const distV = screenH / 2 / (tanHalfV * 0.78);
      const distH = (screenW * 1.05) / 2 / (tanHalfH * 0.94);
      const dist = Math.max(distV, distH, 1.72);
      const rotY = SLOT_MOUNTS.monitor.rotationY ?? 0.22;
      const sinY = Math.sin(rotY);
      const cosY = Math.cos(rotY);
      const cx = SLOT_MOUNTS.monitor.basePos.x + 0.0365 * sinY;
      // Offset target slightly above screen center (1.63) so the top bezel clears top HUD controls
      const cy = 1.63 + 0.095;
      const cz = SLOT_MOUNTS.monitor.basePos.z + 0.0365 * cosY;
      this.camGoalTarget.set(cx, cy, cz);
      // Level perpendicular camera avoids perspective keystone distortion on touch targets
      this.camGoalPos.set(cx + dist * sinY, cy, cz + dist * cosY);
      this.camTransitioning = true;
      this.requestWake(30);
      return;
    }

    const goal = CAMERA_TARGETS[preset];
    this.camGoalPos.copy(goal.pos);
    this.camGoalTarget.copy(goal.target);
    this.camTransitioning = true;
    this.requestWake(30);
  }

  public syncPartColors(part: AnyHardwarePart) {
    void part;
  }

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);
    }
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    const canvas = this.renderer.domElement;
    canvas.addEventListener('pointermove', this.handlePointerMove);
    canvas.addEventListener('pointerleave', this.handlePointerLeave);
    canvas.addEventListener('pointerdown', this.handlePointerDown);
    canvas.addEventListener('pointerup', this.handlePointerUp);
    canvas.addEventListener('pointercancel', this.handlePointerUp);
    canvas.addEventListener('webglcontextlost', this.handleContextLost);
  }

  private handleWindowBlur = () => {
    this.moveKeys.forward = false;
    this.moveKeys.backward = false;
    this.moveKeys.left = false;
    this.moveKeys.right = false;
    this.moveKeys.sprint = false;
    this.virtualInput.forward = 0;
    this.virtualInput.strafe = 0;
    this.lookPointerId = null;
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    if (this.navigationMode !== 'freeroam' || this.isTitleShowcase) return;
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    let handled = true;
    switch (e.code) {
      case 'KeyW':
      case 'ArrowUp':
        this.moveKeys.forward = true;
        break;
      case 'KeyS':
      case 'ArrowDown':
        this.moveKeys.backward = true;
        break;
      case 'KeyA':
      case 'ArrowLeft':
        this.moveKeys.left = true;
        break;
      case 'KeyD':
      case 'ArrowRight':
        this.moveKeys.right = true;
        break;
      case 'ShiftLeft':
      case 'ShiftRight':
        this.moveKeys.sprint = true;
        break;
      case 'Space':
        this.triggerJump();
        break;
      case 'KeyC':
        this.toggleCrouch();
        break;
      case 'KeyR':
        this.rotateHeldItem();
        break;
      case 'KeyE':
        if (this.resolvedInteraction.targetDoor && !this.resolvedInteraction.targetItemId && !this.resolvedInteraction.targetInstalledSlot && this.resolvedInteraction.dropMode !== 'install') {
          this.toggleWorkshopDoor();
        } else if (this.heldItem && this.resolvedInteraction.dropMode === 'install') {
          this.performDrop();
        } else {
          this.performPickUp();
        }
        break;
      case 'KeyG':
      case 'KeyQ':
        this.performDrop();
        break;
      case 'KeyO':
      case 'KeyU':
        this.performOpen();
        break;
      default:
        handled = false;
    }
    if (handled) {
      e.preventDefault();
      this.requestWake(6);
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    switch (e.code) {
      case 'KeyW':
      case 'ArrowUp':
        this.moveKeys.forward = false;
        break;
      case 'KeyS':
      case 'ArrowDown':
        this.moveKeys.backward = false;
        break;
      case 'KeyA':
      case 'ArrowLeft':
        this.moveKeys.left = false;
        break;
      case 'KeyD':
      case 'ArrowRight':
        this.moveKeys.right = false;
        break;
      case 'ShiftLeft':
      case 'ShiftRight':
        this.moveKeys.sprint = false;
        break;
    }
  };

  private handleVisibilityChange = () => {
    if (document.hidden) {
      this.handleWindowBlur();
      this.loopRunning = false;
      cancelAnimationFrame(this.frameId);
      clearTimeout(this.frameId);
    } else {
      this.requestWake(6);
    }
  };

  private handleContextLost = (e: Event) => {
    e.preventDefault();
  };

  private handleResize = () => {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    if (width <= 0 || height <= 0) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.cssRenderer.setSize(width, height);
    this.requestWake(2);
  };

  private updatePointerNdc(e: PointerEvent) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private handlePointerMove = (e: PointerEvent) => {
    if (this.isTitleShowcase) return;

    if (this.navigationMode === 'freeroam') {
      if (this.lookPointerId === e.pointerId) {
        const dx = e.clientX - this.freeRoamLastPointer.x;
        const dy = e.clientY - this.freeRoamLastPointer.y;
        this.freeRoamLastPointer.x = e.clientX;
        this.freeRoamLastPointer.y = e.clientY;
        const sens = e.pointerType === 'touch' ? 0.0056 : 0.0042;
        this.freeRoamYaw -= dx * sens;
        this.freeRoamPitch = THREE.MathUtils.clamp(
          this.freeRoamPitch - dy * sens,
          -1.25,
          1.25,
        );
        this.requestWake(6);
      }
      return;
    }

    const now = performance.now();
    if (now - this.lastPointerMoveTs < 55) return;
    this.lastPointerMoveTs = now;

    this.updatePointerNdc(e);
    this.cableRaycaster.setFromCamera(this.pointerNdc, this.camera);
    const cableHits = this.cableRaycaster.intersectObjects(
      this.cableHitList,
      false,
    );
    const nextCableHit =
      cableHits.length > 0
        ? (cableHits[0].object.userData.cableHit as {
            kind: 'plug' | 'port';
            cableId: CableId;
          })
        : null;
    const prevCableSig = this.hoveredCableHit
      ? `${this.hoveredCableHit.kind}_${this.hoveredCableHit.cableId}`
      : '';
    const nextCableSig = nextCableHit
      ? `${nextCableHit.kind}_${nextCableHit.cableId}`
      : '';
    if (prevCableSig !== nextCableSig) {
      this.hoveredCableHit = nextCableHit;
      this.rebuildCables(this.currentBuild);
    }

    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.slotHitList, false);

    const hitIsPhone = Boolean(
      !nextCableHit && hits.length > 0 && hits[0].object.userData.isDeskPhone,
    );
    const nextSlot =
      !nextCableHit && hits.length > 0 && !hitIsPhone
        ? (hits[0].object.userData.slotId as SlotId)
        : null;
    this.renderer.domElement.style.cursor =
      nextCableHit || nextSlot || hitIsPhone ? 'pointer' : 'grab';
    if (nextSlot !== this.hoveredSlot) {
      this.hoveredSlot = nextSlot;
      this.updateSlotIndicators(this.currentBuild);
      this.callbacks.onHoverSlot(nextSlot);
    }
  };

  private handlePointerLeave = (e: PointerEvent) => {
    if (this.lookPointerId === e.pointerId) {
      this.lookPointerId = null;
    }
    if (this.hoveredCableHit !== null) {
      this.hoveredCableHit = null;
      this.rebuildCables(this.currentBuild);
    }
    if (this.hoveredSlot !== null) {
      this.hoveredSlot = null;
      this.renderer.domElement.style.cursor = this.isTitleShowcase
        ? 'default'
        : 'grab';
      this.updateSlotIndicators(this.currentBuild);
      this.callbacks.onHoverSlot(null);
    }
  };

  private handlePointerDown = (e: PointerEvent) => {
    this.pointerDownPos.x = e.clientX;
    this.pointerDownPos.y = e.clientY;
    if (this.navigationMode === 'freeroam' && !this.isTitleShowcase) {
      if (this.lookPointerId === null) {
        this.lookPointerId = e.pointerId;
        this.freeRoamLastPointer.x = e.clientX;
        this.freeRoamLastPointer.y = e.clientY;
        this.renderer.domElement.style.cursor = 'grabbing';
        try {
          this.renderer.domElement.setPointerCapture(e.pointerId);
        } catch {
          // Ignore pointer capture errors
        }
      }
    }
  };

  private handlePointerUp = (e: PointerEvent) => {
    if (this.navigationMode === 'freeroam') {
      if (this.lookPointerId === e.pointerId) {
        this.lookPointerId = null;
        this.renderer.domElement.style.cursor = 'grab';
        try {
          if (this.renderer.domElement.hasPointerCapture(e.pointerId)) {
            this.renderer.domElement.releasePointerCapture(e.pointerId);
          }
        } catch {
          // Ignore
        }
      }
      return;
    }
    if (this.isTitleShowcase) return;
    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    if (dx * dx + dy * dy > 36) return;

    this.updatePointerNdc(e);
    this.cableRaycaster.setFromCamera(this.pointerNdc, this.camera);
    const cableHits = this.cableRaycaster.intersectObjects(
      this.cableHitList,
      false,
    );
    if (cableHits.length > 0) {
      const hit = cableHits[0].object.userData.cableHit as {
        kind: 'plug' | 'port';
        cableId: CableId;
      };
      if (hit.kind === 'plug') {
        const nextSel =
          this.selectedPlugCableId === hit.cableId ? null : hit.cableId;
        this.selectedPlugCableId = nextSel;
        this.rebuildCables(this.currentBuild);
        this.callbacks.onSelectCablePlug?.(nextSel);
        this.requestWake(6);
        return;
      }
      if (hit.kind === 'port') {
        if (!this.cableState[hit.cableId]) {
          if (this.selectedPlugCableId === hit.cableId) {
            this.selectedPlugCableId = null;
            this.callbacks.onConnectCable?.(hit.cableId);
            return;
          }
        } else if (this.cableWiringMode) {
          this.callbacks.onDisconnectCable?.(hit.cableId);
          return;
        }
      }
    }

    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.slotHitList, false);

    if (hits.length > 0) {
      if (hits[0].object.userData.isDeskPhone) {
        this.callbacks.onOpenPhone?.();
        return;
      }
      const slotId = hits[0].object.userData.slotId as SlotId;
      this.callbacks.onSelectSlot(slotId);
    }
  };

  private tick = () => {
    if (this.disposed || document.hidden || this.workshopRenderPaused) {
      this.loopRunning = false;
      return;
    }

    const frameStart = performance.now();
    const rawDt = this.clock.getDelta();
    const dt = Math.min(rawDt, 0.05);
    const elapsed = this.clock.elapsedTime;
    let needsMoreFrames = false;

    // 1. Camera controller: Title Showcase vs Free Roam Walk vs Build Orbit
    if (this.isTitleShowcase) {
      const angle = 0.14 + Math.sin(elapsed * 0.24) * 0.24;
      _vec3A.set(Math.sin(angle) * 9.8 - 1.35, 2.85, Math.cos(angle) * 9.8);
      this.camera.position.lerp(_vec3A, 1 - Math.exp(-3 * dt));
      this.controls.target.set(-2.65, 1.72, 0.15);
      this.camera.lookAt(this.controls.target);
      needsMoreFrames = true;
    } else if (this.navigationMode === 'freeroam') {
      _eulerScratch.set(this.freeRoamPitch, this.freeRoamYaw, 0, 'YXZ');
      this.camera.quaternion.setFromEuler(_eulerScratch);

      const fwdInput =
        (this.moveKeys.forward ? 1 : 0) -
        (this.moveKeys.backward ? 1 : 0) +
        this.virtualInput.forward;
      const strafeInput =
        (this.moveKeys.right ? 1 : 0) -
        (this.moveKeys.left ? 1 : 0) +
        this.virtualInput.strafe;

      const isCurrentlyOutdoors =
        this.camera.position.z > 16.8 ||
        this.camera.position.x < -16.8 ||
        this.camera.position.x > 13.8;

      if (Math.abs(fwdInput) > 0.01 || Math.abs(strafeInput) > 0.01) {
        const speedMul = this.isCrouching
          ? 0.58
          : this.moveKeys.sprint
          ? 1.6
          : 1.0;
        const baseSpeed = isCurrentlyOutdoors ? 17.5 : 7.8;
        const speed = baseSpeed * speedMul * dt;
        const sinY = Math.sin(this.freeRoamYaw);
        const cosY = Math.cos(this.freeRoamYaw);
        _vec3B.set(
          -sinY * fwdInput + cosY * strafeInput,
          0,
          -cosY * fwdInput - sinY * strafeInput,
        );
        const mag = _vec3B.length();
        if (mag > 1) _vec3B.divideScalar(mag);
        let nx = this.camera.position.x + _vec3B.x * speed;
        let nz = this.camera.position.z + _vec3B.z * speed;

        // Solid workshop & outdoor Town/Park boundary walls + enlarged doorway portal
        const wasOutdoors = isCurrentlyOutdoors;
        const inDoorwayX = nx >= 4.75 && nx <= 8.25;
        const doorPassable = this.doorOpenFactor > 0.65 && inDoorwayX;

        if (!wasOutdoors) {
          nx = THREE.MathUtils.clamp(nx, -15.35, 12.35);
          nz = doorPassable
            ? Math.max(-6.55, nz)
            : THREE.MathUtils.clamp(nz, -6.55, 16.25);
        } else {
          nx = THREE.MathUtils.clamp(nx, -135.0, 135.0);
          nz = THREE.MathUtils.clamp(nz, -12.0, 224.0);
          if (!doorPassable && nx > 4.2 && nx < 8.8 && nz > 15.8 && nz < 17.55) {
            nz = 17.55;
          }
        }

        if (
          doorPassable &&
          ((!wasOutdoors && nz > 16.25) || (wasOutdoors && nx > 4.2 && nx < 8.8 && nz < 17.55 && nz > 16.0))
        ) {
          nx = THREE.MathUtils.clamp(nx, 4.75, 8.25);
        }

        // Solid obstacles: Workshop interior OR Outdoor Town & Park colliders
        const indoorObstacles: [number, number, number, number][] = [
          [-9.35, 6.15, -3.25, 3.85],
          [-14.75, -10.35, -5.05, -2.15],
          [6.95, 11.35, -4.35, -0.35],
          [
            TRASH_BIN_POS.x - 0.95,
            TRASH_BIN_POS.x + 0.95,
            TRASH_BIN_POS.z - 0.95,
            TRASH_BIN_POS.z + 0.95,
          ],
        ];
        const stillInsideWorkshop = !wasOutdoors && nz <= 16.8;
        const obstacles = stillInsideWorkshop ? indoorObstacles : this.townColliders;
        for (let i = 0; i < obstacles.length; i++) {
          const [minX, maxX, minZ, maxZ] = obstacles[i];
          if (nx > minX && nx < maxX && nz > minZ && nz < maxZ) {
            const dL = nx - minX;
            const dR = maxX - nx;
            const dB = nz - minZ;
            const dF = maxZ - nz;
            const m = Math.min(dL, dR, dB, dF);
            if (m === dL) nx = minX;
            else if (m === dR) nx = maxX;
            else if (m === dB) nz = minZ;
            else nz = maxZ;
          }
        }

        this.camera.position.x = nx;
        this.camera.position.z = nz;
        needsMoreFrames = true;
      }

      // Smoothly swing hinged shop door open / closed
      const doorGoal = this.doorOpenTarget ? 1 : 0;
      if (Math.abs(this.doorOpenFactor - doorGoal) > 0.002) {
        this.doorOpenFactor = THREE.MathUtils.damp(
          this.doorOpenFactor,
          doorGoal,
          7.5,
          dt,
        );
        this.doorPivotGroup.rotation.y = -this.doorOpenFactor * Math.PI * 0.56;
        needsMoreFrames = true;
      } else {
        this.doorOpenFactor = doorGoal;
        this.doorPivotGroup.rotation.y = -this.doorOpenFactor * Math.PI * 0.56;
      }

      if (this.camera.position.z > 14 && this.fountainWaterMesh && this.pondWaterMesh) {
        const wave = 0.22 + 0.08 * Math.sin(elapsed * 2.8);
        (this.fountainWaterMesh.material as THREE.MeshStandardMaterial).emissiveIntensity = wave;
        (this.pondWaterMesh.material as THREE.MeshStandardMaterial).emissiveIntensity = wave * 0.85;
        needsMoreFrames = true;
      }

      // Jump & Crouch vertical motion
      if (this.jumpOffsetY > 0 || Math.abs(this.velY) > 0.01) {
        this.velY -= 25 * dt;
        this.jumpOffsetY += this.velY * dt;
        if (this.jumpOffsetY <= 0) {
          this.jumpOffsetY = 0;
          this.velY = 0;
        }
        needsMoreFrames = true;
      }

      const targetEyeY = (this.isCrouching ? 1.55 : 3.1) + this.jumpOffsetY;
      if (Math.abs(this.camera.position.y - targetEyeY) > 0.01) {
        this.camera.position.y = THREE.MathUtils.damp(
          this.camera.position.y,
          targetEyeY,
          14,
          dt,
        );
        needsMoreFrames = true;
      } else {
        this.camera.position.y = targetEyeY;
      }

      // Sync held viewmodel item in front-right of camera
      if (this.heldItem && this.heldItemGroup.visible) {
        _vec3A.set(0.56, -0.42, -1.12).applyQuaternion(this.camera.quaternion);
        this.heldItemGroup.position.copy(this.camera.position).add(_vec3A);
        this.heldItemGroup.rotation.set(
          0,
          this.freeRoamYaw + this.heldRotationY,
          0,
        );
      }

      this.evaluateFreeRoamInteraction(false);
    } else {
      if (this.camTransitioning) {
        this.camera.position.x = THREE.MathUtils.damp(
          this.camera.position.x,
          this.camGoalPos.x,
          6,
          dt,
        );
        this.camera.position.y = THREE.MathUtils.damp(
          this.camera.position.y,
          this.camGoalPos.y,
          6,
          dt,
        );
        this.camera.position.z = THREE.MathUtils.damp(
          this.camera.position.z,
          this.camGoalPos.z,
          6,
          dt,
        );
        this.controls.target.x = THREE.MathUtils.damp(
          this.controls.target.x,
          this.camGoalTarget.x,
          6,
          dt,
        );
        this.controls.target.y = THREE.MathUtils.damp(
          this.controls.target.y,
          this.camGoalTarget.y,
          6,
          dt,
        );
        this.controls.target.z = THREE.MathUtils.damp(
          this.controls.target.z,
          this.camGoalTarget.z,
          6,
          dt,
        );

        if (
          this.camera.position.distanceTo(this.camGoalPos) < 0.03 &&
          this.controls.target.distanceTo(this.camGoalTarget) < 0.03
        ) {
          this.camera.position.copy(this.camGoalPos);
          this.controls.target.copy(this.camGoalTarget);
          this.camTransitioning = false;
        } else {
          needsMoreFrames = true;
        }
      }

      const controlsMoved = this.controls.update();
      if (controlsMoved) needsMoreFrames = true;
    }

    // 2. Smoothly damp exploded view & tempered glass door
    if (Math.abs(this.explodedCurrent - this.explodedTarget) > 0.002) {
      this.explodedCurrent = THREE.MathUtils.damp(
        this.explodedCurrent,
        this.explodedTarget,
        6.5,
        dt,
      );
      needsMoreFrames = true;
    } else {
      this.explodedCurrent = this.explodedTarget;
    }

    // Sync interactive hitboxes & wireframe outlines with exploded parts
    if (Math.abs(this.explodedApplied - this.explodedCurrent) > 0.001) {
      this.explodedApplied = this.explodedCurrent;
      for (let i = 0; i < SLOT_KEYS.length; i++) {
        const slotId = SLOT_KEYS[i];
        const cfg = SLOT_MOUNTS[slotId];
        _vec3A
          .copy(cfg.basePos)
          .add(cfg.hitOffset)
          .addScaledVector(cfg.explodeOffset, this.explodedCurrent);
        const hitMesh = this.slotHitMeshes[slotId];
        if (hitMesh) {
          hitMesh.position.copy(_vec3A);
          hitMesh.updateMatrixWorld();
        }
        const outline = this.slotOutlines[slotId];
        if (outline) {
          outline.position.copy(_vec3A);
        }
      }
    }

    const glassTarget = this.isTitleShowcase
      ? 0
      : this.glassOpenTarget
      ? 1
      : 0;
    if (Math.abs(this.glassOpenFactor - glassTarget) > 0.002) {
      this.glassOpenFactor = THREE.MathUtils.damp(
        this.glassOpenFactor,
        glassTarget,
        6.0,
        dt,
      );
      needsMoreFrames = true;
    } else {
      this.glassOpenFactor = glassTarget;
    }

    this.glassPanelGroup.position.z =
      1.11 + this.glassOpenFactor * 0.8 + this.explodedCurrent * 1.45;
    this.glassPanelGroup.position.x = -this.glassOpenFactor * 4.9;
    this.glassPanelGroup.visible = this.glassOpenFactor < 0.96;

    // 3. Smoothly damp installed component slide-in & exploded offsets (zero-GC loop)
    for (let i = 0; i < SLOT_KEYS.length; i++) {
      const slotId = SLOT_KEYS[i];
      const built = this.installedMeshes[slotId];
      if (!built) continue;
      const cfg = SLOT_MOUNTS[slotId];
      let prog = this.installAnimProgress[slotId] ?? 1;
      if (prog < 1) {
        prog = Math.min(1, prog + dt * 3.8);
        this.installAnimProgress[slotId] = prog;
        if (prog >= 1) this.shadowsDirty = true;
        needsMoreFrames = true;
      }
      const inv = 1 - prog;
      const ease = 1 - inv * inv * inv;

      _vec3A
        .copy(cfg.basePos)
        .addScaledVector(cfg.explodeOffset, this.explodedCurrent)
        .addScaledVector(cfg.installEntryOffset, 1 - ease);

      built.group.position.copy(_vec3A);
    }

    this.cablesGroup.visible = this.explodedCurrent < 0.18;

    // Sync CSS3D real DOM screen directly onto the 3D monitor bezel
    const monMeshBuilt = this.installedMeshes.monitor;
    const monSlotCfg = SLOT_MOUNTS.monitor;
    if (
      !this.isTitleShowcase &&
      this.monitorOverlayActive &&
      monMeshBuilt
    ) {
      const rotY = monSlotCfg.rotationY ?? 0.22;
      const sinY = Math.sin(rotY);
      const cosY = Math.cos(rotY);
      const localZ = 0.0365;
      const wx = monMeshBuilt.group.position.x + localZ * sinY;
      const wy = monMeshBuilt.group.position.y + 1.63;
      const wz = monMeshBuilt.group.position.z + localZ * cosY;
      this.monitorCssObj.position.set(wx, wy, wz);
      this.monitorCssObj.rotation.set(0, rotY, 0);

      const toCamX = this.camera.position.x - wx;
      const toCamZ = this.camera.position.z - wz;
      const visibleFromFront = toCamX * sinY + toCamZ * cosY > 0.08;
      this.monitorCssObj.visible = visibleFromFront;
      this.monitorPortalEl.style.display = visibleFromFront ? 'block' : 'none';
    } else {
      this.monitorCssObj.visible = false;
      this.monitorPortalEl.style.display = 'none';
    }

    // 4. Fan spin-up & ARGB illumination simulation
    const dutyFactor = this.fanDutyPct / 100;
    const targetFanRpm = this.isTitleShowcase
      ? 5.2
      : this.poweredOn && this.monitorScreenMode !== 'crash'
      ? 4.0 + dutyFactor * 10.5 + this.stressLoad * 11.5
      : 0;

    if (
      Math.abs(this.fanSpeedCurrent - targetFanRpm) > 0.02 ||
      targetFanRpm > 0
    ) {
      this.fanSpeedCurrent = THREE.MathUtils.damp(
        this.fanSpeedCurrent,
        targetFanRpm,
        2.6,
        dt,
      );
      if (this.fanSpeedCurrent > 0.02) {
        needsMoreFrames = true;
      }
    } else {
      this.fanSpeedCurrent = 0;
    }

    if (this.fanSpeedCurrent > 0.02) {
      const spinDelta = this.fanSpeedCurrent * dt;
      for (let i = 0; i < this.caseFans.length; i++) {
        this.caseFans[i].hub.rotation.z -= spinDelta;
      }
      for (let i = 0; i < SLOT_KEYS.length; i++) {
        const built = this.installedMeshes[SLOT_KEYS[i]];
        if (!built) continue;
        for (let j = 0; j < built.fans.length; j++) {
          built.fans[j].hub.rotation.z -= spinDelta * 1.15;
        }
      }
    }

    // Update RGB lighting color & intensity (supports static, breathing, rainbow, temp-reactive)
    const rgbActive =
      (this.isTitleShowcase || this.poweredOn) && this.rgbPreset !== 'off';
    if (this.rgbPreset === 'spectrum' || this.rgbEffect === 'rainbow') {
      _colorScratch.setHSL((elapsed * 0.22) % 1, 0.85, 0.55);
      if (rgbActive) needsMoreFrames = true;
    } else if (this.rgbEffect === 'temp-reactive') {
      const heatRatio = THREE.MathUtils.clamp((this.simTempC - 32) / 58, 0, 1);
      // Smooth hue shift from cool cyan (0.55) to amber/crimson (0.02)
      _colorScratch.setHSL(0.55 - heatRatio * 0.53, 0.9, 0.54);
      if (rgbActive) needsMoreFrames = true;
    } else {
      _colorScratch.set(this.activeRgbHex);
    }

    let effectWave = 1;
    if (rgbActive && this.rgbEffect === 'breathing') {
      effectWave = 0.28 + 0.72 * (0.5 + 0.5 * Math.sin(elapsed * 2.4));
      needsMoreFrames = true;
    }

    const targetIntensity = rgbActive
      ? (this.poweredOn ? 1.5 : 0.85) * effectWave
      : 0;
    this.interiorRgbLight.color.copy(_colorScratch);
    if (Math.abs(this.interiorRgbLight.intensity - targetIntensity * 1.4) > 0.01) {
      this.interiorRgbLight.intensity = THREE.MathUtils.damp(
        this.interiorRgbLight.intensity,
        targetIntensity * 1.4,
        5,
        dt,
      );
      needsMoreFrames = true;
    } else {
      this.interiorRgbLight.intensity = targetIntensity * 1.4;
    }

    for (let i = 0; i < this.caseRgbMaterials.length; i++) {
      const m = this.caseRgbMaterials[i];
      m.emissive.copy(_colorScratch);
      if (Math.abs(m.emissiveIntensity - targetIntensity) > 0.01) {
        m.emissiveIntensity = THREE.MathUtils.damp(
          m.emissiveIntensity,
          targetIntensity,
          5,
          dt,
        );
        needsMoreFrames = true;
      } else {
        m.emissiveIntensity = targetIntensity;
      }
    }

    for (let i = 0; i < SLOT_KEYS.length; i++) {
      const built = this.installedMeshes[SLOT_KEYS[i]];
      if (!built) continue;
      for (let j = 0; j < built.rgbMaterials.length; j++) {
        const m = built.rgbMaterials[j];
        m.emissive.copy(_colorScratch);
        const matTarget = targetIntensity * 1.2;
        if (Math.abs(m.emissiveIntensity - matTarget) > 0.01) {
          m.emissiveIntensity = THREE.MathUtils.damp(
            m.emissiveIntensity,
            matTarget,
            5,
            dt,
          );
          needsMoreFrames = true;
        } else {
          m.emissiveIntensity = matTarget;
        }
      }
    }

    // Dirty-checked AIO Pump LCD redraw (only uploads texture when state changes)
    const coolerBuilt = this.installedMeshes.cooler;
    if (coolerBuilt?.aioScreenCtx && coolerBuilt?.aioScreenTex) {
      const aioActive = this.poweredOn || this.isTitleShowcase;
      const roundedTemp = Math.round(this.simTempC);
      const rgbStr = _colorScratch.getHexString();
      const aioKey = `${aioActive}_${roundedTemp}_${rgbStr}`;
      if (aioKey !== this.lastAioKey) {
        this.lastAioKey = aioKey;
        drawAioScreen(
          coolerBuilt.aioScreenCtx,
          roundedTemp,
          aioActive,
          `#${rgbStr}`,
        );
        coolerBuilt.aioScreenTex.needsUpdate = true;
      }
    }

    // Dirty-checked Monitor Display redraw
    const monBuilt = this.installedMeshes.monitor;
    if (monBuilt?.monitorScreenCtx && monBuilt?.monitorScreenTex) {
      const monActive = this.poweredOn || this.isTitleShowcase;
      const roundedTemp = Math.round(this.simTempC);
      const loadStep = Math.round(this.stressLoad * 25);
      const rgbStr = _colorScratch.getHexString();
      const monKey = `${monActive}_${this.monitorScreenMode}_${roundedTemp}_${Math.round(this.simFps)}_${loadStep}_${rgbStr}`;
      if (monKey !== this.lastMonitorKey) {
        this.lastMonitorKey = monKey;
        drawMonitorScreen(
          monBuilt.monitorScreenCtx,
          monActive,
          roundedTemp,
          this.simFps,
          this.stressLoad,
          `#${rgbStr}`,
          monBuilt.monitorPanelLabel ?? '27" 144Hz',
          monActive ? this.monitorScreenMode : 'off',
        );
        monBuilt.monitorScreenTex.needsUpdate = true;
      }
    }

    try {
      if (this.shadowsDirty && this.renderer.shadowMap.enabled) {
        this.renderer.shadowMap.needsUpdate = true;
        this.shadowsDirty = false;
      }
      this.renderer.render(this.scene, this.camera);
      if (this.monitorCssObj.visible) {
        this.cssRenderer.render(this.scene, this.camera);
      }
    } catch {
      this.loopRunning = false;
      return;
    }

    const frameMs = performance.now() - frameStart;
    if (!this.isSoftwareGl) {
      if (frameMs > 38) {
        this.slowFrameStreak++;
        if (this.slowFrameStreak >= 4) {
          this.paceFrames = true;
        }
      } else if (frameMs < 20) {
        this.slowFrameStreak = 0;
        this.paceFrames = false;
      }
    }

    if (this.wakeFrames > 0) this.wakeFrames--;
    if (!needsMoreFrames && this.wakeFrames <= 0) {
      this.loopRunning = false;
      return;
    }

    if (this.paceFrames) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!sync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        gl.deleteSync(sync);
        return;
      }
      const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private disposeObject3D(root: THREE.Object3D) {
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
        if (!obj.userData.sharedGeo) {
          obj.geometry.dispose();
        }
        const mats = Array.isArray(obj.material)
          ? obj.material
          : [obj.material];
        mats.forEach((m) => {
          if (
            !m ||
            m === this.sharedCableMat ||
            m === this.sharedCombMat ||
            m.userData?.sharedMat
          ) {
            return;
          }
          if (
            'map' in m &&
            m.map &&
            !(m.map as THREE.Texture).userData?.cachedTex
          ) {
            (m.map as THREE.Texture).dispose();
          }
          m.dispose();
        });
      }
    });
  }

  public dispose() {
    this.disposed = true;
    this.loopRunning = false;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    document.removeEventListener(
      'visibilitychange',
      this.handleVisibilityChange,
    );
    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointermove', this.handlePointerMove);
    canvas.removeEventListener('pointerleave', this.handlePointerLeave);
    canvas.removeEventListener('pointerdown', this.handlePointerDown);
    canvas.removeEventListener('pointerup', this.handlePointerUp);
    canvas.removeEventListener('pointercancel', this.handlePointerUp);
    canvas.removeEventListener('webglcontextlost', this.handleContextLost);

    this.controls.dispose();
    this.deskPhoneModel?.dispose();
    this.sharedCableMat.dispose();
    this.sharedCombMat.dispose();
    this.disposableTextures.forEach((t) => t.dispose());
    this.scene.environment?.dispose();
    clearTextureCache();
    clearWorkshopPropTextureCache();
    clearFanGeoCache();
    clearSharedMaterialCache();
    this.disposeObject3D(this.scene);
    this.renderer.dispose();
    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
    if (this.cssRenderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.cssRenderer.domElement);
    }
  }
}
