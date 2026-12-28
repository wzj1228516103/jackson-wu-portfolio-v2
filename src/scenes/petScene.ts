import * as THREE from "three";
import type { PetMood } from "../types";
import { disposeObject3D, type InteractiveSceneController, type SceneMountContext } from "./sceneContract";

function createFloorHaloTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 120);
  grad.addColorStop(0, "rgba(204, 255, 54, 0.36)");
  grad.addColorStop(0.55, "rgba(180, 240, 30, 0.12)");
  grad.addColorStop(1, "rgba(16, 17, 15, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

class PetFaceScreen {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  readonly texture: THREE.CanvasTexture;

  constructor() {
    this.canvas = document.createElement("canvas");
    this.canvas.width = 256;
    this.canvas.height = 256;
    this.ctx = this.canvas.getContext("2d")!;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.draw("idle", 0, 0, 0, 0, 0);
  }

  draw(
    mood: PetMood,
    elapsed: number,
    blinkScale: number,
    gazeX: number,
    gazeY: number,
    audioLevel: number
  ): void {
    const ctx = this.ctx;
    ctx.fillStyle = "#080907";
    ctx.fillRect(0, 0, 256, 256);

    const accent = mood === "error" ? "#ffb662" : "#ccff36";
    const glowColor = mood === "error" ? "rgba(255, 182, 98, 0.45)" : "rgba(204, 255, 54, 0.48)";

    // Subtle visor waveform across lower face
    const waveAmp = mood === "speaking"
      ? 14 + audioLevel * 18
      : mood === "listening"
        ? 10 + audioLevel * 22
        : mood === "thinking"
          ? 7
          : 4;
    ctx.save();
    ctx.strokeStyle = glowColor;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let x = 22; x <= 234; x += 6) {
      const norm = (x - 22) / 212;
      const env = Math.sin(norm * Math.PI);
      const y = 178 + Math.sin(norm * 16 + elapsed * (mood === "idle" ? 3 : 8)) * waveAmp * env;
      if (x === 22) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();

    const ox = gazeX * 14;
    const oy = gazeY * 10;
    const leftX = 88 + ox;
    const rightX = 168 + ox;
    const eyeY = 112 + oy;

    ctx.save();
    ctx.fillStyle = accent;
    ctx.strokeStyle = accent;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 18;

    if (mood === "speaking") {
      // Happy expressive ^ ^ eyes
      ctx.lineWidth = 9;
      ctx.lineCap = "round";
      for (const ex of [leftX, rightX]) {
        ctx.beginPath();
        ctx.arc(ex, eyeY + 8, 20, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      }
    } else if (mood === "thinking") {
      // Animated scanning dot-matrix / pulsing bars
      const phase = Math.floor(elapsed * 4.5) % 3;
      for (let i = 0; i < 3; i++) {
        ctx.globalAlpha = i === phase ? 1 : 0.35;
        ctx.beginPath();
        ctx.arc(92 + i * 36 + ox * 0.6, eyeY, i === phase ? 12 : 8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (mood === "error") {
      // Concerned slanted eyes
      ctx.lineWidth = 8;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(leftX - 16, eyeY - 8);
      ctx.lineTo(leftX + 14, eyeY + 6);
      ctx.moveTo(rightX + 16, eyeY - 8);
      ctx.lineTo(rightX - 14, eyeY + 6);
      ctx.stroke();
    } else {
      // Idle or Listening glowing oval eyes with natural blink
      const h = Math.max(4, (mood === "listening" ? 44 : 38) * blinkScale);
      const w = mood === "listening" ? 24 : 20;
      for (const ex of [leftX, rightX]) {
        ctx.beginPath();
        ctx.roundRect(ex - w / 2, eyeY - h / 2, w, h, w / 2);
        ctx.fill();
      }
    }

    // Mouth / dotted smile / speaking equalizer
    if (mood === "speaking") {
      const bars = 5;
      for (let i = 0; i < bars; i++) {
        const bh = 6 + Math.abs(Math.sin(elapsed * 12 + i * 1.1)) * (14 + audioLevel * 12);
        ctx.beginPath();
        ctx.roundRect(102 + i * 12 + ox * 0.4, 162 - bh / 2, 6, bh, 3);
        ctx.fill();
      }
    } else if (mood === "listening") {
      // Concentric listening pulse dot
      const r = 6 + Math.sin(elapsed * 7) * 2.5 + audioLevel * 5;
      ctx.beginPath();
      ctx.arc(128 + ox * 0.4, 162, r, 0, Math.PI * 2);
      ctx.fill();
    } else if (mood === "error") {
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(128 + ox * 0.4, 174, 14, Math.PI * 1.18, Math.PI * 1.82);
      ctx.stroke();
    } else {
      // Dotted cute smile matching design concept
      const dots: [number, number][] = [
        [-16, -2],
        [-8, 3],
        [0, 5],
        [8, 3],
        [16, -2],
      ];
      for (const [dx, dy] of dots) {
        ctx.beginPath();
        ctx.arc(128 + dx + ox * 0.4, 158 + dy + oy * 0.3, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
    this.texture.needsUpdate = true;
  }

  dispose(): void {
    this.texture.dispose();
  }
}

class CoiledCableCurve extends THREE.Curve<THREE.Vector3> {
  constructor() {
    super();
  }
  getPoint(t: number, target = new THREE.Vector3()): THREE.Vector3 {
    // Starts at right earcup bottom, coils downward gracefully
    const x = 0.85 - t * 0.55 + Math.cos(t * Math.PI * 16) * 0.095;
    const y = -0.35 - t * 1.08 + Math.sin(t * Math.PI * 2) * 0.08;
    const z = 0.08 + Math.sin(t * Math.PI * 16) * 0.095 + t * 0.28;
    return target.set(x, y, z);
  }
}

export function createScene(ctx: SceneMountContext): InteractiveSceneController {
  const { scene, camera, width, height, onPetInteract } = ctx;
  scene.background = new THREE.Color("#050b15");
  scene.fog = null;

  camera.fov = 34;
  camera.position.set(0, 0.2, 5.55);
  camera.aspect = width / Math.max(1, height);
  camera.lookAt(0, -0.04, 0);
  camera.updateProjectionMatrix();

  const root = new THREE.Group();
  scene.add(root);

  // Studio rim lighting for matte ivory + anodized headphone metal + lime bounce
  const hemi = new THREE.HemisphereLight("#f5f0e2", "#21261a", 0.95);
  root.add(hemi);

  const keyLight = new THREE.DirectionalLight("#fff8ea", 1.75);
  keyLight.position.set(3.2, 4.5, 4.2);
  root.add(keyLight);

  const limeUnderLight = new THREE.PointLight("#ccff36", 3.4, 5.5, 1.5);
  limeUnderLight.position.set(0, -1.3, 0.8);
  root.add(limeUnderLight);

  const rimBack = new THREE.DirectionalLight("#d6ff66", 0.75);
  rimBack.position.set(-3.5, 2.5, -3.5);
  root.add(rimBack);

  // Glowing floor reflection halo
  const floorHalo = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 1.8),
    new THREE.MeshBasicMaterial({ map: createFloorHaloTexture(), transparent: true, depthWrite: false })
  );
  floorHalo.rotation.x = -Math.PI / 2;
  floorHalo.position.set(0, -1.42, 0);
  root.add(floorHalo);

  // 3D Glowing Audio Waveform Ribbons behind pet
  const wavePointsCount = 72;
  const waveGeo1 = new THREE.BufferGeometry();
  const wavePos1 = new Float32Array(wavePointsCount * 3);
  waveGeo1.setAttribute("position", new THREE.BufferAttribute(wavePos1, 3));
  const waveMat1 = new THREE.LineBasicMaterial({ color: "#ccff36", transparent: true, opacity: 0.88 });
  const waveLine1 = new THREE.Line(waveGeo1, waveMat1);
  waveLine1.position.set(0, 0.12, -1.15);
  root.add(waveLine1);

  const waveGeo2 = new THREE.BufferGeometry();
  const wavePos2 = new Float32Array(wavePointsCount * 3);
  waveGeo2.setAttribute("position", new THREE.BufferAttribute(wavePos2, 3));
  const waveMat2 = new THREE.LineBasicMaterial({ color: "#9ee820", transparent: true, opacity: 0.42 });
  const waveLine2 = new THREE.Line(waveGeo2, waveMat2);
  waveLine2.position.set(0, -0.05, -1.35);
  root.add(waveLine2);

  // === Main Pet Assembly ===
  const petPivot = new THREE.Group();
  root.add(petPivot);

  const shellMat = new THREE.MeshStandardMaterial({
    color: "#ece5d3",
    roughness: 0.34,
    metalness: 0.06,
  });
  const innerEarMat = new THREE.MeshStandardMaterial({ color: "#22211d", roughness: 0.7 });
  const leatherMat = new THREE.MeshStandardMaterial({ color: "#1c1d1a", roughness: 0.75, metalness: 0.15 });
  const metalMat = new THREE.MeshStandardMaterial({ color: "#5e5c55", metalness: 0.86, roughness: 0.26 });
  const limeTagMat = new THREE.MeshStandardMaterial({
    color: "#ccff36",
    emissive: "#a6e617",
    emissiveIntensity: 0.45,
    roughness: 0.35,
  });
  const earRingMat = new THREE.MeshBasicMaterial({ color: "#ccff36" });

  // Spherical-ovoid robotic cat body
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.92, 36, 28), shellMat);
  body.scale.set(1.04, 0.96, 0.94);
  petPivot.add(body);

  // Pointed Cat Ears
  const earGeo = new THREE.ConeGeometry(0.28, 0.5, 4);
  const earInnerGeo = new THREE.ConeGeometry(0.16, 0.34, 4);
  for (const side of [-1, 1]) {
    const ear = new THREE.Group();
    ear.position.set(side * 0.56, 0.76, 0.04);
    ear.rotation.z = -side * 0.32;
    ear.rotation.y = side * 0.2;
    const outer = new THREE.Mesh(earGeo, shellMat);
    outer.scale.set(1.05, 1, 0.6);
    const inner = new THREE.Mesh(earInnerGeo, innerEarMat);
    inner.scale.set(1, 1, 0.45);
    inner.position.set(0, -0.02, 0.07);
    ear.add(outer, inner);
    petPivot.add(ear);
  }

  // Curved Glossy Face Visor with live CanvasTexture
  const faceScreen = new PetFaceScreen();
  const visorBezel = new THREE.Mesh(
    new THREE.SphereGeometry(0.84, 32, 24),
    new THREE.MeshStandardMaterial({ color: "#141612", roughness: 0.2, metalness: 0.4 })
  );
  visorBezel.scale.set(0.95, 0.82, 0.48);
  visorBezel.position.set(0, 0.02, 0.53);
  petPivot.add(visorBezel);

  const facePlane = new THREE.Mesh(
    new THREE.CircleGeometry(0.7, 36),
    new THREE.MeshBasicMaterial({ map: faceScreen.texture })
  );
  facePlane.scale.set(1.04, 0.9, 1);
  facePlane.position.set(0, 0.02, 0.945);
  petPivot.add(facePlane);

  // Chin status indicator bar
  const chinLed = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.032, 0.04), earRingMat);
  chinLed.position.set(0, -0.78, 0.48);
  petPivot.add(chinLed);

  // Cute Floating Paw Feet underneath with dark paw beans
  const pawGroupL = new THREE.Group();
  const pawGroupR = new THREE.Group();
  for (const [grp, side] of [[pawGroupL, -1], [pawGroupR, 1]] as const) {
    grp.position.set(side * 0.46, -0.82, 0.42);
    const pawBall = new THREE.Mesh(new THREE.SphereGeometry(0.2, 18, 16), shellMat);
    pawBall.scale.set(1.05, 0.85, 0.95);
    grp.add(pawBall);

    const mainPad = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 10), innerEarMat);
    mainPad.position.set(0, -0.03, 0.16);
    mainPad.scale.set(1.2, 0.9, 0.4);
    grp.add(mainPad);
    for (const [bx, by] of [[-0.06, 0.055], [0, 0.075], [0.06, 0.055]]) {
      const bean = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), innerEarMat);
      bean.position.set(bx, by, 0.17);
      grp.add(bean);
    }
    petPivot.add(grp);
  }

  // === Studio Over-Ear Headphones ===
  const headband = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.11, 16, 40, Math.PI), leatherMat);
  headband.position.set(0, 0.16, 0);
  petPivot.add(headband);

  for (const side of [-1, 1]) {
    const cup = new THREE.Group();
    cup.position.set(side * 1.04, 0.04, 0.02);
    cup.rotation.z = side * 0.08;

    // Plush ear cushion
    const cushion = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.14, 14, 28), leatherMat);
    cushion.rotation.y = Math.PI / 2;
    cup.add(cushion);

    // Metallic outer shell
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, 0.22, 28), metalMat);
    shell.rotation.z = Math.PI / 2;
    shell.position.x = side * 0.14;
    cup.add(shell);

    // Glowing lime LED accent ring around ear cup
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.022, 10, 32), earRingMat);
    ring.rotation.y = Math.PI / 2;
    ring.position.x = side * 0.255;
    cup.add(ring);

    // Knurled volume dial on right ear cup + lime woven tag
    if (side === 1) {
      const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.14, 24), metalMat);
      dial.rotation.z = Math.PI / 2;
      dial.position.x = 0.29;
      cup.add(dial);

      const tag = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.24, 0.12), limeTagMat);
      tag.position.set(0.12, -0.46, 0.04);
      tag.rotation.z = -0.18;
      cup.add(tag);
    }
    petPivot.add(cup);
  }

  // Coiled Audio Cable dangling from right ear cup
  const cableGeo = new THREE.TubeGeometry(new CoiledCableCurve(), 140, 0.028, 8, false);
  const cable = new THREE.Mesh(cableGeo, leatherMat);
  petPivot.add(cable);

  // Interactive click target
  const clickableMeshes: THREE.Object3D[] = [body, visorBezel, facePlane];
  const raycaster = new THREE.Raycaster();
  const tapVec = new THREE.Vector2();

  // State
  let mood: PetMood = "idle";
  let audioLevel = 0;
  let currentRotX = 0;
  let currentRotY = 0;
  let dragYaw = 0;
  let bounceVel = 0;
  let bounceOffset = 0;
  let nextBlinkAt = 2.6;
  let blinkElapsed = 0;
  let faceTick = 0;

  return {
    update(dt, elapsed, pointer) {
      const clampedDt = Math.min(dt, 0.05);

      // Gentle pointer follow + mood tilt
      const moodTiltZ = mood === "thinking" ? Math.sin(elapsed * 2.2) * 0.12 : mood === "listening" ? 0.08 : 0;
      const targetRotY = THREE.MathUtils.clamp(dragYaw + pointer.x * 0.32, -0.55, 0.55);
      const targetRotX = THREE.MathUtils.clamp(pointer.y * 0.22, -0.28, 0.28);
      currentRotY = THREE.MathUtils.lerp(currentRotY, targetRotY, 1 - Math.exp(-clampedDt * 6));
      currentRotX = THREE.MathUtils.lerp(currentRotX, targetRotX, 1 - Math.exp(-clampedDt * 6));

      // Happy bounce spring
      bounceVel -= bounceOffset * 38 * clampedDt;
      bounceVel *= Math.exp(-clampedDt * 7.5);
      bounceOffset += bounceVel * clampedDt;

      const hoverBob = Math.sin(elapsed * (mood === "speaking" ? 4.2 : 2.1)) * 0.075;
      petPivot.position.y = 0.14 + hoverBob + bounceOffset;
      petPivot.rotation.set(currentRotX, currentRotY, THREE.MathUtils.lerp(petPivot.rotation.z, moodTiltZ, clampedDt * 5));

      // Paws gently float out of phase
      pawGroupL.position.y = -0.82 + Math.sin(elapsed * 2.4 + 0.8) * 0.035;
      pawGroupR.position.y = -0.82 + Math.sin(elapsed * 2.4 + 2.1) * 0.035;

      // Ear LED & under-glow reflect mood
      if (mood === "error") {
        earRingMat.color.set("#ffb662");
        limeUnderLight.color.set("#ffb662");
        limeUnderLight.intensity = 2.6;
      } else {
        earRingMat.color.set("#ccff36");
        limeUnderLight.color.set("#ccff36");
        const pulse = mood === "listening" || mood === "speaking"
          ? 3.8 + audioLevel * 2.4 + Math.sin(elapsed * 8) * 0.7
          : 2.9 + Math.sin(elapsed * 2.2) * 0.35;
        limeUnderLight.intensity = pulse;
      }

      // Natural blinking
      let blinkScale = 1;
      if (elapsed >= nextBlinkAt) {
        blinkElapsed += clampedDt;
        const duration = 0.18;
        if (blinkElapsed < duration) {
          blinkScale = Math.abs(1 - (blinkElapsed / duration) * 2);
        } else {
          blinkElapsed = 0;
          nextBlinkAt = elapsed + 2.8 + Math.random() * 2.4;
        }
      }

      // Redraw face screen at ~30fps for crisp animation & low CPU
      faceTick += clampedDt;
      if (faceTick >= 0.032) {
        faceTick = 0;
        const syntheticAudio = mood === "speaking"
          ? Math.max(audioLevel, 0.35 + Math.abs(Math.sin(elapsed * 11)) * 0.55)
          : audioLevel;
        faceScreen.draw(mood, elapsed, blinkScale, pointer.x, pointer.y, syntheticAudio);
      }

      // Update 3D glowing waveform ribbons behind pet
      const amp = mood === "listening"
        ? 0.24 + audioLevel * 0.55
        : mood === "speaking"
          ? 0.28 + Math.abs(Math.sin(elapsed * 9)) * 0.28
          : mood === "thinking"
            ? 0.16
            : 0.12;
      const speed = mood === "idle" ? 2.6 : 6.2;
      const p1 = waveGeo1.getAttribute("position") as THREE.BufferAttribute;
      const p2 = waveGeo2.getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i < wavePointsCount; i++) {
        const t = i / (wavePointsCount - 1);
        const x = (t - 0.5) * 6.8;
        const env = Math.sin(t * Math.PI);
        const y1 = Math.sin(t * 18 + elapsed * speed) * amp * env
          + Math.sin(t * 34 - elapsed * speed * 1.4) * amp * 0.38 * env;
        const y2 = Math.cos(t * 14 - elapsed * speed * 0.85) * amp * 0.72 * env;
        p1.setXYZ(i, x, y1, 0);
        p2.setXYZ(i, x, y2, 0);
      }
      p1.needsUpdate = true;
      p2.needsUpdate = true;
    },

    resize(w, h) {
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
    },

    onPointerDrag(dx) {
      dragYaw = THREE.MathUtils.clamp(dragYaw + dx * 0.006, -0.5, 0.5);
    },

    onPointerTap(ndcX, ndcY) {
      tapVec.set(ndcX, ndcY);
      raycaster.setFromCamera(tapVec, camera);
      if (raycaster.intersectObjects(clickableMeshes, false).length > 0) {
        bounceVel = 2.2;
        onPetInteract?.();
      }
    },

    setPetMood(nextMood, level) {
      mood = nextMood;
      audioLevel = THREE.MathUtils.clamp(level, 0, 1);
      if (nextMood === "listening" || nextMood === "speaking") {
        bounceVel = Math.max(bounceVel, 1.1);
      }
    },

    resetView() {
      dragYaw = 0;
    },

    dispose() {
      faceScreen.dispose();
      scene.remove(root);
      disposeObject3D(root);
    },
  };
}
