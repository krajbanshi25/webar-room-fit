import {
  ACESFilmicToneMapping,
  DirectionalLight,
  EquirectangularReflectionMapping,
  Group,
  HemisphereLight,
  Mesh,
  VSMShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  SRGBColorSpace,
  Scene,
  ShadowMaterial,
  TextureLoader,
  Vector3,
  WebGLRenderer,
} from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { CSS2DRenderer } from "three/examples/jsm/renderers/CSS2DRenderer.js";
import { Dimensions } from "./dimensions";
import type { LoadedPiece } from "./models";

/**
 * The in-page 3D view, and the owner of the WebGL renderer. The WebXR session
 * borrows the same renderer, scene and `stage` group, so lighting and shadow
 * are identical in the room and on the page.
 */
export class Viewer {
  readonly renderer: WebGLRenderer;
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(35, 1, 0.05, 50);
  /** Holds the current piece and its shadow catcher. Moved around in AR. */
  readonly stage = new Group();
  readonly dimensions = new Dimensions();
  readonly controls: OrbitControls;
  readonly sun: DirectionalLight;
  current: LoadedPiece | null = null;

  private readonly labels = new CSS2DRenderer();
  private readonly container: HTMLElement;
  private readonly floor: Mesh;
  private paused = false;

  constructor(container: HTMLElement) {
    this.container = container;
    const r = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: false });
    r.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    r.toneMapping = ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    r.shadowMap.enabled = true;
    // VSM rather than PCF: since r18x three.js does PCF with hardware depth
    // comparison, which on iOS Safari shades the whole floor and the model.
    // VSM samples an ordinary texture and gives soft edges everywhere.
    r.shadowMap.type = VSMShadowMap;
    r.setClearColor(0, 0);
    this.renderer = r;
    container.append(r.domElement);
    this.labels.domElement.className = "labels";
    container.append(this.labels.domElement);

    this.scene.add(new HemisphereLight(0xffffff, 0x8a8178, 0.6));
    const sun = new DirectionalLight(0xfff4e8, 1.6);
    sun.position.set(1.6, 3.2, 2.2);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.radius = 6;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.02;
    const cam = sun.shadow.camera;
    cam.left = cam.bottom = -1.6;
    cam.right = cam.top = 1.6;
    cam.near = 0.5;
    cam.far = 8;
    sun.target = this.stage;
    this.sun = sun;
    this.stage.add(sun);

    // A transparent floor that only shows the shadow, so the piece sits on the
    // page background here and on the real floor in AR.
    this.floor = new Mesh(new PlaneGeometry(6, 6), new ShadowMaterial({ opacity: 0.28 }));
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.receiveShadow = true;
    this.stage.add(this.floor, this.dimensions.group);
    this.scene.add(this.stage);

    this.controls = new OrbitControls(this.camera, r.domElement);
    this.controls.enableDamping = true;
    this.controls.enablePan = false;
    this.controls.maxPolarAngle = Math.PI * 0.49;
    this.controls.minDistance = 0.6;
    this.controls.maxDistance = 8;

    new ResizeObserver(() => this.resize()).observe(container);
    this.resize();
    r.setAnimationLoop(() => this.frame());
  }

  async loadEnvironment(url: string) {
    const tex = await new TextureLoader().loadAsync(url);
    tex.mapping = EquirectangularReflectionMapping;
    tex.colorSpace = SRGBColorSpace;
    const pmrem = new PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromEquirectangular(tex).texture;
    this.scene.environmentIntensity = 0.9;
    tex.dispose();
    pmrem.dispose();
  }

  show(loaded: LoadedPiece, { reframe = true } = {}) {
    if (this.current) this.stage.remove(this.current.root);
    this.current = loaded;
    this.stage.add(loaded.root);
    this.dimensions.set(loaded.size);
    if (reframe) this.frameView(loaded.size);
  }

  /** Three-quarter view from slightly above, the way furniture is photographed. */
  frameView(size: Vector3) {
    const radius = size.length() / 2;
    const fov = (this.camera.fov * Math.PI) / 180;
    const fit = Math.max(1, 1 / this.camera.aspect) * 1.3;
    const dist = (radius / Math.sin(fov / 2)) * fit;
    const dir = new Vector3(0.62, 0.42, 1).normalize();
    this.controls.target.set(0, size.y * 0.42, 0);
    this.camera.position.copy(this.controls.target).addScaledVector(dir, dist);
    this.controls.update();
  }

  setDimensionsVisible(visible: boolean) {
    this.dimensions.group.visible = visible;
  }

  /** Stops the page render loop while an AR session drives the renderer. */
  pause(p: boolean) {
    this.paused = p;
    this.labels.domElement.hidden = p;
    if (!p) {
      this.renderer.setAnimationLoop(() => this.frame());
      this.resize();
    }
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.container;
    if (!w || !h || this.renderer.xr.isPresenting) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.labels.setSize(w, h);
  }

  /** Renders one frame now (for screenshots and the first paint). */
  frame() {
    if (this.paused) return;
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    if (this.dimensions.group.visible) this.labels.render(this.scene, this.camera);
  }
}
