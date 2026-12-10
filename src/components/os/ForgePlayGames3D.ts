import * as THREE from 'three';
import {
  ForgePlayGameId,
  GraphicsQualityPreset,
} from '../../types/hardware';

export interface ForgePlayTouchInput {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  action: boolean;
}

export interface ForgePlayEngineCallbacks {
  onScore: (score: number) => void;
  onHudDetail: (detail: string) => void;
  onFpsSample: (fps: number) => void;
  onGameOver: (finalScore: number, summary: string) => void;
}

interface RacerTraffic {
  mesh: THREE.Group;
  lane: number;
  z: number;
  speedMul: number;
  passed: boolean;
}

interface RunnerSegment {
  z: number;
  length: number;
  isGap: boolean;
  mesh: THREE.Mesh | null;
  barrier: THREE.Mesh | null;
}

interface RunnerCoin {
  mesh: THREE.Mesh;
  z: number;
  y: number;
  collected: boolean;
}

interface SpaceLaser {
  mesh: THREE.Mesh;
  x: number;
  z: number;
}

interface SpaceAsteroid {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  speed: number;
  radius: number;
  hp: number;
  rotSpeedX: number;
  rotSpeedY: number;
}

export class ForgePlayGameEngine {
  private container: HTMLElement;
  private gameId: ForgePlayGameId;
  private callbacks: ForgePlayEngineCallbacks;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private quality: GraphicsQualityPreset = 'medium';
  private targetFps = 60;
  private stutterSeverity = 0;

  private paused = false;
  private gameOver = false;
  private disposed = false;
  private rafId = 0;
  private lastTickTs = performance.now();
  private lastRenderTs = performance.now();
  private nextStutterTs = 0;
  private stutterUntilTs = 0;
  private fpsWindowStart = performance.now();
  private fpsFrames = 0;
  private resizeObserver: ResizeObserver | null = null;

  private input: ForgePlayTouchInput = {
    left: false,
    right: false,
    up: false,
    down: false,
    action: false,
  };
  private keyInput: ForgePlayTouchInput = {
    left: false,
    right: false,
    up: false,
    down: false,
    action: false,
  };
  private prevJumpHeld = false;

  // Shared runtime game state
  private score = 0;
  private elapsedSec = 0;
  private gameRoot = new THREE.Group();
  private detailGroup = new THREE.Group();
  private dirLight: THREE.DirectionalLight;

  // Neon Racer state
  private racerCar = new THREE.Group();
  private racerX = 0;
  private racerTraffic: RacerTraffic[] = [];
  private racerLines: THREE.Mesh[] = [];
  private racerSpawnTimer = 0;

  // Block Runner state
  private runnerCube = new THREE.Mesh();
  private runnerShadow = new THREE.Mesh();
  private runnerY = 0.55;
  private runnerVy = 0;
  private runnerJumpsLeft = 2;
  private runnerSegments: RunnerSegment[] = [];
  private runnerCoins: RunnerCoin[] = [];
  private runnerTailZ = 4;

  // Space Blaster state
  private shipGroup = new THREE.Group();
  private shipX = 0;
  private shipShield = 3;
  private spaceStars: THREE.Points | null = null;
  private spaceLasers: SpaceLaser[] = [];
  private spaceAsteroids: SpaceAsteroid[] = [];
  private fireCooldown = 0;
  private asteroidSpawnTimer = 0;
  private invulnTimer = 0;

  constructor(
    container: HTMLElement,
    gameId: ForgePlayGameId,
    callbacks: ForgePlayEngineCallbacks,
  ) {
    this.container = container;
    this.gameId = gameId;
    this.callbacks = callbacks;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(
      gameId === 'neon-racer'
        ? 0x090616
        : gameId === 'block-runner'
        ? 0x07121e
        : 0x03050c,
    );
    this.scene.fog = new THREE.FogExp2(
      this.scene.background.getHex(),
      gameId === 'space-blaster' ? 0.015 : 0.022,
    );

    const w = Math.max(200, container.clientWidth || 640);
    const h = Math.max(120, container.clientHeight || 360);
    this.camera = new THREE.PerspectiveCamera(62, w / h, 0.1, 140);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    const ambient = new THREE.AmbientLight(0xdbeafe, 0.85);
    this.scene.add(ambient);

    this.dirLight = new THREE.DirectionalLight(0xffffff, 1.35);
    this.dirLight.position.set(6, 12, 8);
    this.scene.add(this.dirLight);

    this.scene.add(this.gameRoot);
    this.gameRoot.add(this.detailGroup);

    this.buildGameWorld();
    this.applyQualityVisuals();

    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);

