import * as THREE from "three";
import type { CoreLayerId } from "../types";
import { disposeObject3D, type InteractiveSceneController, type SceneMountContext } from "./sceneContract";

function createRoundedSquareShape(size: number, radius: number): THREE.Shape {
  const half = size / 2;
  const r = Math.min(radius, half);
  const shape = new THREE.Shape();
  shape.moveTo(-half + r, -half);
  shape.lineTo(half - r, -half);
  shape.quadraticCurveTo(half, -half, half, -half + r);
  shape.lineTo(half, half - r);
  shape.quadraticCurveTo(half, half, half - r, half);
  shape.lineTo(-half + r, half);
  shape.quadraticCurveTo(-half, half, -half, half - r);
  shape.lineTo(-half, -half + r);
  shape.quadraticCurveTo(-half, -half, -half + r, -half);
  return shape;
}

function createJwMarkTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, 256, 256);
  ctx.fillStyle = "#164aff";
  ctx.font = "900 72px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("JW", 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPcbTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#0b1a4a";
  ctx.fillRect(0, 0, 512, 512);

  // Subtle cobalt grid
  ctx.strokeStyle = "rgba(48, 114, 255, 0.25)";
  ctx.lineWidth = 1;
  for (let i = 16; i < 512; i += 24) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  // Gold radiating traces from center die
  ctx.strokeStyle = "#e8be5a";
  ctx.lineWidth = 3;
  for (let side = 0; side < 4; side++) {
    ctx.save();
    ctx.translate(256, 256);
    ctx.rotate((side * Math.PI) / 2);
    for (let i = -7; i <= 7; i++) {
      const startX = i * 11;
      const endX = i * 24;
      ctx.beginPath();
      ctx.moveTo(startX, -76);
      ctx.lineTo(startX, -118);
      ctx.lineTo(endX, -152);
      ctx.lineTo(endX, -210);
      ctx.stroke();
      ctx.fillStyle = "#f4d27d";
      ctx.beginPath();
      ctx.arc(endX, -214, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Center processor socket frame
  ctx.strokeStyle = "#69b0ff";
  ctx.lineWidth = 4;
  ctx.strokeRect(174, 174, 164, 164);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFloorGlowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 122);
  grad.addColorStop(0, "rgba(70, 150, 255, 0.42)");
  grad.addColorStop(0.55, "rgba(22, 74, 255, 0.16)");
  grad.addColorStop(1, "rgba(5, 11, 21, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createScene(ctx: SceneMountContext): InteractiveSceneController {
  const { scene, camera, width, height, onCoreLayerSelect } = ctx;
  scene.background = new THREE.Color("#050b15");
  scene.fog = new THREE.FogExp2("#050b15", 0.032);

  camera.fov = 34;
  camera.position.set(4.95, 3.45, 5.25);
  camera.aspect = width / Math.max(1, height);
  camera.lookAt(0, 0.12, 0);
  camera.updateProjectionMatrix();

  const root = new THREE.Group();
  scene.add(root);

  const stack = new THREE.Group();
  root.add(stack);

  // R2 Night-Studio Moody Cobalt + Warm Desk-Lamp Rim Lighting
  const hemi = new THREE.HemisphereLight("#8cc8ff", "#1a2030", 1.15);
  root.add(hemi);

  const keyLight = new THREE.DirectionalLight("#e8f2ff", 1.85);
  keyLight.position.set(4.8, 7.5, 5.8);
  root.add(keyLight);

  const cobaltCoreGlow = new THREE.PointLight("#4695ff", 5.2, 7.5, 1.4);
  cobaltCoreGlow.position.set(0, 0.1, 1.2);
  root.add(cobaltCoreGlow);

  const amberStudioRim = new THREE.DirectionalLight("#ffbb66", 0.95);
  amberStudioRim.position.set(5.5, 2.5, -3.5);
  root.add(amberStudioRim);

  const coolBackRim = new THREE.DirectionalLight("#70bbff", 1.05);
  coolBackRim.position.set(-4.8, 3.5, -4.5);
  root.add(coolBackRim);

  // Soft floor caustic/contact shadow
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(4.2, 4.2),
    new THREE.MeshBasicMaterial({ map: createFloorGlowTexture(), transparent: true, depthWrite: false })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = -1.45;
  stack.add(shadowPlane);

  const screwMat = new THREE.MeshStandardMaterial({ color: "#b6becb", metalness: 0.92, roughness: 0.22 });
  const plateShape = createRoundedSquareShape(2.15, 0.24);
  const cornerOffsets: [number, number][] = [
    [-0.84, -0.84],
    [0.84, -0.84],
    [-0.84, 0.84],
    [0.84, 0.84],
  ];

  const layerGroups: Record<CoreLayerId, THREE.Group> = {
    lid: new THREE.Group(),
    heatsink: new THREE.Group(),
    processor: new THREE.Group(),
    base: new THREE.Group(),
  };
  const layerHighlights: Record<CoreLayerId, THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial> = {} as never;
  const raycastMeshes: THREE.Object3D[] = [];

  function bindLayer(id: CoreLayerId, group: THREE.Group, highlightMat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial) {
    group.traverse((child) => {
      child.userData.coreLayerId = id;
      if ((child as THREE.Mesh).isMesh) raycastMeshes.push(child);
    });
    layerHighlights[id] = highlightMat;
    stack.add(group);
  }

  // === LAYER 0: Top Glass Lid ===
  const lidGroup = layerGroups.lid;
  const lidGeo = new THREE.ExtrudeGeometry(plateShape, {
    depth: 0.16,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 4,
  });
  lidGeo.rotateX(Math.PI / 2);
  lidGeo.center();

  const lidMat = new THREE.MeshPhysicalMaterial({
    color: "#eef4ff",
    metalness: 0.1,
    roughness: 0.06,
    transparent: true,
    opacity: 0.46,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    reflectivity: 0.95,
    emissive: "#164aff",
    emissiveIntensity: 0.04,
  });
  lidGroup.add(new THREE.Mesh(lidGeo, lidMat));

  // Etched JW logo on glass top
  const jwMark = new THREE.Mesh(
    new THREE.PlaneGeometry(0.68, 0.68),
    new THREE.MeshBasicMaterial({ map: createJwMarkTexture(), transparent: true })
  );
  jwMark.rotation.x = -Math.PI / 2;
  jwMark.position.y = 0.125;
  lidGroup.add(jwMark);

  // Corner hex bolts + vertical stainless alignment pins
  for (const [cx, cz] of cornerOffsets) {
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.06, 6), screwMat);
    bolt.position.set(cx, 0.11, cz);
    lidGroup.add(bolt);

    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.42, 10), screwMat);
    pin.position.set(cx, -0.24, cz);
    lidGroup.add(pin);
  }
  bindLayer("lid", lidGroup, lidMat);

  // === LAYER 1: Machined Aluminum Heatsink ===
  const hsGroup = layerGroups.heatsink;
  const hsGeo = new THREE.ExtrudeGeometry(plateShape, {
    depth: 0.12,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.025,
    bevelSegments: 3,
  });
  hsGeo.rotateX(Math.PI / 2);
  hsGeo.center();

  const hsMat = new THREE.MeshStandardMaterial({
    color: "#cdd4df",
    metalness: 0.86,
    roughness: 0.25,
    emissive: "#164aff",
    emissiveIntensity: 0.02,
  });
  hsGroup.add(new THREE.Mesh(hsGeo, hsMat));

  // 11 precision parallel aluminum fins
  const finGeo = new THREE.BoxGeometry(1.62, 0.24, 0.055);
  for (let i = -5; i <= 5; i++) {
    const fin = new THREE.Mesh(finGeo, hsMat);
    fin.position.set(0, 0.15, i * 0.14);
    hsGroup.add(fin);
  }
  for (const [cx, cz] of cornerOffsets) {
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.16, 16), screwMat);
    collar.position.set(cx, 0.04, cz);
    hsGroup.add(collar);
  }
  bindLayer("heatsink", hsGroup, hsMat);

  // === LAYER 2: Cobalt Core Processor Module ===
  const procGroup = layerGroups.processor;
  const cobaltGeo = new THREE.ExtrudeGeometry(plateShape, {
    depth: 0.2,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 3,
  });
  cobaltGeo.rotateX(Math.PI / 2);
  cobaltGeo.center();

  const cobaltMat = new THREE.MeshPhysicalMaterial({
    color: "#164aff",
    metalness: 0.15,
    roughness: 0.14,
    transparent: true,
    opacity: 0.86,
    clearcoat: 0.95,
    emissive: "#1035c7",
    emissiveIntensity: 0.18,
  });
  procGroup.add(new THREE.Mesh(cobaltGeo, cobaltMat));

  // PCB surface with gold circuit traces
  const pcbPlane = new THREE.Mesh(
    new THREE.BoxGeometry(1.78, 0.05, 1.78),
    new THREE.MeshStandardMaterial({ map: createPcbTexture(), roughness: 0.35, metalness: 0.45 })
  );
  pcbPlane.position.y = 0.12;
  procGroup.add(pcbPlane);

  // Central silicon processor die
  const dieCollar = new THREE.Mesh(
    new THREE.BoxGeometry(0.72, 0.07, 0.72),
    new THREE.MeshStandardMaterial({ color: "#d9b04c", metalness: 0.9, roughness: 0.24 })
  );
  dieCollar.position.y = 0.16;
  procGroup.add(dieCollar);

  const dieCore = new THREE.Mesh(
    new THREE.BoxGeometry(0.58, 0.09, 0.58),
    new THREE.MeshStandardMaterial({ color: "#151c2e", metalness: 0.75, roughness: 0.18 })
  );
  dieCore.position.y = 0.18;
  procGroup.add(dieCore);

  // Animated cyan data pulse ring around processor
  const pulseRingMat = new THREE.MeshBasicMaterial({ color: "#80e5ff", transparent: true, opacity: 0.75 });
  const pulseRing = new THREE.Mesh(new THREE.RingGeometry(0.46, 0.5, 4), pulseRingMat);
  pulseRing.rotation.x = -Math.PI / 2;
  pulseRing.rotation.z = Math.PI / 4;
  pulseRing.position.y = 0.175;
  procGroup.add(pulseRing);
  bindLayer("processor", procGroup, cobaltMat);

  // === LAYER 3: Precision Anodized Chassis Base ===
  const baseGroup = layerGroups.base;
  const baseGeo = new THREE.ExtrudeGeometry(plateShape, {
    depth: 0.4,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 3,
  });
  baseGeo.rotateX(Math.PI / 2);
  baseGeo.center();

  const baseMat = new THREE.MeshStandardMaterial({
    color: "#383e49",
    metalness: 0.8,
    roughness: 0.32,
    emissive: "#164aff",
    emissiveIntensity: 0.02,
  });
  baseGroup.add(new THREE.Mesh(baseGeo, baseMat));

  // Recessed interior socket floor + 7x7 gold vertical pins
  const socketBed = new THREE.Mesh(
    new THREE.BoxGeometry(1.52, 0.06, 1.52),
    new THREE.MeshStandardMaterial({ color: "#181c24", roughness: 0.7 })
  );
  socketBed.position.y = 0.22;
  baseGroup.add(socketBed);

  const goldPinMat = new THREE.MeshStandardMaterial({ color: "#e8be5a", metalness: 0.94, roughness: 0.2 });
  const pinGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.2, 6);
  for (let ix = -3; ix <= 3; ix++) {
    for (let iz = -3; iz <= 3; iz++) {
      const pin = new THREE.Mesh(pinGeo, goldPinMat);
      pin.position.set(ix * 0.19, 0.32, iz * 0.19);
      baseGroup.add(pin);
    }
  }

  // Front ports: USB-C & Cobalt USB-A + side vent slots
  const portDark = new THREE.MeshStandardMaterial({ color: "#0b0e14", roughness: 0.5 });
  const usbC = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.075, 0.05), portDark);
  usbC.position.set(-0.22, -0.02, 1.09);
  baseGroup.add(usbC);

  const usbA = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.13, 0.05), portDark);
  usbA.position.set(0.28, -0.02, 1.09);
  baseGroup.add(usbA);
  const usbATongue = new THREE.Mesh(
    new THREE.BoxGeometry(0.26, 0.04, 0.055),
    new THREE.MeshStandardMaterial({ color: "#164aff", roughness: 0.3 })
  );
  usbATongue.position.set(0.28, 0.01, 1.095);
  baseGroup.add(usbATongue);

  for (let v = -5; v <= 5; v++) {
    const vent = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.2, 0.045), portDark);
    vent.position.set(-1.1, -0.02, v * 0.12);
    baseGroup.add(vent);
  }
  bindLayer("base", baseGroup, baseMat);

  // Explode & interaction state
  let targetExplode = 0.58;
  let currentExplode = 0.58;
  let targetYaw = 0;
  let targetPitch = 0;
  let currentYaw = 0;
  let currentPitch = 0;
  let selectedLayer: CoreLayerId | null = "processor";
  const raycaster = new THREE.Raycaster();
  const tapVec = new THREE.Vector2();

  // Closed & exploded Y coordinates
  const closedY: Record<CoreLayerId, number> = {
    lid: 0.58,
    heatsink: 0.32,
    processor: 0.02,
    base: -0.44,
  };
  const explodedY: Record<CoreLayerId, number> = {
    lid: 1.52,
    heatsink: 0.62,
    processor: -0.22,
    base: -1.04,
  };

  const layerIds: CoreLayerId[] = ["lid", "heatsink", "processor", "base"];

  return {
    update(dt, elapsed, pointer) {
      const clampedDt = Math.min(dt, 0.05);
      currentExplode = THREE.MathUtils.lerp(currentExplode, targetExplode, 1 - Math.exp(-clampedDt * 7.5));

      const desiredYaw = targetYaw + pointer.x * 0.08 + Math.sin(elapsed * 0.45) * 0.06;
      const desiredPitch = THREE.MathUtils.clamp(targetPitch + pointer.y * 0.05, -0.26, 0.32);
      currentYaw = THREE.MathUtils.lerp(currentYaw, desiredYaw, 1 - Math.exp(-clampedDt * 6));
      currentPitch = THREE.MathUtils.lerp(currentPitch, desiredPitch, 1 - Math.exp(-clampedDt * 6));

      stack.rotation.y = currentYaw;
      stack.rotation.x = currentPitch;

      for (let i = 0; i < layerIds.length; i++) {
        const id = layerIds[i];
        const group = layerGroups[id];
        const baseY = THREE.MathUtils.lerp(closedY[id], explodedY[id], currentExplode);
        const floatY = Math.sin(elapsed * 1.6 + i * 0.9) * 0.025 * currentExplode;
        const focusBoost = selectedLayer === id ? 0.06 : 0;
        group.position.y = baseY + floatY + focusBoost;

        const mat = layerHighlights[id];
        const baseEmissive = id === "processor" ? 0.18 : 0.02;
        const targetEmissive = selectedLayer === id ? baseEmissive + 0.24 : baseEmissive;
        mat.emissiveIntensity = THREE.MathUtils.lerp(
          mat.emissiveIntensity,
          targetEmissive,
          1 - Math.exp(-clampedDt * 8)
        );
      }

      pulseRingMat.opacity = 0.45 + 0.45 * Math.sin(elapsed * 3.2);
    },

    resize(w, h) {
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
    },

    onPointerDrag(dx, dy) {
      targetYaw += dx * 0.007;
      targetPitch = THREE.MathUtils.clamp(targetPitch + dy * 0.0045, -0.25, 0.3);
    },

    onPointerTap(ndcX, ndcY) {
      tapVec.set(ndcX, ndcY);
      raycaster.setFromCamera(tapVec, camera);
      const hits = raycaster.intersectObjects(raycastMeshes, false);
      const layerId = hits[0]?.object?.userData?.coreLayerId as CoreLayerId | undefined;
      if (layerId) {
        selectedLayer = layerId;
        onCoreLayerSelect?.(layerId);
      }
    },

    setHighlightedTarget(targetId) {
      if (targetId === "lid" || targetId === "heatsink" || targetId === "processor" || targetId === "base") {
        selectedLayer = targetId;
      }
    },

    setExplode(value) {
      targetExplode = THREE.MathUtils.clamp(value, 0, 1);
    },

    resetView() {
      targetYaw = 0;
      targetPitch = 0;
      targetExplode = 0;
    },

    dispose() {
      scene.remove(root);
      disposeObject3D(root);
      scene.fog = null;
    },
  };
}
