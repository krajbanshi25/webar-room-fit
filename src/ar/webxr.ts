import {
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Quaternion,
  RingGeometry,
  Vector3,
  type Group,
  type PerspectiveCamera,
  type Scene,
  type WebGLRenderer,
} from "three";

// Markerless placement on Android: Chrome's WebXR "immersive-ar" session with
// hit testing against the floor ARCore has detected. The page stays visible
// on top of the camera view through the DOM overlay, which is where the label
// and buttons live.

export async function webxrSupported(): Promise<boolean> {
  if (!window.isSecureContext || !navigator.xr) return false;
  try {
    return await navigator.xr.isSessionSupported("immersive-ar");
  } catch {
    return false;
  }
}

export interface PlacementCallbacks {
  /** Floor found (true) or lost (false); used to swap the instructions. */
  onSurface(found: boolean): void;
  onPlaced(): void;
  onEnd(): void;
}

export interface Placement {
  end(): void;
  /** Turns the piece by `radians` about the vertical axis. */
  rotate(radians: number): void;
}

function reticle(): Mesh {
  const ring = new Mesh(
    new RingGeometry(0.11, 0.13, 48).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthTest: false }),
  );
  ring.matrixAutoUpdate = false;
  ring.visible = false;
  ring.renderOrder = 20;
  return ring;
}

export async function startPlacement(opts: {
  renderer: WebGLRenderer;
  scene: Scene;
  camera: PerspectiveCamera;
  stage: Group;
  overlay: HTMLElement;
  callbacks: PlacementCallbacks;
}): Promise<Placement> {
  const { renderer, scene, camera, stage, overlay, callbacks } = opts;
  const session = await navigator.xr!.requestSession("immersive-ar", {
    requiredFeatures: ["hit-test"],
    optionalFeatures: ["dom-overlay"],
    domOverlay: { root: overlay },
  });

  renderer.xr.enabled = true;
  renderer.xr.setReferenceSpaceType("local");
  await renderer.xr.setSession(session);

  const viewerSpace = await session.requestReferenceSpace("viewer");
  const hitSource = await session.requestHitTestSource?.({ space: viewerSpace });
  if (!hitSource) {
    await session.end();
    throw new Error("Hit testing isn't available in this session");
  }

  const ring = reticle();
  scene.add(ring);
  stage.visible = false;
  let surface = false;
  let placed = false;
  const hitPose = new Matrix4();
  const pos = new Vector3(), quat = new Quaternion(), scl = new Vector3();

  const place = () => {
    if (!ring.visible) return;
    hitPose.decompose(pos, quat, scl);
    stage.position.copy(pos);
    if (!placed) {
      // Face the person on first placement; keep their own rotation after that.
      const cam = renderer.xr.getCamera();
      const toViewer = new Vector3().setFromMatrixPosition(cam.matrixWorld).sub(pos);
      stage.rotation.set(0, Math.atan2(toViewer.x, toViewer.z), 0);
    }
    stage.visible = true;
    placed = true;
    callbacks.onPlaced();
  };
  session.addEventListener("select", place);

  // Buttons in the overlay shouldn't also count as a tap on the floor.
  const swallow = (e: Event) => e.preventDefault();
  overlay.querySelectorAll("button").forEach((b) => b.addEventListener("beforexrselect", swallow));

  // Two-finger twist on the overlay turns the piece.
  let twist: number | null = null;
  const angle = (t: TouchList) => Math.atan2(t[1]!.clientY - t[0]!.clientY, t[1]!.clientX - t[0]!.clientX);
  const onTouch = (e: TouchEvent) => {
    if (e.touches.length !== 2) return void (twist = null);
    const a = angle(e.touches);
    if (twist !== null && placed) stage.rotation.y -= a - twist;
    twist = a;
  };
  overlay.addEventListener("touchstart", onTouch);
  overlay.addEventListener("touchmove", onTouch);
  overlay.addEventListener("touchend", onTouch);

  renderer.setAnimationLoop((_t, frame?: XRFrame) => {
    if (frame) {
      const space = renderer.xr.getReferenceSpace()!;
      const hit = frame.getHitTestResults(hitSource)[0];
      const pose = hit?.getPose(space);
      ring.visible = !!pose;
      if (pose) {
        hitPose.fromArray(pose.transform.matrix);
        ring.matrix.copy(hitPose);
      }
      if (!!pose !== surface) {
        surface = !!pose;
        callbacks.onSurface(surface);
      }
    }
    renderer.render(scene, camera);
  });

  const cleanup = () => {
    hitSource.cancel();
    scene.remove(ring);
    ring.geometry.dispose();
    overlay.removeEventListener("touchstart", onTouch);
    overlay.removeEventListener("touchmove", onTouch);
    overlay.removeEventListener("touchend", onTouch);
    overlay.querySelectorAll("button").forEach((b) => b.removeEventListener("beforexrselect", swallow));
    renderer.setAnimationLoop(null);
    renderer.xr.enabled = false;
    stage.position.set(0, 0, 0);
    stage.rotation.set(0, 0, 0);
    stage.visible = true;
    callbacks.onEnd();
  };
  session.addEventListener("end", cleanup, { once: true });

  return {
    end: () => void session.end().catch(() => undefined),
    rotate: (r) => (stage.rotation.y += r),
  };
}
