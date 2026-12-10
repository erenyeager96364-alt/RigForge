import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import {
  CSS3DObject,
  CSS3DRenderer,
} from 'three/addons/renderers/CSS3DRenderer.js';
import {
  buildSamsungS26UltraModel,
  BuiltPhoneModel,
  PHONE_DIMS,
  PhoneFinishId,
} from './phoneModel';
import { createContactShadowTexture } from './textures';

export type PhoneCameraPreset = 'front' | 'hero' | 'rear' | 'spen';

const CAMERA_PRESETS: Record<
  PhoneCameraPreset,
  { pos: THREE.Vector3; target: THREE.Vector3 }
> = {
  front: {
    pos: new THREE.Vector3(0, 0.0, 5.15),
    target: new THREE.Vector3(0, -0.05, 0),
  },
  hero: {
    pos: new THREE.Vector3(2.25, 0.55, 4.45),
    target: new THREE.Vector3(0, -0.05, 0),
  },
  rear: {
    pos: new THREE.Vector3(-1.2, 0.65, -4.1),
    target: new THREE.Vector3(0.24, 0.52, 0),
  },
  spen: {
    pos: new THREE.Vector3(-1.85, -1.25, 3.35),
    target: new THREE.Vector3(-0.45, -1.15, 0),
  },
};