    this.rafId = requestAnimationFrame(this.loop);
  }

  public setQuality(quality: GraphicsQualityPreset) {
    this.quality = quality;
    this.applyQualityVisuals();
  }

  public setPerformanceTarget(targetFps: number, stutterSeverity: number) {
    this.targetFps = Math.max(10, Math.min(240, targetFps));
    this.stutterSeverity = Math.max(0, Math.min(1, stutterSeverity));
  }

  public setPaused(paused: boolean) {
    this.paused = paused;
    this.lastTickTs = performance.now();
  }

  public setTouchInput(next: Partial<ForgePlayTouchInput>) {
    this.input = { ...this.input, ...next };
  }

  public restart() {
    this.clearWorld();
    this.score = 0;
    this.elapsedSec = 0;
    this.gameOver = false;
    this.paused = false;
    this.prevJumpHeld = false;
    this.buildGameWorld();
    this.applyQualityVisuals();
    this.callbacks.onScore(0);
  }

  public resize() {
    if (this.disposed) return;
    const w = Math.max(120, this.container.clientWidth || 640);
    const h = Math.max(80, this.container.clientHeight || 360);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private applyQualityVisuals() {
    const dpr = window.devicePixelRatio || 1;
    const ratio =
      this.quality === 'low'
        ? Math.min(dpr, 0.72)
        : this.quality === 'medium'
        ? Math.min(dpr, 1.05)
        : Math.min(dpr, 1.6);
    this.renderer.setPixelRatio(ratio);
    this.detailGroup.visible = this.quality !== 'low';
    this.dirLight.intensity = this.quality === 'low' ? 0.9 : this.quality === 'medium' ? 1.3 : 1.65;
  }

  private clearWorld() {
    const disposeNode = (obj: THREE.Object3D) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
        obj.geometry.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => m?.dispose());
      }
    };
    this.gameRoot.traverse(disposeNode);
    this.gameRoot.clear();
    this.detailGroup = new THREE.Group();
    this.gameRoot.add(this.detailGroup);

    this.racerTraffic = [];
    this.racerLines = [];
    this.runnerSegments = [];
    this.runnerCoins = [];
    this.spaceLasers = [];
    this.spaceAsteroids = [];
  }

  private buildGameWorld() {
    if (this.gameId === 'neon-racer') {
      this.camera.position.set(0, 3.6, 7.6);
      this.camera.lookAt(0, 0.8, -10);
      this.racerX = 0;
      this.racerSpawnTimer = 0.5;

      // Highway asphalt
      const road = new THREE.Mesh(
        new THREE.BoxGeometry(10.6, 0.2, 130),
        new THREE.MeshStandardMaterial({
          color: 0x111322,
          roughness: 0.7,
          metalness: 0.15,
        }),
      );
      road.position.set(0, -0.1, -45);
      this.gameRoot.add(road);

      // Neon side rails
      [-5.35, 5.35].forEach((x) => {
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 0.45, 130),
          new THREE.MeshStandardMaterial({
            color: 0x0ea5e9,
            emissive: 0x38bdf8,
            emissiveIntensity: 1.4,
          }),
        );
        rail.position.set(x, 0.2, -45);
        this.gameRoot.add(rail);
      });

      // Scrolling dashed lane dividers
      for (let z = 6; z > -96; z -= 6.5) {
        [-1.75, 1.75].forEach((lx) => {
          const dash = new THREE.Mesh(
            new THREE.BoxGeometry(0.14, 0.04, 2.8),
            new THREE.MeshBasicMaterial({ color: 0xf59e0b }),
          );
          dash.position.set(lx, 0.03, z);
          this.gameRoot.add(dash);
          this.racerLines.push(dash);
        });
      }

      // Synthwave sun + side towers (shown on Medium/High)
      const sun = new THREE.Mesh(
        new THREE.CircleGeometry(9.5, 28),
        new THREE.MeshBasicMaterial({ color: 0xf43f5e }),
      );
      sun.position.set(0, 9.5, -92);
      this.detailGroup.add(sun);

      for (let i = 0; i < 14; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const h = 3 + ((i * 3) % 7);
        const tower = new THREE.Mesh(
          new THREE.BoxGeometry(2.2, h, 2.2),
          new THREE.MeshStandardMaterial({
            color: 0x1e1b4b,
            emissive: 0x7c3aed,
            emissiveIntensity: 0.45,
          }),
        );
        tower.position.set(side * (9 + (i % 3) * 2.5), h / 2, -10 - i * 6.5);
        this.detailGroup.add(tower);
      }

      // Player cyber racer
      this.racerCar = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(1.75, 0.55, 3.2),
        new THREE.MeshStandardMaterial({
          color: 0x0f172a,
          metalness: 0.7,
          roughness: 0.25,
        }),
      );
      body.position.y = 0.42;
      this.racerCar.add(body);

      const canopy = new THREE.Mesh(
        new THREE.BoxGeometry(1.25, 0.42, 1.5),
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x0ea5e9,
          emissiveIntensity: 0.9,
        }),
      );
      canopy.position.set(0, 0.8, 0.1);
      this.racerCar.add(canopy);

      const tailBar = new THREE.Mesh(
        new THREE.BoxGeometry(1.6, 0.16, 0.12),
        new THREE.MeshBasicMaterial({ color: 0xf59e0b }),
      );
      tailBar.position.set(0, 0.48, 1.62);
      this.racerCar.add(tailBar);

      this.racerCar.position.set(0, 0, 2.4);
      this.gameRoot.add(this.racerCar);
      this.callbacks.onHudDetail('3-Lane Cyber Highway · Dodge incoming traffic');
    } else if (this.gameId === 'block-runner') {
      this.camera.position.set(5.6, 4.2, 7.2);
      this.camera.lookAt(0, 1.2, -5);
      this.runnerY = 0.55;
      this.runnerVy = 0;
      this.runnerJumpsLeft = 2;
      this.runnerTailZ = 4;

      // Player cube
      this.runnerCube = new THREE.Mesh(
        new THREE.BoxGeometry(1.0, 1.0, 1.0),
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x0284c7,
          emissiveIntensity: 0.85,
          roughness: 0.2,
        }),
      );
      this.runnerCube.position.set(0, this.runnerY, 0.5);
      this.gameRoot.add(this.runnerCube);

      this.runnerShadow = new THREE.Mesh(
        new THREE.CircleGeometry(0.55, 16),
        new THREE.MeshBasicMaterial({
          color: 0x020617,
          transparent: true,
          opacity: 0.55,
        }),
      );
      this.runnerShadow.rotation.x = -Math.PI / 2;
      this.runnerShadow.position.set(0, 0.06, 0.5);
      this.gameRoot.add(this.runnerShadow);

      // Decorative neon pillars
      for (let i = 0; i < 12; i++) {
        const pillar = new THREE.Mesh(
          new THREE.BoxGeometry(0.6, 6 + (i % 4) * 2, 0.6),
          new THREE.MeshStandardMaterial({
            color: 0x0f172a,
            emissive: 0x10b981,
            emissiveIntensity: 0.35,
          }),
        );
        pillar.position.set(i % 2 === 0 ? -5.5 : 5.5, 2, -i * 8);
        this.detailGroup.add(pillar);
      }

      // Safe starting runway + procedural segments
      this.spawnRunnerSegment(false, 18);
      for (let i = 0; i < 12; i++) {
        this.spawnNextRunnerBatch();
      }
      this.callbacks.onHudDetail('Jump over voids & barriers · Collect coins');
    } else {
      // Space Blaster
      this.camera.position.set(0, 5.2, 8.2);
      this.camera.lookAt(0, 0, -9);
      this.shipX = 0;
      this.shipShield = 3;
      this.fireCooldown = 0;
      this.asteroidSpawnTimer = 0.35;
      this.invulnTimer = 0;

      // Deep-space starfield
      const starCount = 320;
      const positions = new Float32Array(starCount * 3);
      for (let i = 0; i < starCount; i++) {
        positions[i * 3] = (Math.random() - 0.5) * 44;
        positions[i * 3 + 1] = (Math.random() - 0.5) * 24 + 2;
        positions[i * 3 + 2] = -Math.random() * 95 + 10;
      }
      const starGeo = new THREE.BufferGeometry();
      starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      this.spaceStars = new THREE.Points(
        starGeo,
        new THREE.PointsMaterial({ color: 0xe2e8f0, size: 0.28 }),
      );
      this.gameRoot.add(this.spaceStars);

      const gridHelper = new THREE.GridHelper(32, 16, 0x1d4ed8, 0x0f172a);
      gridHelper.position.set(0, -1.6, -24);
      this.detailGroup.add(gridHelper);

      // Player twin-wing starfighter
      this.shipGroup = new THREE.Group();
      const fuselage = new THREE.Mesh(
        new THREE.ConeGeometry(0.55, 2.5, 6),
        new THREE.MeshStandardMaterial({
          color: 0xe2e8f0,
          metalness: 0.65,
          roughness: 0.25,
        }),
      );
      fuselage.rotation.x = -Math.PI / 2;
      this.shipGroup.add(fuselage);

      const wings = new THREE.Mesh(
        new THREE.BoxGeometry(2.8, 0.14, 0.85),
        new THREE.MeshStandardMaterial({
          color: 0x0284c7,
          emissive: 0x0369a1,
          emissiveIntensity: 0.6,
        }),
      );
      wings.position.z = 0.35;
      this.shipGroup.add(wings);

      const thruster = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 10, 10),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
      );
      thruster.position.z = 1.25;
      this.shipGroup.add(thruster);

      this.shipGroup.position.set(0, 0, 2.2);
      this.gameRoot.add(this.shipGroup);
      this.callbacks.onHudDetail('Shields: 3/3 · Steer & Fire lasers at asteroids');
    }
  }

  private spawnRunnerSegment(isGap: boolean, customLen?: number) {
    const length = customLen ?? (isGap ? 3.2 + Math.random() * 1.4 : 6 + Math.random() * 5.5);
    const zCenter = this.runnerTailZ - length / 2;
    let mesh: THREE.Mesh | null = null;
    let barrier: THREE.Mesh | null = null;

    if (!isGap) {
      mesh = new THREE.Mesh(
        new THREE.BoxGeometry(3.4, 0.36, length - 0.12),
        new THREE.MeshStandardMaterial({
          color: 0x0f2537,
          emissive: 0x0ea5e9,
          emissiveIntensity: 0.22,
          roughness: 0.45,
        }),
      );
      mesh.position.set(0, -0.18, zCenter);
      this.gameRoot.add(mesh);

      if (!customLen && length > 7.5 && Math.random() < 0.42) {
        barrier = new THREE.Mesh(
          new THREE.BoxGeometry(2.6, 0.85, 0.65),
          new THREE.MeshStandardMaterial({
            color: 0xf43f5e,
            emissive: 0xe11d48,
            emissiveIntensity: 0.8,
          }),
        );
        barrier.position.set(0, 0.42, zCenter);
        this.gameRoot.add(barrier);
      }

      // Coin arc above tile or barrier
      const coinCount = customLen ? 2 : 3;
      for (let i = 0; i < coinCount; i++) {
        const coin = new THREE.Mesh(
          new THREE.CylinderGeometry(0.32, 0.32, 0.12, 12),
          new THREE.MeshStandardMaterial({
            color: 0xfbbf24,
            emissive: 0xf59e0b,
            emissiveIntensity: 0.9,
          }),
        );
        coin.rotation.x = Math.PI / 2;
        const cz = zCenter - (i - 1) * 1.6;
        const cy = barrier ? 1.8 : 1.05;
        coin.position.set(0, cy, cz);
        this.gameRoot.add(coin);
        this.runnerCoins.push({ mesh: coin, z: cz, y: cy, collected: false });
      }
    } else {
      // Coin above gap to reward jumping
      const coin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.35, 0.35, 0.12, 12),
        new THREE.MeshStandardMaterial({
          color: 0xfbbf24,
          emissive: 0xf59e0b,
          emissiveIntensity: 1.0,
        }),
      );
      coin.rotation.x = Math.PI / 2;
      coin.position.set(0, 2.0, zCenter);
      this.gameRoot.add(coin);
      this.runnerCoins.push({ mesh: coin, z: zCenter, y: 2.0, collected: false });
    }

    this.runnerSegments.push({ z: zCenter, length, isGap, mesh, barrier });
    this.runnerTailZ -= length;
  }

  private spawnNextRunnerBatch() {
    this.spawnRunnerSegment(true);
    this.spawnRunnerSegment(false);
  }

  private handleKeyDown = (e: KeyboardEvent) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.keyInput.left = true;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') this.keyInput.right = true;
    if (e.code === 'ArrowUp' || e.code === 'KeyW') this.keyInput.up = true;
    if (e.code === 'ArrowDown' || e.code === 'KeyS') this.keyInput.down = true;
    if (e.code === 'Space' || e.code === 'Enter') this.keyInput.action = true;
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.keyInput.left = false;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') this.keyInput.right = false;
    if (e.code === 'ArrowUp' || e.code === 'KeyW') this.keyInput.up = false;
    if (e.code === 'ArrowDown' || e.code === 'KeyS') this.keyInput.down = false;
    if (e.code === 'Space' || e.code === 'Enter') this.keyInput.action = false;
  };

  private loop = (now: number) => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);

    // Hardware & driver FPS cap + realistic micro-stutter hitch simulation
    const minFrameMs = 1000 / Math.max(10, this.targetFps);
    if (this.stutterSeverity > 0) {
      if (now < this.stutterUntilTs) {
        return;
      }
      if (now > this.nextStutterTs) {
        const intervalMs = 950 - this.stutterSeverity * 650 + Math.random() * 500;
        this.nextStutterTs = now + intervalMs;
        if (Math.random() < this.stutterSeverity * 0.85) {
          this.stutterUntilTs = now + 75 + this.stutterSeverity * 155;
          return;
        }
      }
    }

    if (now - this.lastRenderTs < minFrameMs * 0.92) {
      return;
    }
    this.lastRenderTs = now;

    const dt = Math.min(0.06, Math.max(0.001, (now - this.lastTickTs) / 1000));
    this.lastTickTs = now;

    // Live FPS readout
    this.fpsFrames++;
    if (now - this.fpsWindowStart >= 450) {
      const measured = Math.round(
        (this.fpsFrames * 1000) / Math.max(1, now - this.fpsWindowStart),
      );
      this.callbacks.onFpsSample(measured);
      this.fpsFrames = 0;
      this.fpsWindowStart = now;
    }

    if (!this.paused && !this.gameOver) {
      this.elapsedSec += dt;
      this.stepSimulation(dt);
    }

    this.renderer.render(this.scene, this.camera);
  };

  private stepSimulation(dt: number) {
    const left = this.input.left || this.keyInput.left;
    const right = this.input.right || this.keyInput.right;
    const up = this.input.up || this.keyInput.up;
    const down = this.input.down || this.keyInput.down;
    const action = this.input.action || this.keyInput.action;

    if (this.gameId === 'neon-racer') {
      const roadSpeed = 24 + Math.min(28, this.elapsedSec * 0.65) + (up ? 8 : 0);
      const steer = (right ? 1 : 0) - (left ? 1 : 0);
      this.racerX = THREE.MathUtils.clamp(this.racerX + steer * 9.5 * dt, -3.7, 3.7);
      this.racerCar.position.x = THREE.MathUtils.lerp(
        this.racerCar.position.x,
        this.racerX,
        14 * dt,
      );
      this.racerCar.rotation.z = THREE.MathUtils.lerp(
        this.racerCar.rotation.z,
        -steer * 0.14,
        12 * dt,
      );

      for (const line of this.racerLines) {
        line.position.z += roadSpeed * dt;
        if (line.position.z > 8) line.position.z -= 104;
      }

      this.racerSpawnTimer -= dt;
      if (this.racerSpawnTimer <= 0) {
        this.racerSpawnTimer = Math.max(0.42, 1.15 - this.elapsedSec * 0.015);
        const laneIdx = Math.floor(Math.random() * 3) - 1;
        const laneX = laneIdx * 3.1;
        const carGroup = new THREE.Group();
        const colors = [0xf43f5e, 0xa855f7, 0xf97316, 0x10b981];
        const col = colors[Math.floor(Math.random() * colors.length)];
        const mesh = new THREE.Mesh(
          new THREE.BoxGeometry(1.75, 0.72, 3.0),
          new THREE.MeshStandardMaterial({
            color: col,
            emissive: col,
            emissiveIntensity: 0.25,
          }),
        );
        mesh.position.y = 0.45;
        carGroup.add(mesh);
        carGroup.position.set(laneX, 0, -78);
        this.gameRoot.add(carGroup);
        this.racerTraffic.push({
          mesh: carGroup,
          lane: laneIdx,
          z: -78,
          speedMul: 0.58 + Math.random() * 0.22,
          passed: false,
        });
      }

      for (let i = this.racerTraffic.length - 1; i >= 0; i--) {
        const t = this.racerTraffic[i];
        t.z += roadSpeed * t.speedMul * dt;
        t.mesh.position.z = t.z;

        if (!t.passed && t.z > this.racerCar.position.z + 1.8) {
          t.passed = true;
          this.score += 15;
        }

        if (
          Math.abs(t.z - this.racerCar.position.z) < 2.6 &&
          Math.abs(t.mesh.position.x - this.racerCar.position.x) < 1.48
        ) {
          this.triggerGameOver(
            `Crashed into highway traffic at ${Math.round(roadSpeed * 4)} km/h`,
          );
          return;
        }

        if (t.z > 14) {
          this.gameRoot.remove(t.mesh);
          t.mesh.traverse((o) => {
            if (o instanceof THREE.Mesh) {
              o.geometry.dispose();
              (o.material as THREE.Material).dispose();
            }
          });
          this.racerTraffic.splice(i, 1);
        }
      }

      this.score += dt * 12;
      this.callbacks.onScore(Math.floor(this.score));
      this.callbacks.onHudDetail(`${Math.round(roadSpeed * 4)} km/h · Dodge traffic`);
    } else if (this.gameId === 'block-runner') {
      const runSpeed = 12.5 + Math.min(10, this.elapsedSec * 0.28);
      const jumpPressed = up || action;
      if (jumpPressed && !this.prevJumpHeld && this.runnerJumpsLeft > 0) {
        this.runnerVy = 12.6;
        this.runnerJumpsLeft--;
      }
      this.prevJumpHeld = jumpPressed;

      if (down && this.runnerY > 0.6) {
        this.runnerVy -= 42 * dt;
      }

      this.runnerVy -= 30 * dt;
      this.runnerY += this.runnerVy * dt;

      // Advance floor segments & coins toward player (+Z)
      const deltaZ = runSpeed * dt;
      this.runnerTailZ += deltaZ;

      let overGround = false;
      for (let i = this.runnerSegments.length - 1; i >= 0; i--) {
        const seg = this.runnerSegments[i];
        seg.z += deltaZ;
        if (seg.mesh) seg.mesh.position.z = seg.z;
        if (seg.barrier) seg.barrier.position.z = seg.z;

        const halfLen = seg.length / 2;
        if (!seg.isGap && Math.abs(seg.z - 0.5) <= halfLen + 0.35) {
          overGround = true;
        }
        if (
          seg.barrier &&
          Math.abs(seg.z - 0.5) < 0.72 &&
          this.runnerY < 1.32
        ) {
          this.triggerGameOver('Hit neon barrier block!');
          return;
        }

        if (seg.z - halfLen > 12) {
          if (seg.mesh) {
            this.gameRoot.remove(seg.mesh);
            seg.mesh.geometry.dispose();
            (seg.mesh.material as THREE.Material).dispose();
          }
          if (seg.barrier) {
            this.gameRoot.remove(seg.barrier);
            seg.barrier.geometry.dispose();
            (seg.barrier.material as THREE.Material).dispose();
          }
          this.runnerSegments.splice(i, 1);
        }
      }

      while (this.runnerTailZ > -68) {
        this.spawnNextRunnerBatch();
      }

      if (overGround && this.runnerY <= 0.55 && this.runnerVy <= 0) {
        this.runnerY = 0.55;
        this.runnerVy = 0;
        this.runnerJumpsLeft = 2;
      }

      if (this.runnerY < -4.2) {
        this.triggerGameOver('Fell into track void!');
        return;
      }

      this.runnerCube.position.y = this.runnerY;
      this.runnerCube.rotation.x -= deltaZ * 0.45;
      this.runnerShadow.visible = overGround && this.runnerY >= 0.4;
      const shScale = Math.max(0.3, 1 - (this.runnerY - 0.55) * 0.18);
      this.runnerShadow.scale.set(shScale, shScale, 1);

      for (let i = this.runnerCoins.length - 1; i >= 0; i--) {
        const c = this.runnerCoins[i];
        c.z += deltaZ;
        c.mesh.position.z = c.z;
        c.mesh.rotation.z += dt * 4;
        if (
          !c.collected &&
          Math.abs(c.z - 0.5) < 0.9 &&
          Math.abs(c.y - this.runnerY) < 1.05
        ) {
          c.collected = true;
          c.mesh.visible = false;
          this.score += 25;
        }
        if (c.z > 10) {
          this.gameRoot.remove(c.mesh);
          c.mesh.geometry.dispose();
          (c.mesh.material as THREE.Material).dispose();
          this.runnerCoins.splice(i, 1);
        }
      }

      this.score += dt * 8;
      this.callbacks.onScore(Math.floor(this.score));
      this.callbacks.onHudDetail(
        `Speed ${runSpeed.toFixed(1)} m/s · Double-jump ready`,
      );
    } else {
      // Space Blaster
      const steerX = (right ? 1 : 0) - (left ? 1 : 0);
      this.shipX = THREE.MathUtils.clamp(this.shipX + steerX * 11 * dt, -7.2, 7.2);
      this.shipGroup.position.x = THREE.MathUtils.lerp(
        this.shipGroup.position.x,
        this.shipX,
        14 * dt,
      );
      this.shipGroup.rotation.z = THREE.MathUtils.lerp(
        this.shipGroup.rotation.z,
        -steerX * 0.35,
        12 * dt,
      );

      if (this.invulnTimer > 0) {
        this.invulnTimer -= dt;
        this.shipGroup.visible = Math.floor(this.invulnTimer * 14) % 2 === 0;
      } else {
        this.shipGroup.visible = true;
      }

      if (this.spaceStars) {
        const posAttr = this.spaceStars.geometry.getAttribute(
          'position',
        ) as THREE.BufferAttribute;
        for (let i = 0; i < posAttr.count; i++) {
          let z = posAttr.getZ(i) + 18 * dt;
          if (z > 10) z = -85;
          posAttr.setZ(i, z);
        }
        posAttr.needsUpdate = true;
      }

      this.fireCooldown -= dt;
      if ((action || up) && this.fireCooldown <= 0) {
        this.fireCooldown = 0.18;
        [-0.75, 0.75].forEach((offsetX) => {
          const laser = new THREE.Mesh(
            new THREE.BoxGeometry(0.14, 0.14, 1.1),
            new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
          );
          laser.position.set(this.shipGroup.position.x + offsetX, 0, 1.2);
          this.gameRoot.add(laser);
          this.spaceLasers.push({
            mesh: laser,
            x: laser.position.x,
            z: laser.position.z,
          });
        });
      }

      for (let i = this.spaceLasers.length - 1; i >= 0; i--) {
        const l = this.spaceLasers[i];
        l.z -= 44 * dt;
        l.mesh.position.z = l.z;
        if (l.z < -72) {
          this.gameRoot.remove(l.mesh);
          l.mesh.geometry.dispose();
          (l.mesh.material as THREE.Material).dispose();
          this.spaceLasers.splice(i, 1);
        }
      }

      this.asteroidSpawnTimer -= dt;
      if (this.asteroidSpawnTimer <= 0) {
        this.asteroidSpawnTimer = Math.max(0.32, 0.92 - this.elapsedSec * 0.012);
        const large = Math.random() < 0.35;
        const radius = large ? 1.15 : 0.68;
        const ast = new THREE.Mesh(
          new THREE.DodecahedronGeometry(radius, 0),
          new THREE.MeshStandardMaterial({
            color: large ? 0x94a3b8 : 0x64748b,
            emissive: 0xf97316,
            emissiveIntensity: 0.12,
            roughness: 0.85,
          }),
        );
        const ax = (Math.random() - 0.5) * 14;
        ast.position.set(ax, 0, -68);
        this.gameRoot.add(ast);
        this.spaceAsteroids.push({
          mesh: ast,
          x: ax,
          y: 0,
          z: -68,
          speed: 14 + Math.min(14, this.elapsedSec * 0.35) + (large ? -2 : 2),
          radius,
          hp: large ? 2 : 1,
          rotSpeedX: (Math.random() - 0.5) * 3,
          rotSpeedY: (Math.random() - 0.5) * 3,
        });
      }

      for (let i = this.spaceAsteroids.length - 1; i >= 0; i--) {
        const a = this.spaceAsteroids[i];
        a.z += a.speed * dt;
        a.mesh.position.z = a.z;
        a.mesh.rotation.x += a.rotSpeedX * dt;
        a.mesh.rotation.y += a.rotSpeedY * dt;

        let destroyed = false;
        for (let j = this.spaceLasers.length - 1; j >= 0; j--) {
          const l = this.spaceLasers[j];
          if (
            Math.abs(l.z - a.z) < a.radius + 0.7 &&
            Math.abs(l.x - a.x) < a.radius + 0.35
          ) {
            this.gameRoot.remove(l.mesh);
            l.mesh.geometry.dispose();
            (l.mesh.material as THREE.Material).dispose();
            this.spaceLasers.splice(j, 1);

            a.hp--;
            if (a.hp <= 0) {
              this.score += a.radius > 1 ? 40 : 20;
              destroyed = true;
              break;
            }
          }
        }

        if (destroyed) {
          this.gameRoot.remove(a.mesh);
          a.mesh.geometry.dispose();
          (a.mesh.material as THREE.Material).dispose();
          this.spaceAsteroids.splice(i, 1);
          continue;
        }

        if (
          this.invulnTimer <= 0 &&
          Math.abs(a.z - this.shipGroup.position.z) < a.radius + 1.0 &&
          Math.abs(a.x - this.shipGroup.position.x) < a.radius + 1.05
        ) {
          this.shipShield--;
          this.invulnTimer = 1.25;
          this.gameRoot.remove(a.mesh);
          a.mesh.geometry.dispose();
          (a.mesh.material as THREE.Material).dispose();
          this.spaceAsteroids.splice(i, 1);
          if (this.shipShield <= 0) {
            this.shipGroup.visible = true;
            this.triggerGameOver('Starfighter shields depleted by asteroid!');
            return;
          }
          continue;
        }

        if (a.z > 10) {
          this.gameRoot.remove(a.mesh);
          a.mesh.geometry.dispose();
          (a.mesh.material as THREE.Material).dispose();
          this.spaceAsteroids.splice(i, 1);
        }
      }

      this.score += dt * 4;
      this.callbacks.onScore(Math.floor(this.score));
      this.callbacks.onHudDetail(
        `Shields: ${'●'.repeat(this.shipShield)}${'○'.repeat(3 - this.shipShield)} · Wave active`,
      );
    }
  }

  private triggerGameOver(summary: string) {
    this.gameOver = true;
    const finalScore = Math.floor(this.score);
    this.callbacks.onScore(finalScore);
    this.callbacks.onGameOver(finalScore, summary);
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.resizeObserver?.disconnect();
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.clearWorld();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
