import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CSS3DObject,
  CSS3DRenderer,
} from 'three/addons/renderers/CSS3DRenderer.js';
import { CASE_FINISHES, RGB_PRESETS } from '../data/catalog';
import {
  AnyHardwarePart,
  CameraPresetId,
  CaseFinishId,
  GpuPart,
  InstalledBuild,
  MonitorPart,
  NavigationMode,
  RgbEffectId,
  RgbPresetId,
  SlotId,
} from '../types/hardware';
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
  private pointerNdc = new THREE.Vector2();
  private slotHitMeshes: Partial<Record<SlotId, THREE.Mesh>> = {};
  private slotHitList: THREE.Mesh[] = [];
  private slotOutlines: Partial<Record<SlotId, THREE.LineSegments>> = {};
  private activeSlot: SlotId | null = 'motherboard';
  private hoveredSlot: SlotId | null = null;
  private lastPointerMoveTs = 0;
  private pointerDownPos = { x: 0, y: 0 };

  // Dynamic simulation state
  private isTitleShowcase = true;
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
  private lastAioKey = '';
  private lastMonitorKey = '';

  // Camera transition & Free Roam navigation state
  private navigationMode: NavigationMode = 'build';
  private freeRoamYaw = 0;
  private freeRoamPitch = -0.14;
  private freeRoamDragging = false;
  private freeRoamLastPointer = { x: 0, y: 0 };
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
    this.monitorPortalEl.style.width = '720px';
    this.monitorPortalEl.style.height = '418px';
    this.monitorPortalEl.style.overflow = 'hidden';
    this.monitorPortalEl.style.backfaceVisibility = 'hidden';
    this.monitorPortalEl.style.pointerEvents = 'auto';
    this.monitorPortalEl.style.display = 'none';
    this.monitorPortalEl.style.background = '#06090f';
    this.monitorPortalEl.style.borderRadius = '2px';

    this.monitorCssObj = new CSS3DObject(this.monitorPortalEl);
    this.monitorCssObj.visible = false;

    this.maxAnisotropy = Math.min(
      4,
      this.renderer.capabilities.getMaxAnisotropy(),
    );

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#0f141d');
    this.scene.fog = new THREE.FogExp2('#0f141d', 0.014);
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

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 80);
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

    if (initialBuild) {
      this.syncBuild(initialBuild);
      // Snap showcase components cleanly into place on frame 1
      for (let i = 0; i < SLOT_KEYS.length; i++) {
        this.installAnimProgress[SLOT_KEYS[i]] = 1;
      }
      this.glassOpenFactor = 0;
    }

    this.raycaster.layers.set(1);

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
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(34, 28), floorMat);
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

    // Front wall behind camera (z = 16.8)
    const frontWall = new THREE.Mesh(new THREE.BoxGeometry(32, 15.6, 0.3), wallMat);
    frontWall.position.set(-1.5, floorY + 7.8, 16.8);
    workshopGroup.add(frontWall);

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

    // 5. Left Parts Storage Rack (x = -12.6, z = -3.8)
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
    const boxColors = [0x14213d, 0x16a34a, 0xd97706, 0xe2e8f0, 0x334155];
    for (let s = 0; s < 4; s++) {
      const sy = 0.4 + s * 2.1;
      const shelf = new THREE.Mesh(shelfGeo, trimMetalMat);
      shelf.position.set(0, sy, 0);
      rackGroup.add(shelf);

      // Retail hardware boxes on shelves
      for (let b = 0; b < 3; b++) {
        const box = new THREE.Mesh(
          new THREE.BoxGeometry(0.85, 0.95, 1.1),
          new THREE.MeshStandardMaterial({
            color: boxColors[(s * 3 + b) % boxColors.length],
            roughness: 0.5,
            metalness: 0.15,
          }),
        );
        box.position.set(-1.05 + b * 1.02, sy + 0.52, 0);
        rackGroup.add(box);
      }
    }
    workshopGroup.add(rackGroup);

    // 6. Right Burn-In & Diagnostics Cart (x = 9.2, z = -2.4)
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
      new THREE.BoxGeometry(1.55, 1.05, 0.12),
      darkSteelMat,
    );
    diagScreen.position.set(-0.4, 4.45, -0.25);
    cartGroup.add(diagScreen);

    const diagGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.38, 0.84),
      cyanLedMat,
    );
    diagGlow.position.set(-0.4, 4.45, -0.18);
    cartGroup.add(diagGlow);

    const psuTester = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.62, 0.85),
      trimMetalMat,
    );
    psuTester.position.set(0.9, 4.0, 0.15);
    cartGroup.add(psuTester);

    workshopGroup.add(cartGroup);

    // 7. Garage Bay Door Outline on Front Wall (behind player)
    const bayFrame = new THREE.Mesh(
      new THREE.BoxGeometry(9.6, 8.6, 0.18),
      darkSteelMat,
    );
    bayFrame.position.set(-1.5, floorY + 4.3, 16.65);
    workshopGroup.add(bayFrame);

    this.scene.add(workshopGroup);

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

    const monPart =
      build.monitor?.slot === 'monitor'
        ? (build.monitor as MonitorPart)
        : undefined;
    if (monPart) {
      const screenW = monPart.ultrawide ? 3.15 : 2.38;
      const screenH = monPart.ultrawide ? 1.34 : 1.38;
      const pixW = monPart.ultrawide ? 860 : 720;
      const pixH = Math.round(pixW * (screenH / screenW));
      this.monitorPortalEl.style.width = `${pixW}px`;
      this.monitorPortalEl.style.height = `${pixH}px`;
      const scale = screenW / pixW;
      this.monitorCssObj.scale.set(scale, scale, scale);
    }

    this.rebuildCables(build);
    this.updateSlotIndicators(build);
    this.shadowsDirty = true;
    this.requestWake(24);
  }

  private rebuildCables(build: InstalledBuild) {
    while (this.cablesGroup.children.length > 0) {
      const child = this.cablesGroup.children[0];
      this.disposeObject3D(child);
      this.cablesGroup.remove(child);
    }

    if (build.psu && build.motherboard) {
      // Braided 24-Pin ATX Cable from tray grommet to motherboard 24-pin header
      const atxCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.84, 2.95, -0.62),
        new THREE.Vector3(0.75, 2.98, -0.35),
        new THREE.Vector3(0.55, 3.0, -0.34),
        new THREE.Vector3(0.44, 3.0, -0.46),
      ]);
      const atxTube = new THREE.Mesh(
        new THREE.TubeGeometry(atxCurve, 14, 0.048, 7, false),
        this.sharedCableMat,
      );
      this.cablesGroup.add(atxTube);

      // 8-pin EPS CPU power cable at top-left
      const epsCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-1.45, 4.25, -0.62),
        new THREE.Vector3(-1.42, 4.18, -0.4),
        new THREE.Vector3(-1.28, 4.02, -0.48),
      ]);
      const epsTube = new THREE.Mesh(
        new THREE.TubeGeometry(epsCurve, 10, 0.032, 6, false),
        this.sharedCableMat,
      );
      this.cablesGroup.add(epsTube);
    }

    if (build.psu && build.motherboard && build.gpu) {
      const gpuPart = build.gpu as GpuPart;
      const plugX =
        gpuPart.lengthTier === 'compact'
          ? -0.42
          : gpuPart.lengthTier === 'standard'
          ? -0.05
          : 0.25;
      const plugZ = gpuPart.lengthTier === 'flagship' ? 0.46 : 0.3;

      // GPU 12VHPWR / PCIe power cable sweeping from shroud grommet to exact GPU edge
      const gpuCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(plugX * 0.65 + 0.08, 1.05, 0.14),
        new THREE.Vector3(plugX + 0.08, 1.48, plugZ + 0.14),
        new THREE.Vector3(plugX + 0.04, 1.98, plugZ + 0.16),
        new THREE.Vector3(plugX, 2.15, plugZ),
      ]);
      const gpuTube = new THREE.Mesh(
        new THREE.TubeGeometry(gpuCurve, 14, 0.038, 7, false),
        this.sharedCableMat,
      );
      this.cablesGroup.add(gpuTube);

      // Sleek aluminum cable comb accent
      const comb = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, 0.05, 0.09),
        this.sharedCombMat,
      );
      comb.position.set(plugX + 0.06, 1.68, plugZ + 0.15);
      this.cablesGroup.add(comb);
    }

    if (build.gpu && build.monitor) {
      // DisplayPort cable from PC rear GPU I/O to Monitor back hub
      const dpCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-2.16, 2.02, -0.3),
        new THREE.Vector3(-2.55, 0.14, -0.82),
        new THREE.Vector3(-3.65, 0.04, -0.92),
        new THREE.Vector3(-4.62, 0.15, -0.78),
        new THREE.Vector3(-4.62, 1.35, -0.5),
      ]);
      const dpTube = new THREE.Mesh(
        new THREE.TubeGeometry(dpCurve, 18, 0.024, 6, false),
        this.sharedCableMat,
      );
      this.cablesGroup.add(dpTube);
    }
  }

  public setActiveSlot(slot: SlotId | null, build?: InstalledBuild) {
    this.activeSlot = slot;
    this.updateSlotIndicators(build ?? this.currentBuild);
  }

  public updateSlotIndicators(build: InstalledBuild) {
    for (let i = 0; i < SLOT_KEYS.length; i++) {
      const slotId = SLOT_KEYS[i];
      const outline = this.slotOutlines[slotId];
      if (!outline) continue;
      const mat = outline.material as THREE.LineBasicMaterial;
      const isInstalled = Boolean(build[slotId]);
      const isSelected = this.activeSlot === slotId;
      const isHovered = this.hoveredSlot === slotId;

      if (this.isTitleShowcase) {
        outline.visible = false;
        continue;
      }

      if (isInstalled && !isSelected && !isHovered) {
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
    if (isTitle) {
      this.navigationMode = 'build';
      this.controls.enabled = false;
      this.hoveredSlot = null;
      this.renderer.domElement.style.cursor = 'default';
    } else {
      this.controls.enabled = this.navigationMode === 'build';
      this.renderer.domElement.style.cursor = 'grab';
      if (wasTitle) {
        this.focusCamera('setup');
      }
    }
    this.updateSlotIndicators(this.currentBuild);
    this.requestWake(12);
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
    this.freeRoamDragging = false;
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
      this.renderer.domElement.style.cursor = 'grab';
    } else {
      this.camera.up.set(0, 1, 0);
      this.controls.enabled = !this.isTitleShowcase;
      this.renderer.domElement.style.cursor = 'grab';
      this.focusCamera(returnPreset);
    }
    this.requestWake(24);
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

  public setMonitorOverlayActive(active: boolean) {
    this.monitorOverlayActive = active;
    if (!active) {
      this.monitorCssObj.visible = false;
      this.monitorPortalEl.style.display = 'none';
    }
    this.requestWake(6);
  }

  public focusCamera(preset: CameraPresetId) {
    if (preset === 'monitor') {
      const monPart =
        this.currentBuild.monitor?.slot === 'monitor'
          ? (this.currentBuild.monitor as MonitorPart)
          : undefined;
      const monW = monPart?.ultrawide ? 3.28 : 2.52;
      const monH = monPart?.ultrawide ? 1.56 : 1.6;
      const vFovRad = THREE.MathUtils.degToRad(this.camera.fov);
      const tanHalfV = Math.tan(vFovRad / 2);
      const tanHalfH = tanHalfV * Math.max(0.75, this.camera.aspect);
      const distV = monH / 2 / (tanHalfV * 0.85);
      const distH = monW / 2 / (tanHalfH * 0.9);
      const dist = Math.max(distV, distH, 1.72);
      const rotY = SLOT_MOUNTS.monitor.rotationY ?? 0.22;
      const sinY = Math.sin(rotY);
      const cosY = Math.cos(rotY);
      const cx = SLOT_MOUNTS.monitor.basePos.x + 0.036 * sinY;
      const cy = 1.6;
      const cz = SLOT_MOUNTS.monitor.basePos.z + 0.036 * cosY;
      this.camGoalTarget.set(cx, cy, cz);
      this.camGoalPos.set(cx + dist * sinY, cy + 0.04, cz + dist * cosY);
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
    this.freeRoamDragging = false;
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
      if (this.freeRoamDragging) {
        const dx = e.clientX - this.freeRoamLastPointer.x;
        const dy = e.clientY - this.freeRoamLastPointer.y;
        this.freeRoamLastPointer.x = e.clientX;
        this.freeRoamLastPointer.y = e.clientY;
        this.freeRoamYaw -= dx * 0.0042;
        this.freeRoamPitch = THREE.MathUtils.clamp(
          this.freeRoamPitch - dy * 0.0038,
          -1.22,
          1.22,
        );
        this.requestWake(4);
      }
      return;
    }

    const now = performance.now();
    if (now - this.lastPointerMoveTs < 55) return;
    this.lastPointerMoveTs = now;

    this.updatePointerNdc(e);
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.slotHitList, false);

    const nextSlot =
      hits.length > 0 ? (hits[0].object.userData.slotId as SlotId) : null;
    if (nextSlot !== this.hoveredSlot) {
      this.hoveredSlot = nextSlot;
      this.renderer.domElement.style.cursor = nextSlot ? 'pointer' : 'grab';
      this.updateSlotIndicators(this.currentBuild);
      this.callbacks.onHoverSlot(nextSlot);
    }
  };

  private handlePointerLeave = () => {
    this.freeRoamDragging = false;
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
      this.freeRoamDragging = true;
      this.freeRoamLastPointer.x = e.clientX;
      this.freeRoamLastPointer.y = e.clientY;
      this.renderer.domElement.style.cursor = 'grabbing';
    }
  };

  private handlePointerUp = (e: PointerEvent) => {
    if (this.navigationMode === 'freeroam') {
      this.freeRoamDragging = false;
      this.renderer.domElement.style.cursor = 'grab';
    }
    if (this.isTitleShowcase) return;
    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    if (dx * dx + dy * dy > 36) return;

    this.updatePointerNdc(e);
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.slotHitList, false);

    if (hits.length > 0) {
      const slotId = hits[0].object.userData.slotId as SlotId;
      this.callbacks.onSelectSlot(slotId);
    }
  };

  private tick = () => {
    if (this.disposed || document.hidden) {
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

      if (Math.abs(fwdInput) > 0.01 || Math.abs(strafeInput) > 0.01) {
        const speed = (this.moveKeys.sprint ? 11.5 : 7.2) * dt;
        const sinY = Math.sin(this.freeRoamYaw);
        const cosY = Math.cos(this.freeRoamYaw);
        // Forward along camera XZ (-sinY, -cosY); Right (+cosY, -sinY)
        _vec3B.set(
          -sinY * fwdInput + cosY * strafeInput,
          0,
          -cosY * fwdInput - sinY * strafeInput,
        );
        if (_vec3B.lengthSq() > 1) _vec3B.normalize();
        let nx = this.camera.position.x + _vec3B.x * speed;
        let nz = this.camera.position.z + _vec3B.z * speed;

        // Workshop room boundary walls
        nx = THREE.MathUtils.clamp(nx, -15.2, 12.2);
        nz = THREE.MathUtils.clamp(nz, -6.5, 15.2);

        // Collide cleanly with Workbench Desk, Left Rack, and Right Cart
        const obstacles: [number, number, number, number][] = [
          [-9.4, 6.2, -3.25, 3.85], // Workbench Desk
          [-14.8, -10.2, -5.2, -1.9], // Parts Shelf
          [6.9, 11.4, -4.4, -0.35], // Diagnostics Cart
        ];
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
        this.camera.position.y = THREE.MathUtils.damp(
          this.camera.position.y,
          3.1,
          8,
          dt,
        );
        needsMoreFrames = true;
      }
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
      : this.poweredOn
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
    this.sharedCableMat.dispose();
    this.sharedCombMat.dispose();
    this.disposableTextures.forEach((t) => t.dispose());
    this.scene.environment?.dispose();
    clearTextureCache();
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