// Pre-allocated math helpers for zero GC inside render ticks
const _vec3 = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class PhoneStageEngine {
  private container: HTMLElement;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private cssRenderer: CSS3DRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private phone: BuiltPhoneModel;
  private phonePortalEl: HTMLDivElement;
  private phoneCssObj: CSS3DObject;
  private shadowTex: THREE.CanvasTexture;
  private shadowGeo: THREE.PlaneGeometry;
  private shadowMat: THREE.MeshBasicMaterial;
  private pmremEnv: THREE.Texture | null = null;

  private camGoalPos = new THREE.Vector3().copy(CAMERA_PRESETS.front.pos);
  private camGoalTarget = new THREE.Vector3().copy(CAMERA_PRESETS.front.target);
  private camTransitioning = false;
  private sPenTarget = 0;
  private sPenCurrent = 0;
  private liveScreenEnabled = true;

  private disposed = false;
  private renderBusy = false;
  private renderDirty = false;
  private frameId = 0;
  private lastTickTime = performance.now();

  constructor(
    container: HTMLElement,
    initialFinish: PhoneFinishId = 'violet',
    onContextLostChange?: (lost: boolean) => void,
  ) {
    this.container = container;
    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 600;
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.position = 'absolute';
    this.renderer.domElement.style.inset = '0';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // CSS3D Layer for interactive OS screen projected onto the 3D S26 Ultra display
    this.cssRenderer = new CSS3DRenderer();
    this.cssRenderer.setSize(width, height);
    this.cssRenderer.domElement.style.position = 'absolute';
    this.cssRenderer.domElement.style.inset = '0';
    this.cssRenderer.domElement.style.pointerEvents = 'none';
    this.cssRenderer.domElement.style.overflow = 'hidden';
    container.appendChild(this.cssRenderer.domElement);

    const screenPixW = 390;
    const screenPixH = Math.round(
      screenPixW * (PHONE_DIMS.screenHeight / PHONE_DIMS.screenWidth),
    );
    this.phonePortalEl = document.createElement('div');
    this.phonePortalEl.style.width = `${screenPixW}px`;
    this.phonePortalEl.style.height = `${screenPixH}px`;
    this.phonePortalEl.style.overflow = 'hidden';
    this.phonePortalEl.style.backfaceVisibility = 'hidden';
    this.phonePortalEl.style.pointerEvents = 'auto';
    this.phonePortalEl.style.borderRadius = '22px';
    this.phonePortalEl.style.background = '#090c14';

    this.phoneCssObj = new CSS3DObject(this.phonePortalEl);
    const cssScale = PHONE_DIMS.screenWidth / screenPixW;
    this.phoneCssObj.scale.set(cssScale, cssScale, cssScale);
    this.phoneCssObj.position.set(0, 0, PHONE_DIMS.depth / 2 + 0.0024);

    // Scene & Studio Environment
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#090d16');
    this.scene.fog = new THREE.FogExp2('#090d16', 0.045);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    try {
      const roomEnv = new RoomEnvironment();
      this.pmremEnv = pmrem.fromScene(roomEnv, 0.04).texture;
      this.scene.environment = this.pmremEnv;
      roomEnv.dispose();
    } finally {
      pmrem.dispose();
    }

    // 3-Point Studio Lighting + Softboxes
    const hemiLight = new THREE.HemisphereLight('#c4d8ff', '#1c1816', 0.85);
    this.scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#fff2e0', 2.2);
    keyLight.position.set(4.2, 5.8, 5.5);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 16;
    keyLight.shadow.camera.left = -3.2;
    keyLight.shadow.camera.right = 3.2;
    keyLight.shadow.camera.top = 3.2;
    keyLight.shadow.camera.bottom = -3.2;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#8bb8ff', 1.45);
    rimLight.position.set(-4.5, 2.2, -4.8);
    this.scene.add(rimLight);

    if (!this.isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const softboxLeft = new THREE.RectAreaLight('#e8f0ff', 3.4, 3.2, 5.5);
      softboxLeft.position.set(-4.4, 1.4, 2.8);
      softboxLeft.lookAt(0, 0, 0);
      this.scene.add(softboxLeft);

      const softboxRight = new THREE.RectAreaLight('#fff5e6', 2.6, 2.8, 5.0);
      softboxRight.position.set(4.6, -0.6, -2.5);
      softboxRight.lookAt(0, 0, 0);
      this.scene.add(softboxRight);
    }

    // Build Samsung Galaxy S26 Ultra
    const maxAniso = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
    this.phone = buildSamsungS26UltraModel(maxAniso, initialFinish, () => {
      this.requestRender();
    });
    this.scene.add(this.phone.group);
    this.scene.add(this.phoneCssObj);

    // Contact shadow grounding plane below the phone
    this.shadowTex = createContactShadowTexture();
    this.shadowGeo = new THREE.PlaneGeometry(3.1, 2.4);
    this.shadowMat = new THREE.MeshBasicMaterial({
      map: this.shadowTex,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    const shadowPlane = new THREE.Mesh(this.shadowGeo, this.shadowMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.set(0, -PHONE_DIMS.height / 2 - 0.38, 0);
    this.scene.add(shadowPlane);

    // Camera & OrbitControls
    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 50);
    this.fitFrontCameraToViewport(width, height, true);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enablePan = false;
    this.controls.minDistance = 2.6;
    this.controls.maxDistance = 9.5;
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.08;
    this.controls.target.copy(this.camGoalTarget);

    this.controls.addEventListener('start', () => {
      // Cancel scripted transitions so user orbit never fights manual controls
      this.camTransitioning = false;
    });
    this.controls.addEventListener('change', () => {
      this.requestRender();
    });

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.renderer.domElement.addEventListener(
      'webglcontextlost',
      this.onContextLost,
    );
    this.renderer.domElement.addEventListener(
      'webglcontextrestored',
      this.onContextRestored,
    );
    this.contextLostCb = onContextLostChange;

    window.addEventListener('resize', this.handleResize);
    this.requestRender();
  }

  private contextLostCb?: (lost: boolean) => void;

  private onContextLost = (e: Event) => {
    e.preventDefault();
    this.contextLostCb?.(true);
  };

  private onContextRestored = () => {
    this.contextLostCb?.(false);
    this.requestRender();
  };

  private fitFrontCameraToViewport(
    width: number,
    height: number,
    snapImmediately: boolean,
  ) {
    const aspect = Math.max(0.45, width / Math.max(1, height));
    const vFov = THREE.MathUtils.degToRad(42);
    const tanHalfV = Math.tan(vFov / 2);
    const tanHalfH = tanHalfV * aspect;

    // Fit full S26 Ultra height comfortably above bottom control dock (~76% height)
    const distV = PHONE_DIMS.height / 2 / (tanHalfV * 0.74);
    const distH = PHONE_DIMS.width / 2 / (tanHalfH * 0.84);
    const dist = Math.max(distV, distH, 4.4);

    CAMERA_PRESETS.front.pos.set(0, -0.06, dist);
    CAMERA_PRESETS.front.target.set(0, -0.1, 0);

    if (snapImmediately) {
      this.camera.position.copy(CAMERA_PRESETS.front.pos);
      this.camGoalPos.copy(CAMERA_PRESETS.front.pos);
      this.camGoalTarget.copy(CAMERA_PRESETS.front.target);
    }
  }

  public getPortalElement(): HTMLDivElement {
    return this.phonePortalEl;
  }

  public setFinish(finish: PhoneFinishId) {
    this.phone.setFinish(finish);
    this.phone.setWallpaperVariant(
      finish === 'black' || finish === 'amber' ? 'obsidian' : 'violet',
    );
    this.requestRender();
  }

  public setLiveScreenEnabled(enabled: boolean) {
    this.liveScreenEnabled = enabled;
    this.phone.setScreenLiveMode(enabled);
    this.requestRender();
  }

  public setSPenEjected(ejected: boolean) {
    this.sPenTarget = ejected ? 1 : 0;
    this.requestRender();
  }

  public setCameraPreset(preset: PhoneCameraPreset) {
    if (preset === 'front') {
      const w = this.container.clientWidth || 800;
      const h = this.container.clientHeight || 600;
      this.fitFrontCameraToViewport(w, h, false);
    }
    const cfg = CAMERA_PRESETS[preset];
    this.camGoalPos.copy(cfg.pos);
    this.camGoalTarget.copy(cfg.target);
    this.camTransitioning = true;
    this.requestRender();
  }

  public handleResize = () => {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.cssRenderer.setSize(width, height);
    this.requestRender();
  };

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  public requestRender() {
    if (this.disposed) return;
    if (this.renderBusy) {
      this.renderDirty = true;
      return;
    }
    this.renderBusy = true;
    this.frameId = window.requestAnimationFrame(() => {
      if (this.disposed) return;
      this.renderDirty = false;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTickTime) / 1000));
      this.lastTickTime = now;

      let keepAnimating = false;

      // Smooth damped camera preset transitions
      if (this.camTransitioning) {
        if (this.isSoftwareGl) {
          this.camera.position.copy(this.camGoalPos);
          this.controls.target.copy(this.camGoalTarget);
          this.camTransitioning = false;
        } else {
          const factor = 1 - Math.exp(-7.5 * dt);
          this.camera.position.lerp(this.camGoalPos, factor);
          this.controls.target.lerp(this.camGoalTarget, factor);
          if (
            this.camera.position.distanceToSquared(this.camGoalPos) < 0.0004 &&
            this.controls.target.distanceToSquared(this.camGoalTarget) < 0.0004
          ) {
            this.camera.position.copy(this.camGoalPos);
            this.controls.target.copy(this.camGoalTarget);
            this.camTransitioning = false;
          } else {
            keepAnimating = true;
          }
        }
      }

      // Smooth damped S Pen slide out/in
      if (Math.abs(this.sPenCurrent - this.sPenTarget) > 0.002) {
        this.sPenCurrent = this.isSoftwareGl
          ? this.sPenTarget
          : THREE.MathUtils.damp(this.sPenCurrent, this.sPenTarget, 8.5, dt);
        if (Math.abs(this.sPenCurrent - this.sPenTarget) <= 0.002) {
          this.sPenCurrent = this.sPenTarget;
        } else {
          keepAnimating = true;
        }
        this.phone.setSPenEjection(this.sPenCurrent);
      }

      const moved = this.controls.update();
      if (moved && !this.isSoftwareGl) {
        keepAnimating = true;
      }

      // Show live CSS3D OS display only when viewing the front face
      _vec3.copy(this.camera.position).sub(this.phoneCssObj.position);
      const showFrontCss = this.liveScreenEnabled && _vec3.z > 0.08;
      this.phoneCssObj.visible = showFrontCss;
      this.phonePortalEl.style.display = showFrontCss ? 'block' : 'none';
      this.phone.setScreenLiveMode(showFrontCss);

      this.renderer.render(this.scene, this.camera);
      if (showFrontCss) {
        this.cssRenderer.render(this.scene, this.camera);
      }

      const done = () => {
        this.renderBusy = false;
        if (this.renderDirty || keepAnimating) {
          this.requestRender();
        }
      };

      if (this.isSoftwareGl) {
        this.afterDraw(done);
      } else {
        done();
      }
    });
  }

  public dispose() {
    this.disposed = true;
    window.cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener(
      'webglcontextlost',
      this.onContextLost,
    );
    this.renderer.domElement.removeEventListener(
      'webglcontextrestored',
      this.onContextRestored,
    );

    this.controls.dispose();
    this.phone.dispose();
    this.shadowTex.dispose();
    this.shadowGeo.dispose();
    this.shadowMat.dispose();
    this.pmremEnv?.dispose();
    this.renderer.dispose();

    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
    if (this.cssRenderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.cssRenderer.domElement);
    }
  }
}
