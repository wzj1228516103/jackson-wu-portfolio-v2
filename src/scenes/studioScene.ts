import * as THREE from "three";
import type { StudioHotspotId } from "../types";
import { disposeObject3D, type InteractiveSceneController, type SceneMountContext } from "./sceneContract";

function createWoodTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#2b1d14";
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 16; i++) {
    const y = i * 32;
    ctx.fillStyle = i % 2 === 0 ? "#312117" : "#261810";
    ctx.fillRect(0, y, 512, 30);
    ctx.fillStyle = "rgba(12, 7, 4, 0.55)";
    ctx.fillRect(0, y + 30, 512, 2);
    for (let g = 0; g < 6; g++) {
      ctx.strokeStyle = "rgba(255, 190, 120, 0.045)";
      ctx.beginPath();
      ctx.moveTo(0, y + 5 + g * 4);
      ctx.bezierCurveTo(160, y + g * 4, 340, y + 8 + g * 4, 512, y + 4 + g * 4);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createCitySkylineTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext("2d")!;

  const sky = ctx.createLinearGradient(0, 0, 0, 320);
  sky.addColorStop(0, "#051024");
  sky.addColorStop(0.55, "#0c2246");
  sky.addColorStop(1, "#123461");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 512, 320);

  // Soft city horizon glow
  const glow = ctx.createRadialGradient(310, 260, 20, 310, 260, 220);
  glow.addColorStop(0, "rgba(62, 160, 255, 0.36)");
  glow.addColorStop(1, "rgba(10, 25, 50, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 512, 320);

  const buildings = [
    { x: 18, w: 46, h: 150 },
    { x: 70, w: 58, h: 190 },
    { x: 136, w: 40, h: 135 },
    { x: 184, w: 62, h: 215 },
    { x: 254, w: 48, h: 175 },
    { x: 310, w: 42, h: 255, spire: true },
    { x: 360, w: 58, h: 195 },
    { x: 426, w: 46, h: 160 },
    { x: 476, w: 34, h: 130 },
  ];

  for (const b of buildings) {
    const top = 320 - b.h;
    ctx.fillStyle = "#081730";
    ctx.fillRect(b.x, top, b.w, b.h);
    if (b.spire) {
      ctx.fillStyle = "#5fc8ff";
      ctx.fillRect(b.x + b.w / 2 - 1.5, top - 34, 3, 34);
    }
    for (let wy = top + 10; wy < 305; wy += 12) {
      for (let wx = b.x + 6; wx < b.x + b.w - 8; wx += 9) {
        const hash = Math.sin(wx * 12.9898 + wy * 78.233) * 43758.5453;
        const frac = hash - Math.floor(hash);
        if (frac > 0.42) {
          ctx.fillStyle = frac > 0.88 ? "#ffd18a" : frac > 0.65 ? "#72d4ff" : "rgba(110, 195, 255, 0.45)";
          ctx.fillRect(wx, wy, 4, 6);
        }
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCodeScreenTexture(variant: 0 | 1): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#0b1424";
  ctx.fillRect(0, 0, 512, 320);

  // Top bar & sidebar
  ctx.fillStyle = "#101e36";
  ctx.fillRect(0, 0, 512, 24);
  ctx.fillRect(0, 24, 72, 296);

  ctx.fillStyle = "#ffb662";
  ctx.beginPath();
  ctx.arc(16, 12, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#5ec4ff";
  ctx.beginPath();
  ctx.arc(30, 12, 4, 0, Math.PI * 2);
  ctx.fill();

  const colors = variant === 0
    ? ["#69c6ff", "#ffb662", "#9be7b0", "#dbe8ff", "#ff8d7a"]
    : ["#9be7b0", "#69c6ff", "#ffd27d", "#c9b3ff", "#dbe8ff"];

  for (let row = 0; row < 18; row++) {
    const y = 42 + row * 14;
    const indent = ((row * 3 + variant * 2) % 4) * 16;
    let x = 92 + indent;
    const segs = 2 + ((row + variant) % 3);
    for (let s = 0; s < segs; s++) {
      const w = 28 + (((row + 1) * (s + 3) * 17) % 86);
      if (x + w > 488) break;
      ctx.fillStyle = colors[(row + s) % colors.length];
      ctx.globalAlpha = 0.84;
      ctx.fillRect(x, y, w, 6);
      x += w + 10;
    }
  }
  ctx.globalAlpha = 1;

  // Glow accent panel
  ctx.strokeStyle = "rgba(110, 200, 255, 0.25)";
  ctx.lineWidth = 2;
  ctx.strokeRect(4, 4, 504, 312);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createScene(ctx: SceneMountContext): InteractiveSceneController {
  const { scene, camera, width, height, onStudioHotspot } = ctx;
  scene.background = new THREE.Color("#050b15");
  scene.fog = new THREE.FogExp2("#050b15", 0.036);

  camera.fov = 38;
  camera.position.set(5.45, 3.8, 6.1);
  camera.aspect = width / Math.max(1, height);
  camera.lookAt(0, 0.9, 0);
  camera.updateProjectionMatrix();

  const root = new THREE.Group();
  scene.add(root);

  // Orbit pivot for smooth damped drag
  const diorama = new THREE.Group();
  root.add(diorama);

  // Lighting: cool night ambient + moonlight through window + warm amber desk lamp
  const hemi = new THREE.HemisphereLight("#6fa4eb", "#2c1e14", 1.15);
  diorama.add(hemi);

  const moonLight = new THREE.DirectionalLight("#70b9ff", 1.55);
  moonLight.position.set(-2.2, 4.4, -3.5);
  diorama.add(moonLight);

  const lampPoint = new THREE.PointLight("#ffae4a", 7.2, 8.2, 1.35);
  lampPoint.position.set(0.75, 1.58, -0.45);
  diorama.add(lampPoint);

  const rimFill = new THREE.DirectionalLight("#ffc57a", 0.72);
  rimFill.position.set(4.8, 2.6, 4.2);
  diorama.add(rimFill);

  const woodTex = createWoodTexture();

  // Floor platform (cutaway diamond-beveled base + warm underglow rim)
  const floorBase = new THREE.Mesh(
    new THREE.BoxGeometry(3.8, 0.16, 3.6),
    new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.65, metalness: 0.08 })
  );
  floorBase.position.set(0, -0.08, 0);
  diorama.add(floorBase);

  const trimMat = new THREE.MeshStandardMaterial({
    color: "#ffb662",
    emissive: "#ff9a2e",
    emissiveIntensity: 1.5,
    roughness: 0.3,
  });
  const frontTrim = new THREE.Mesh(new THREE.BoxGeometry(3.84, 0.035, 0.04), trimMat);
  frontTrim.position.set(0, -0.15, 1.81);
  diorama.add(frontTrim);
  const rightTrim = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.035, 3.64), trimMat);
  rightTrim.position.set(1.91, -0.15, 0);
  diorama.add(rightTrim);

  // Woven rug under desk chair
  const rug = new THREE.Mesh(
    new THREE.BoxGeometry(2.15, 0.025, 1.55),
    new THREE.MeshStandardMaterial({ color: "#3d3735", roughness: 0.95 })
  );
  rug.position.set(-0.22, 0.014, 0.48);
  diorama.add(rug);

  // Architectural Walls (Left wall & Back window frame wall)
  const wallMat = new THREE.MeshStandardMaterial({ color: "#151d2b", roughness: 0.85, metalness: 0.08 });
  const frameMat = new THREE.MeshStandardMaterial({ color: "#1d2738", roughness: 0.55, metalness: 0.35 });

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.9, 3.6), wallMat);
  leftWall.position.set(-1.84, 1.45, 0);
  diorama.add(leftWall);

  // Back wall bottom sill + top header + mullions framing city window
  const backBottom = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.72, 0.16), wallMat);
  backBottom.position.set(0, 0.36, -1.72);
  diorama.add(backBottom);
  const backTop = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.28, 0.16), frameMat);
  backTop.position.set(0, 2.76, -1.72);
  diorama.add(backTop);
  const rightPillar = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.9, 0.22), frameMat);
  rightPillar.position.set(1.82, 1.45, -1.72);
  diorama.add(rightPillar);
  const midMullion = new THREE.Mesh(new THREE.BoxGeometry(0.07, 2.0, 0.12), frameMat);
  midMullion.position.set(0.05, 1.66, -1.68);
  diorama.add(midMullion);

  // Top ceiling architectural border
  const leftBeam = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 3.66), frameMat);
  leftBeam.position.set(-1.82, 2.86, 0);
  diorama.add(leftBeam);

  // Night city skyline pane behind window
  const skylineTex = createCitySkylineTexture();
  const skylinePlane = new THREE.Mesh(
    new THREE.PlaneGeometry(3.45, 1.98),
    new THREE.MeshBasicMaterial({ map: skylineTex })
  );
  skylinePlane.position.set(0.02, 1.68, -1.78);
  diorama.add(skylinePlane);

  // Subtle dark-blue window glass sheen
  const windowGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(3.42, 1.96),
    new THREE.MeshPhysicalMaterial({
      color: "#5bb2ff",
      transparent: true,
      opacity: 0.12,
      roughness: 0.12,
      metalness: 0.1,
    })
  );
  windowGlass.position.set(0.02, 1.68, -1.66);
  diorama.add(windowGlass);

  // Animated rain streaks across window
  const rainCount = 95;
  const rainPositions = new Float32Array(rainCount * 6);
  const rainSpeeds = new Float32Array(rainCount);
  for (let i = 0; i < rainCount; i++) {
    const rx = -1.62 + Math.random() * 3.24;
    const ry = 0.72 + Math.random() * 1.9;
    const len = 0.08 + Math.random() * 0.12;
    rainPositions[i * 6 + 0] = rx;
    rainPositions[i * 6 + 1] = ry;
    rainPositions[i * 6 + 2] = -1.63;
    rainPositions[i * 6 + 3] = rx - 0.015;
    rainPositions[i * 6 + 4] = ry - len;
    rainPositions[i * 6 + 5] = -1.63;
    rainSpeeds[i] = 1.2 + Math.random() * 1.4;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPositions, 3));
  const rainLines = new THREE.LineSegments(
    rainGeo,
    new THREE.LineBasicMaterial({ color: "#9ee2ff", transparent: true, opacity: 0.48 })
  );
  diorama.add(rainLines);

  // Left bookshelf with warm LED shelves + books + hanging plant
  const shelfGroup = new THREE.Group();
  shelfGroup.position.set(-1.55, 0, -0.95);
  diorama.add(shelfGroup);
  const shelfSteel = new THREE.MeshStandardMaterial({ color: "#1c222d", metalness: 0.5, roughness: 0.45 });
  for (const xOff of [-0.18, 0.18]) {
    for (const zOff of [-0.45, 0.45]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.035, 2.35, 0.035), shelfSteel);
      post.position.set(xOff, 1.18, zOff);
      shelfGroup.add(post);
    }
  }
  for (const sy of [0.85, 1.4, 1.95]) {
    const plank = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.04, 0.94),
      new THREE.MeshStandardMaterial({ color: "#3d291c", roughness: 0.75 })
    );
    plank.position.set(0, sy, 0);
    shelfGroup.add(plank);

    const led = new THREE.Mesh(
      new THREE.BoxGeometry(0.02, 0.015, 0.86),
      new THREE.MeshBasicMaterial({ color: "#ffbd69" })
    );
    led.position.set(0.16, sy - 0.028, 0);
    shelfGroup.add(led);
  }
  // Stacked books
  const bookColors = ["#4c6a92", "#9e5e3c", "#344b5e", "#d49c54", "#2e3c52"];
  for (let i = 0; i < 8; i++) {
    const bk = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.24 + (i % 3) * 0.04, 0.055),
      new THREE.MeshStandardMaterial({ color: bookColors[i % bookColors.length], roughness: 0.7 })
    );
    bk.position.set(0.02, 1.0 + (i % 3) * 0.015, -0.32 + i * 0.085);
    shelfGroup.add(bk);
  }
  // Trailing vine leaves on top shelf
  const leafMat = new THREE.MeshStandardMaterial({ color: "#3f6e35", roughness: 0.65 });
  for (let i = 0; i < 16; i++) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), leafMat);
    leaf.scale.set(1.2, 0.5, 0.9);
    leaf.position.set(0.14 + Math.sin(i * 0.9) * 0.08, 2.02 - i * 0.07, -0.3 + (i % 5) * 0.14);
    shelfGroup.add(leaf);
  }

  // Interactive Targets Registry
  const interactives: { id: StudioHotspotId; group: THREE.Group; highlightMat: THREE.MeshStandardMaterial }[] = [];
  const raycastTargets: THREE.Object3D[] = [];

  function registerTarget(id: StudioHotspotId, group: THREE.Group, highlightMat: THREE.MeshStandardMaterial) {
    group.traverse((child) => {
      child.userData.hotspotId = id;
      if ((child as THREE.Mesh).isMesh) raycastTargets.push(child);
    });
    interactives.push({ id, group, highlightMat });
  }

  // === TARGET 1: Desktop Server Tower (left floor -> enters Scene B) ===
  const serverGroup = new THREE.Group();
  serverGroup.position.set(-1.38, 0.42, 0.68);
  diorama.add(serverGroup);

  const serverHighlightMat = new THREE.MeshStandardMaterial({
    color: "#1b2433",
    metalness: 0.55,
    roughness: 0.38,
    emissive: "#ffb662",
    emissiveIntensity: 0.05,
  });
  const serverBody = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.84, 0.64), serverHighlightMat);
  serverGroup.add(serverBody);

  const serverLeds: THREE.MeshBasicMaterial[] = [];
  for (let bay = 0; bay < 4; bay++) {
    const bayY = -0.26 + bay * 0.175;
    const faceplate = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 0.12, 0.54),
      new THREE.MeshStandardMaterial({ color: "#111722", metalness: 0.65, roughness: 0.35 })
    );
    faceplate.position.set(0.25, bayY, 0);
    serverGroup.add(faceplate);

    const ledAmber = new THREE.MeshBasicMaterial({ color: bay % 2 === 0 ? "#ffb662" : "#5cc8ff" });
    serverLeds.push(ledAmber);
    const ledDot = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.028, 0.045), ledAmber);
    ledDot.position.set(0.27, bayY, 0.2);
    serverGroup.add(ledDot);
  }
  registerTarget("server", serverGroup, serverHighlightMat);

  // === Wooden Desk ===
  const deskWoodMat = new THREE.MeshStandardMaterial({ color: "#4d311f", roughness: 0.58, metalness: 0.05 });
  const deskTop = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.09, 1.02), deskWoodMat);
  deskTop.position.set(0.28, 0.82, -0.78);
  diorama.add(deskTop);

  const drawerUnit = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.78, 0.94), deskWoodMat);
  drawerUnit.position.set(1.12, 0.39, -0.78);
  diorama.add(drawerUnit);
  const deskLegL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.78, 0.92), frameMat);
  deskLegL.position.set(-0.82, 0.39, -0.78);
  diorama.add(deskLegL);

  // Keyboard & coffee mug
  const keyboard = new THREE.Mesh(
    new THREE.BoxGeometry(0.54, 0.028, 0.18),
    new THREE.MeshStandardMaterial({ color: "#1c222d", roughness: 0.45 })
  );
  keyboard.position.set(0.15, 0.88, -0.52);
  diorama.add(keyboard);

  const mug = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.05, 0.12, 16),
    new THREE.MeshStandardMaterial({ color: "#382a22", roughness: 0.4 })
  );
  mug.position.set(0.62, 0.92, -0.48);
  diorama.add(mug);

  // === TARGET 2: Dual Monitors (desk center -> focuses active project) ===
  const monitorGroup = new THREE.Group();
  monitorGroup.position.set(0.18, 1.24, -1.04);
  diorama.add(monitorGroup);

  const monitorFrameMat = new THREE.MeshStandardMaterial({
    color: "#141a24",
    metalness: 0.6,
    roughness: 0.35,
    emissive: "#ffb662",
    emissiveIntensity: 0.04,
  });

  const standPost = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.06), monitorFrameMat);
  standPost.position.set(0, -0.18, -0.05);
  monitorGroup.add(standPost);
  const standBase = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.03, 0.24), monitorFrameMat);
  standBase.position.set(0, -0.38, -0.02);
  monitorGroup.add(standBase);

  const screenTexA = createCodeScreenTexture(0);
  const screenTexB = createCodeScreenTexture(1);

  const leftMon = new THREE.Group();
  leftMon.position.set(-0.42, 0.02, 0.02);
  leftMon.rotation.y = 0.16;
  leftMon.add(new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.48, 0.035), monitorFrameMat));
  const leftScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.73, 0.43),
    new THREE.MeshBasicMaterial({ map: screenTexA })
  );
  leftScreen.position.z = 0.019;
  leftMon.add(leftScreen);
  monitorGroup.add(leftMon);

  const rightMon = new THREE.Group();
  rightMon.position.set(0.42, 0.02, 0.02);
  rightMon.rotation.y = -0.16;
  rightMon.add(new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.48, 0.035), monitorFrameMat));
  const rightScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.73, 0.43),
    new THREE.MeshBasicMaterial({ map: screenTexB })
  );
  rightScreen.position.z = 0.019;
  rightMon.add(rightScreen);
  monitorGroup.add(rightMon);

  registerTarget("monitor", monitorGroup, monitorFrameMat);

  // === Warm Amber Articulated Desk Lamp ===
  const lampGroup = new THREE.Group();
  lampGroup.position.set(1.18, 0.87, -0.78);
  diorama.add(lampGroup);
  const brassMat = new THREE.MeshStandardMaterial({ color: "#b68344", metalness: 0.78, roughness: 0.32 });
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.04, 20), brassMat);
  lampGroup.add(lampBase);
  const arm1 = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.62, 10), brassMat);
  arm1.position.set(-0.08, 0.3, 0);
  arm1.rotation.z = 0.25;
  lampGroup.add(arm1);
  const arm2 = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.5, 10), brassMat);
  arm2.position.set(-0.34, 0.68, 0.08);
  arm2.rotation.z = 1.05;
  lampGroup.add(arm2);
  const lampShade = new THREE.Mesh(
    new THREE.ConeGeometry(0.18, 0.22, 20, 1, true),
    new THREE.MeshStandardMaterial({ color: "#1c2028", roughness: 0.4, metalness: 0.5, side: THREE.DoubleSide })
  );
  lampShade.position.set(-0.52, 0.64, 0.18);
  lampShade.rotation.z = -0.35;
  lampGroup.add(lampShade);
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.065, 12, 12),
    new THREE.MeshBasicMaterial({ color: "#ffe1a6" })
  );
  bulb.position.set(-0.5, 0.58, 0.18);
  lampGroup.add(bulb);

  // === TARGET 3: Desk Pet Mini (right desk -> enters Scene C) ===
  const petGroup = new THREE.Group();
  petGroup.position.set(0.92, 1.0, -0.5);
  petGroup.rotation.y = -0.42;
  diorama.add(petGroup);

  const petShellMat = new THREE.MeshStandardMaterial({
    color: "#ebe3d0",
    roughness: 0.35,
    metalness: 0.08,
    emissive: "#ffb662",
    emissiveIntensity: 0.08,
  });
  const petBody = new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 16), petShellMat);
  petBody.scale.set(1.12, 0.96, 0.92);
  petGroup.add(petBody);

  const petVisor = new THREE.Mesh(
    new THREE.SphereGeometry(0.145, 16, 12),
    new THREE.MeshStandardMaterial({ color: "#0b0f14", roughness: 0.12, metalness: 0.2 })
  );
  petVisor.scale.set(0.92, 0.72, 0.42);
  petVisor.position.set(0, 0.01, 0.105);
  petGroup.add(petVisor);

  const eyeMat = new THREE.MeshBasicMaterial({ color: "#6ef3ff" });
  const eyeL = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.032, 6, 8), eyeMat);
  eyeL.position.set(-0.045, 0.015, 0.165);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.045;
  petGroup.add(eyeL, eyeR);

  for (const fx of [-0.09, 0.09]) {
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 10), petShellMat);
    foot.position.set(fx, -0.12, 0.05);
    petGroup.add(foot);
  }
  registerTarget("pet", petGroup, petShellMat);

  // === TARGET 4: Desk Cobalt Compute Core Cube (between monitors & pet -> enters Scene B) ===
  const coreCubeGroup = new THREE.Group();
  coreCubeGroup.position.set(0.42, 0.99, -0.62);
  diorama.add(coreCubeGroup);
  const coreCubeMat = new THREE.MeshStandardMaterial({
    color: "#2255e6",
    emissive: "#4da3ff",
    emissiveIntensity: 0.42,
    metalness: 0.45,
    roughness: 0.2,
  });
  const coreCubeBase = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.08, 0.28),
    new THREE.MeshStandardMaterial({ color: "#2d3544", metalness: 0.78, roughness: 0.3 })
  );
  coreCubeBase.position.y = -0.07;
  const coreCubeMid = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.09, 0.27), coreCubeMat);
  coreCubeMid.position.y = 0.01;
  const coreCubeLid = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.05, 0.28),
    new THREE.MeshStandardMaterial({ color: "#b6d8ff", transparent: true, opacity: 0.55, roughness: 0.1 })
  );
  coreCubeLid.position.y = 0.09;
  coreCubeGroup.add(coreCubeBase, coreCubeMid, coreCubeLid);
  registerTarget("coreBox", coreCubeGroup, coreCubeMat);

  // === Developer Silhouette + Ergonomic Chair ===
  const devGroup = new THREE.Group();
  devGroup.position.set(-0.18, 0, 0.12);
  diorama.add(devGroup);

  const chairMat = new THREE.MeshStandardMaterial({ color: "#1c2029", roughness: 0.65, metalness: 0.3 });
  const chairPole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.44, 12), chairMat);
  chairPole.position.set(0, 0.24, 0.18);
  devGroup.add(chairPole);
  const chairBase = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.04, 5), chairMat);
  chairBase.position.set(0, 0.04, 0.18);
  devGroup.add(chairBase);
  const chairSeat = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.07, 0.5), chairMat);
  chairSeat.position.set(0, 0.48, 0.14);
  devGroup.add(chairSeat);
  const chairBack = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.68, 0.06), chairMat);
  chairBack.position.set(0, 0.86, 0.38);
  chairBack.rotation.x = -0.1;
  devGroup.add(chairBack);

  const hoodieMat = new THREE.MeshStandardMaterial({ color: "#c9b393", roughness: 0.88 });
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.32, 8, 14), hoodieMat);
  torso.position.set(0, 0.86, 0.08);
  torso.rotation.x = 0.18;
  devGroup.add(torso);

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 16, 14),
    new THREE.MeshStandardMaterial({ color: "#d6b090", roughness: 0.65 })
  );
  head.position.set(0, 1.24, -0.02);
  devGroup.add(head);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.172, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.65),
    new THREE.MeshStandardMaterial({ color: "#16151a", roughness: 0.8 })
  );
  hair.position.set(0, 1.26, -0.01);
  devGroup.add(hair);

  // Headphones on developer
  const hpBand = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.02, 8, 20, Math.PI), chairMat);
  hpBand.position.set(0, 1.26, -0.02);
  devGroup.add(hpBand);

  // Potted Monstera Plant (front right corner)
  const plantGroup = new THREE.Group();
  plantGroup.position.set(1.22, 0, 0.72);
  diorama.add(plantGroup);
  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.18, 0.34, 16),
    new THREE.MeshStandardMaterial({ color: "#4d4c49", roughness: 0.9 })
  );
  pot.position.y = 0.17;
  plantGroup.add(pot);
  const monsteraMat = new THREE.MeshStandardMaterial({ color: "#2d5d2c", roughness: 0.55 });
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const leaf = new THREE.Mesh(new THREE.CircleGeometry(0.22, 10), monsteraMat);
    leaf.material.side = THREE.DoubleSide;
    leaf.position.set(Math.cos(angle) * 0.22, 0.48 + (i % 2) * 0.14, Math.sin(angle) * 0.22);
    leaf.rotation.set(-0.6, angle, 0.2);
    plantGroup.add(leaf);
  }

  // Interaction state
  let targetYaw = 0;
  let targetPitch = 0;
  let currentYaw = 0;
  let currentPitch = 0;
  let highlighted: StudioHotspotId | null = null;
  const raycaster = new THREE.Raycaster();
  const tapVec = new THREE.Vector2();

  return {
    update(dt, elapsed, pointer) {
      const clampedDt = Math.min(dt, 0.05);
      // Smooth damped drag + subtle pointer parallax
      const desiredYaw = THREE.MathUtils.clamp(targetYaw + pointer.x * 0.06, -0.38, 0.38);
      const desiredPitch = THREE.MathUtils.clamp(targetPitch + pointer.y * 0.04, -0.14, 0.18);
      currentYaw = THREE.MathUtils.lerp(currentYaw, desiredYaw, 1 - Math.exp(-clampedDt * 6.5));
      currentPitch = THREE.MathUtils.lerp(currentPitch, desiredPitch, 1 - Math.exp(-clampedDt * 6.5));
      diorama.rotation.y = currentYaw;
      diorama.rotation.x = currentPitch;

      // Animate rain streaks
      const posAttr = rainGeo.getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i < rainCount; i++) {
        const speed = rainSpeeds[i] * clampedDt;
        let y0 = posAttr.getY(i * 2) - speed;
        let y1 = posAttr.getY(i * 2 + 1) - speed;
        if (y0 < 0.7) {
          const len = y0 - y1;
          y0 = 2.66;
          y1 = y0 - len;
        }
        posAttr.setY(i * 2, y0);
        posAttr.setY(i * 2 + 1, y1);
      }
      posAttr.needsUpdate = true;

      // Subtle amber desk lamp warmth pulse
      lampPoint.intensity = 5.6 + Math.sin(elapsed * 1.9) * 0.35;

      // Subtle desk pet hover / breathing
      petGroup.position.y = 1.0 + Math.sin(elapsed * 2.4) * 0.018;
      torso.scale.y = 1 + Math.sin(elapsed * 1.7) * 0.015;

      // Server LED subtle blink
      for (let i = 0; i < serverLeds.length; i++) {
        const blink = 0.55 + 0.45 * Math.sin(elapsed * (3.2 + i * 1.1) + i);
        serverLeds[i].color.setHSL(i % 2 === 0 ? 0.09 : 0.55, 0.9, 0.45 + blink * 0.25);
      }

      // Highlighted target glow pulse
      for (const item of interactives) {
        const isHot = highlighted === item.id;
        const targetGlow = isHot ? 0.35 + Math.sin(elapsed * 5) * 0.12 : 0.04;
        item.highlightMat.emissiveIntensity = THREE.MathUtils.lerp(
          item.highlightMat.emissiveIntensity,
          targetGlow,
          1 - Math.exp(-clampedDt * 8)
        );
      }
    },

    resize(w, h) {
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
    },

    onPointerDrag(dx, dy) {
      targetYaw = THREE.MathUtils.clamp(targetYaw + dx * 0.0055, -0.36, 0.36);
      targetPitch = THREE.MathUtils.clamp(targetPitch + dy * 0.0035, -0.14, 0.16);
    },

    onPointerTap(ndcX, ndcY) {
      tapVec.set(ndcX, ndcY);
      raycaster.setFromCamera(tapVec, camera);
      const hits = raycaster.intersectObjects(raycastTargets, false);
      const hitId = hits[0]?.object?.userData?.hotspotId as StudioHotspotId | undefined;
      if (hitId) onStudioHotspot?.(hitId);
    },

    setHighlightedTarget(targetId) {
      highlighted =
        targetId === "monitor" || targetId === "coreBox" || targetId === "server" || targetId === "pet"
          ? targetId
          : null;
    },

    resetView() {
      targetYaw = 0;
      targetPitch = 0;
    },

    dispose() {
      scene.remove(root);
      disposeObject3D(root);
      scene.fog = null;
    },
  };
}
