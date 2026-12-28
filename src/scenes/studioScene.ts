import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { StudioHotspotId } from "../types";
import {
  disposeObject3D,
  type InteractiveSceneController,
  type ProjectedAnchor,
  type SceneMountContext,
} from "./sceneContract";

const DESK_TOP = 0.834;
const PI = Math.PI;

const CORE_MODELS = [
  "metal_office_desk",
  "ergonomic-chair",
  "curved-monitor",
  "workstation",
  "desk_lamp_arm_01",
  "mechanical-keyboard",
] as const;

const DECOR_MODELS = [
  "potted_plant_02",
  "potted_plant_04",
  "teacup",
] as const;

const MODEL_PATHS: Record<string, string> = {
  "metal_office_desk": "/models/studio/metal_office_desk.glb",
  "ergonomic-chair": "/models/studio/ergonomic-chair.glb",
  "curved-monitor": "/models/studio/curved-monitor.glb",
  "workstation": "/models/studio/workstation.glb",
  "desk_lamp_arm_01": "/models/studio/desk_lamp_arm_01.glb",
  "mechanical-keyboard": "/models/studio/mechanical-keyboard.glb",
  "potted_plant_02": "/models/studio/potted_plant_02.glb",
  "potted_plant_04": "/models/studio/potted_plant_04.glb",
  "teacup": "/models/studio/teacup.glb",
};

const RIGHT_SCREEN_PROJECTS = new Set(["noshitui", "codegen"]);
const BOTH_SCREEN_PROJECTS = new Set(["you-gym"]);

function createSeededRandom(initialSeed = 0x2246): () => number {
  let seed = initialSeed >>> 0;
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function createCanvasArt(w: number, h: number): [CanvasRenderingContext2D, THREE.CanvasTexture] {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return [ctx, map];
}

function createWoodTexture(rand: () => number): THREE.CanvasTexture {
  const [ctx, map] = createCanvasArt(768, 256);
  ctx.fillStyle = "#844e31";
  ctx.fillRect(0, 0, 768, 256);
  for (let k = 0; k < 1450; k++) {
    ctx.beginPath();
    const y = rand() * 256;
    const x = rand() * 950 - 320;
    ctx.strokeStyle = rand() < 0.5 ? "rgba(255,200,120,.14)" : "rgba(33,8,2,.2)";
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x + 110, y + rand() * 6, x + 220, y - 4, x + 440 * rand(), y + 2);
    ctx.lineWidth = rand() * 1.2;
    ctx.stroke();
  }
  return map;
}

function createSkylineTexture(rand: () => number): THREE.CanvasTexture {
  const [ctx, map] = createCanvasArt(1024, 640);
  const g = ctx.createLinearGradient(0, 0, 0, 640);
  g.addColorStop(0, "#081932");
  g.addColorStop(0.55, "#1a5598");
  g.addColorStop(1, "#408ddc");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 640);

  const layers = ["#0e2e56", "#0b2346", "#081d36"];
  for (let k = 0; k < 3; k++) {
    let x = 0;
    while (x < 1024) {
      const y = 50 + rand() * 210 + k * 120;
      const w = 40 + rand() * 92;
      const h = 640 - y;
      ctx.fillStyle = layers[k];
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = "#297acf";
      ctx.fillRect(x, y, w, 2);
      if (rand() > 0.36) {
        ctx.fillStyle = "#154676";
        ctx.fillRect(x + w / 3, y - 23, w / 3, 23);
        ctx.fillRect(x + w * 0.5, y - 54, 2, 54);
        ctx.fillStyle = "#ff6243";
        ctx.fillRect(x + w * 0.5, y - 54, 3, 4);
      }
      const hue = rand() > 0.84 ? "#ffc677" : "#81dfff";
      for (let t = x + 5; t < x + w - 6; t += 8 + rand() * 3) {
        for (let b = y + 10; b < 640; b += 13) {
          if (rand() > 0.59) {
            ctx.fillStyle = hue;
            ctx.globalAlpha = rand() * 0.79 + 0.2;
            ctx.fillRect(t, b, rand() * 4 + 2, rand() * 6 + 1);
          }
        }
      }
      ctx.globalAlpha = 1;
      if (rand() > 0.53) {
        ctx.fillStyle = "#1394e8";
        ctx.fillRect(x + 1, y, 2, h);
      }
      x += w + rand() * 6;
    }
  }
  ctx.filter = "blur(2px)";
  ctx.drawImage(ctx.canvas, 0, 0);
  return map;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const [ctx, map] = createCanvasArt(96, 96);
  const gr = ctx.createRadialGradient(48, 48, 0, 48, 48, 47);
  gr.addColorStop(0, "#000f");
  gr.addColorStop(0.6, "#0007");
  gr.addColorStop(1, "#0000");
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, 96, 96);
  return map;
}

function createLampGlowTexture(): THREE.CanvasTexture {
  const [ctx, map] = createCanvasArt(128, 128);
  const f = ctx.createRadialGradient(64, 64, 0, 64, 64, 63);
  f.addColorStop(0, "#ffff");
  f.addColorStop(0.2, "#fff8");
  f.addColorStop(1, "#fff0");
  ctx.fillStyle = f;
  ctx.fillRect(0, 0, 128, 128);
  return map;
}

function createDisplayScreen(
  idx: 0 | 1,
  rand: () => number
): { material: THREE.MeshBasicMaterial; update: (t: number, highlighted: boolean) => void; texture: THREE.CanvasTexture } {
  const [ctx, map] = createCanvasArt(768, 408);
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;

  const palette = ["#ffba72", "#81dfef", "#8c9bee", "#e2e4ef", "#87b6f7"];
  const rows = Array.from({ length: 35 }, () =>
    Array.from({ length: 4 + Math.floor(rand() * 5) }, () => [
      Math.floor(rand() * 82 + 16),
      palette[Math.floor(rand() * palette.length)],
    ] as [number, string])
  );
  const sidebarWidths = Array.from({ length: 18 }, () => 20 + rand() * 42);

  const update = (t: number, highlighted: boolean) => {
    ctx.fillStyle = highlighted ? "#0d223c" : "#081729";
    ctx.fillRect(0, 0, 768, 408);
    ctx.fillStyle = highlighted ? "#234675" : "#193155";
    ctx.fillRect(0, 0, 768, 35);
    ctx.fillStyle = "#132741";
    ctx.fillRect(0, 35, 100, 373);

    const dots = ["#ff9c71", "#ffce89", "#69eccc"];
    for (let c = 0; c < 3; c++) {
      ctx.fillStyle = dots[c];
      ctx.fillRect(15 + 16 * c, 13, 9, 9);
    }

    ctx.fillStyle = highlighted ? "#ffcf8a" : "#83d7fc";
    ctx.font = "16px Consolas, ui-monospace, monospace";
    ctx.fillText(idx ? "studio.scene.ts" : "agent.stream.ts", 116, 23);

    const scrollIdx = Math.floor(t * 0.42);
    for (let i = 0; i < 18; i++) {
      const y = 50 + i * 20;
      ctx.fillStyle = "#537691";
      ctx.fillRect(16, y, sidebarWidths[i], 5);
      let u = 117 + Math.round((Math.sin((i + idx * 3) * 0.6) + 1) * 42);
      for (const [l, color] of rows[(i + scrollIdx + idx * 5) % rows.length]) {
        if (u + l > 744) break;
        ctx.fillStyle = color;
        ctx.fillRect(u, y, l, 7);
        u += l + 11;
      }
    }

    if (highlighted) {
      ctx.strokeStyle = "#ffbb66";
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, 764, 404);
    }
    map.needsUpdate = true;
  };

  update(0, false);
  const material = new THREE.MeshBasicMaterial({ map, toneMapped: false });
  return { material, update, texture: map };
}

/** 迷你四层计算核心（贴合桌面 Y = 0.834，视觉中心对齐 R3 core 锚点） */
function createDeskMiniCore(): {
  group: THREE.Group;
  highlightMat: THREE.MeshStandardMaterial;
  lidRingMat: THREE.MeshBasicMaterial;
} {
  const group = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({ color: "#2b3240", metalness: 0.82, roughness: 0.28 });
  const goldMat = new THREE.MeshStandardMaterial({ color: "#e8be5a", metalness: 0.92, roughness: 0.22 });
  const cobaltMat = new THREE.MeshStandardMaterial({
    color: "#1a55ff",
    emissive: "#2972ff",
    emissiveIntensity: 0.55,
    metalness: 0.35,
    roughness: 0.18,
  });
  const finMat = new THREE.MeshStandardMaterial({ color: "#cfd7e3", metalness: 0.86, roughness: 0.24 });
  const lidMat = new THREE.MeshPhysicalMaterial({
    color: "#dceaff",
    metalness: 0.08,
    roughness: 0.08,
    transparent: true,
    opacity: 0.52,
    clearcoat: 1,
  });

  // 04 Data Base (resting flush on y = 0)
  const base = new THREE.Mesh(new RoundedBoxGeometry(0.185, 0.044, 0.185, 2, 0.01), baseMat);
  base.position.y = 0.022;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  const pinRim = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.01, 0.155), goldMat);
  pinRim.position.y = 0.048;
  group.add(pinRim);

  // 03 Cobalt Processor Tier
  const proc = new THREE.Mesh(new RoundedBoxGeometry(0.178, 0.042, 0.178, 2, 0.008), cobaltMat);
  proc.position.y = 0.075;
  proc.castShadow = true;
  group.add(proc);

  // 02 Machined Aluminum Heatsink
  const hsPlate = new THREE.Mesh(new RoundedBoxGeometry(0.176, 0.014, 0.176, 2, 0.005), finMat);
  hsPlate.position.y = 0.108;
  group.add(hsPlate);
  const finGeo = new THREE.BoxGeometry(0.148, 0.026, 0.009);
  for (let i = -3; i <= 3; i++) {
    const fin = new THREE.Mesh(finGeo, finMat);
    fin.position.set(0, 0.126, i * 0.021);
    group.add(fin);
  }

  // 01 Top Glass Lid + glowing cobalt rim
  const lid = new THREE.Mesh(new RoundedBoxGeometry(0.184, 0.024, 0.184, 2, 0.008), lidMat);
  lid.position.y = 0.16;
  group.add(lid);

  const lidRingMat = new THREE.MeshBasicMaterial({ color: "#70bbff" });
  for (const [cx, cz] of [[-0.072, -0.072], [0.072, -0.072], [-0.072, 0.072], [0.072, 0.072]]) {
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.014, 6), finMat);
    bolt.position.set(cx, 0.172, cz);
    group.add(bolt);
  }
  const glowStrip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.004, 0.008), lidRingMat);
  glowStrip.position.set(0, 0.076, 0.091);
  group.add(glowStrip);

  return { group, highlightMat: cobaltMat, lidRingMat };
}

/** 迷你戴耳机猫形桌宠（贴合桌面 Y = 0.834，视觉中心对齐 R3 pet 锚点） */
function createDeskMiniPet(): {
  group: THREE.Group;
  bodyPivot: THREE.Group;
  shellMat: THREE.MeshStandardMaterial;
  earRingMat: THREE.MeshBasicMaterial;
  setBlink: (scaleY: number) => void;
} {
  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 0.125;
  group.add(bodyPivot);

  const shellMat = new THREE.MeshStandardMaterial({
    color: "#ece5d3",
    roughness: 0.34,
    metalness: 0.06,
    emissive: "#d3fb61",
    emissiveIntensity: 0.04,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: "#1a1c19", roughness: 0.65, metalness: 0.2 });
  const metalMat = new THREE.MeshStandardMaterial({ color: "#5e5c55", metalness: 0.85, roughness: 0.28 });
  const earRingMat = new THREE.MeshBasicMaterial({ color: "#d3fb61" });

  // Main ivory ovoid body
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.098, 22, 18), shellMat);
  body.scale.set(1.05, 0.96, 0.94);
  body.castShadow = true;
  body.receiveShadow = true;
  bodyPivot.add(body);

  // Pointed cat ears
  const earOuterGeo = new THREE.ConeGeometry(0.032, 0.056, 4);
  const earInnerGeo = new THREE.ConeGeometry(0.018, 0.038, 4);
  for (const side of [-1, 1]) {
    const ear = new THREE.Group();
    ear.position.set(side * 0.058, 0.08, 0.005);
    ear.rotation.z = -side * 0.32;
    ear.rotation.y = side * 0.2;
    const outer = new THREE.Mesh(earOuterGeo, shellMat);
    outer.scale.set(1.05, 1, 0.6);
    const inner = new THREE.Mesh(earInnerGeo, darkMat);
    inner.scale.set(1, 1, 0.45);
    inner.position.set(0, -0.002, 0.008);
    ear.add(outer, inner);
    bodyPivot.add(ear);
  }

  // Glossy black face visor
  const visor = new THREE.Mesh(
    new THREE.SphereGeometry(0.088, 20, 14),
    new THREE.MeshStandardMaterial({ color: "#0b0e0b", roughness: 0.14, metalness: 0.25 })
  );
  visor.scale.set(0.95, 0.82, 0.48);
  visor.position.set(0, 0.003, 0.058);
  bodyPivot.add(visor);

  // Glowing lime eyes + cute dotted smile (natural open eyes at t=0)
  const eyeGeo = new THREE.CapsuleGeometry(0.011, 0.018, 6, 8);
  const eyeL = new THREE.Mesh(eyeGeo, earRingMat);
  eyeL.position.set(-0.03, 0.012, 0.101);
  const eyeR = new THREE.Mesh(eyeGeo, earRingMat);
  eyeR.position.set(0.03, 0.012, 0.101);
  bodyPivot.add(eyeL, eyeR);

  const smileDotGeo = new THREE.SphereGeometry(0.004, 6, 6);
  for (const [dx, dy] of [[-0.014, -0.022], [0, -0.027], [0.014, -0.022]]) {
    const dot = new THREE.Mesh(smileDotGeo, earRingMat);
    dot.position.set(dx, dy, 0.101);
    bodyPivot.add(dot);
  }

  // Over-ear headphones + glowing lime rings
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.012, 10, 26, PI), darkMat);
  band.position.set(0, 0.018, 0);
  bodyPivot.add(band);

  for (const side of [-1, 1]) {
    const cup = new THREE.Group();
    cup.position.set(side * 0.108, 0.004, 0.003);
    const cushion = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.015, 10, 20), darkMat);
    cushion.rotation.y = PI / 2;
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.044, 0.022, 18), metalMat);
    shell.rotation.z = PI / 2;
    shell.position.x = side * 0.014;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.0035, 8, 24), earRingMat);
    ring.rotation.y = PI / 2;
    ring.position.x = side * 0.026;
    cup.add(cushion, shell, ring);
    bodyPivot.add(cup);
  }

  // Tiny paws seated flush on desk surface (y = 0)
  for (const side of [-1, 1]) {
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 10), shellMat);
    paw.scale.set(1.05, 0.72, 1.12);
    paw.position.set(side * 0.048, 0.017, 0.042);
    paw.castShadow = true;
    group.add(paw);
  }

  return {
    group,
    bodyPivot,
    shellMat,
    earRingMat,
    setBlink(scaleY: number) {
      eyeL.scale.y = scaleY;
      eyeR.scale.y = scaleY;
    },
  };
}

/** 坐姿开发者角色（严格按 ergonomic-chair 局部坐标系定位，+Z 朝向双屏，零穿插） */
function createSeatedDeveloper(): { group: THREE.Group; torso: THREE.Group; headGroup: THREE.Group } {
  const group = new THREE.Group();

  const hoodieMat = new THREE.MeshStandardMaterial({ color: "#c9b393", roughness: 0.86, metalness: 0.04 });
  const hoodieDarkMat = new THREE.MeshStandardMaterial({ color: "#9c876c", roughness: 0.9 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: "#232c3b", roughness: 0.85 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: "#1c222d", roughness: 0.6 });
  const skinMat = new THREE.MeshStandardMaterial({ color: "#d8b294", roughness: 0.62 });
  const hairMat = new THREE.MeshStandardMaterial({ color: "#18181f", roughness: 0.78 });
  const hpMat = new THREE.MeshStandardMaterial({ color: "#262d38", metalness: 0.55, roughness: 0.35 });
  const hpRingMat = new THREE.MeshStandardMaterial({
    color: "#ffbb66",
    emissive: "#ff9b3d",
    emissiveIntensity: 0.6,
    roughness: 0.3,
  });

  // Pelvis seated cleanly on chair fabric cushion top (y = 0.525, z = 0.024)
  const pelvis = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.12, 0.24, 2, 0.045), pantsMat);
  pelvis.position.set(0, 0.565, 0.04);
  pelvis.castShadow = true;
  pelvis.receiveShadow = true;
  group.add(pelvis);

  // Thighs + lower legs + sneakers (facing +Z toward desk, clear of chair base)
  for (const side of [-1, 1]) {
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.22, 8, 12), pantsMat);
    thigh.rotation.x = PI / 2 - 0.06;
    thigh.position.set(side * 0.095, 0.57, 0.2);
    thigh.castShadow = true;
    group.add(thigh);

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.34, 8, 12), pantsMat);
    shin.rotation.x = 0.08;
    shin.position.set(side * 0.1, 0.31, 0.355);
    shin.castShadow = true;
    group.add(shin);

    const shoe = new THREE.Mesh(new RoundedBoxGeometry(0.095, 0.065, 0.2, 2, 0.025), shoeMat);
    shoe.position.set(side * 0.1, 0.06, 0.42);
    shoe.castShadow = true;
    group.add(shoe);
  }

  // Upper body torso leaning gently forward (+Z), clear of chair backrest (z = -0.21)
  const torso = new THREE.Group();
  torso.position.set(0, 0.62, 0.01);
  torso.rotation.x = 0.14;
  group.add(torso);

  const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.165, 0.25, 10, 16), hoodieMat);
  chest.scale.set(1.12, 1, 0.82);
  chest.position.set(0, 0.21, 0);
  chest.castShadow = true;
  chest.receiveShadow = true;
  torso.add(chest);

  // Hoodie collar hood resting behind neck (still clear of headrest)
  const hood = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.036, 8, 18), hoodieDarkMat);
  hood.rotation.x = PI / 2 - 0.25;
  hood.position.set(0, 0.405, -0.02);
  torso.add(hood);

  // Arms angled naturally forward above chair armrests (armrests at x = ±0.262, y = 0.677)
  for (const side of [-1, 1]) {
    const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.19, 8, 12), hoodieMat);
    upperArm.position.set(side * 0.2, 0.24, 0.04);
    upperArm.rotation.z = side * 0.14;
    upperArm.rotation.x = -0.35;
    upperArm.castShadow = true;
    torso.add(upperArm);

    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.2, 8, 12), hoodieMat);
    forearm.position.set(side * 0.165, 0.135, 0.22);
    forearm.rotation.x = PI / 2 - 0.1;
    forearm.rotation.z = -side * 0.22;
    forearm.castShadow = true;
    torso.add(forearm);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 10), skinMat);
    hand.position.set(side * 0.115, 0.12, 0.34);
    torso.add(hand);
  }

  // Head + hair + over-ear studio headphones
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.52, 0.02);
  headGroup.rotation.x = -0.08;
  torso.add(headGroup);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.054, 0.08, 12), skinMat);
  neck.position.y = -0.08;
  headGroup.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.125, 18, 16), skinMat);
  head.scale.set(0.96, 1.04, 0.98);
  head.castShadow = true;
  headGroup.add(head);

  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.132, 18, 14, 0, PI * 2, 0, PI * 0.64), hairMat);
  hairCap.position.set(0, 0.015, -0.01);
  hairCap.rotation.x = -0.18;
  hairCap.castShadow = true;
  headGroup.add(hairCap);

  const hpBand = new THREE.Mesh(new THREE.TorusGeometry(0.138, 0.014, 8, 22, PI), hpMat);
  hpBand.position.set(0, 0.015, -0.005);
  headGroup.add(hpBand);
  for (const side of [-1, 1]) {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.026, 16), hpMat);
    cup.rotation.z = PI / 2;
    cup.position.set(side * 0.134, 0.005, -0.005);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.004, 8, 18), hpRingMat);
    ring.rotation.y = PI / 2;
    ring.position.set(side * 0.148, 0.005, -0.005);
    headGroup.add(cup, ring);
  }

  return { group, torso, headGroup };
}

export function createScene(ctx: SceneMountContext): InteractiveSceneController {
  const { scene, renderer, width, height, getSharedEnvTexture, onStudioHotspot } = ctx;
  const rand = createSeededRandom(0x2246);

  // Apply R3 Scene A environment & exposure (restored cleanly on dispose)
  scene.background = new THREE.Color("#050b15");
  scene.fog = null;
  scene.environment = getSharedEnvTexture();
  scene.environmentIntensity = 0.32;
  renderer.toneMappingExposure = 1.13;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;

  // R3 Orthographic camera (room preset: az 0.639, el 0.375, h 4.24, target (0, 0.985, 0.235))
  const orthoCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.05, 60);
  const baseAz = 0.639;
  const baseEl = 0.375;
  const baseH = 4.24;
  const target = new THREE.Vector3(0, 0.985, 0.235);

  let aspect = width / Math.max(1, height);
  let targetAz = baseAz;
  let currentAz = baseAz;
  let entryProgress = 0;

  function applyOrthoCamera(): void {
    const ease = 1 - Math.pow(1 - entryProgress, 3);
    const h = THREE.MathUtils.lerp(baseH * 1.1, baseH, ease);
    const ww = h * Math.max(1, 1.22 / aspect);
    orthoCam.position.set(
      target.x + Math.sin(currentAz) * Math.cos(baseEl) * 7,
      target.y + Math.sin(baseEl) * 7,
      target.z + Math.cos(currentAz) * Math.cos(baseEl) * 7
    );
    orthoCam.lookAt(target);
    orthoCam.left = -ww * aspect * 0.5;
    orthoCam.right = -orthoCam.left;
    orthoCam.top = ww * 0.5;
    orthoCam.bottom = -orthoCam.top;
    orthoCam.updateProjectionMatrix();
    orthoCam.updateMatrixWorld(true);
  }

  const studioRoot = new THREE.Group();
  scene.add(studioRoot);

  // Material helpers (matching R3-handoff.md)
  const makeMat = (
    c: number,
    m = 0.05,
    r = 0.56,
    params: THREE.MeshStandardMaterialParameters = {}
  ) => new THREE.MeshStandardMaterial({ color: c, metalness: m, roughness: r, ...params });
  const makeSimple = (c: number) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false });

  const staticMeshes: THREE.Mesh[] = [];
  function addMesh(
    geo: THREE.BufferGeometry,
    material: THREE.Material,
    x: number,
    y: number,
    z: number,
    cast = true,
    mergeable = false
  ): THREE.Mesh {
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    studioRoot.add(mesh);
    if (mergeable) staticMeshes.push(mesh);
    return mesh;
  }

  const addBlock = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    material: THREE.Material,
    bevel = 0,
    mergeable = true
  ) =>
    addMesh(
      bevel ? new RoundedBoxGeometry(w, h, d, 2, bevel) : new THREE.BoxGeometry(w, h, d),
      material,
      x,
      y,
      z,
      true,
      mergeable
    );

  // Procedural textures
  const woodTex = createWoodTexture(rand);
  const skylineTex = createSkylineTexture(rand);
  const shadeTex = createContactShadowTexture();
  const glowTex = createLampGlowTexture();

  const steel = makeMat(0x27303e, 0.6, 0.36);
  const brass = makeMat(0xc99559, 0.75, 0.34);
  const warm = makeSimple(0xffca78);
  const timber = makeMat(0xffffff, 0.06, 0.45, { map: woodTex });
  const wallMat = makeMat(0x223045);
  const shadowMat = makeMat(0x0a1221);
  const carpetMat = makeMat(0x323b4a, 0.02, 0.92);

  // Floor platform + planks + carpet + walls
  addBlock(0, -0.085, 0.25, 3.76, 0.15, 2.96, steel, 0.036);
  addBlock(0, -0.146, 0.25, 3.737, 0.012, 2.94, warm, 0.005, false);
  addBlock(0, -0.175, 0.25, 3.66, 0.045, 2.87, shadowMat, 0.018);

  const plankPalette = [0, 1, 2, 3].map((step) => {
    const m = timber.clone();
    m.color.multiplyScalar(0.355 + step * 0.067);
    return m;
  });
  for (let i = 0; i < 16; i++) {
    const m = plankPalette[Math.floor(rand() * 4)];
    addBlock(0, -0.009, -1.112 + i * 0.183, 3.68, 0.024, 0.181, m, 0.003);
  }
  addBlock(-0.17, 0.014, 0.53, 2.32, 0.025, 1.78, carpetMat, 0.012);

  const wallX = -1.786;
  addBlock(wallX, 1.13, 0.25, 0.103, 2.26, 2.94, wallMat, 0.015);
  addBlock(0, 1.13, -1.157, 3.64, 2.26, 0.11, wallMat, 0.015);

  // Night city skyline + rain shader glass
  const cityMat = makeSimple(0xffffff);
  cityMat.map = skylineTex;
  addMesh(new THREE.PlaneGeometry(3.37, 1.69), cityMat, 0.032, 1.295, -1.09, false);

  const rainMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `varying vec2 tc;void main(){tc=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `
      uniform float uTime;varying vec2 tc;
      float hash(vec2 s){return fract(sin(dot(s,vec2(75.93,43.68)))*437.232);}
      float bead(vec2 p,float t){
        float column=floor(p.x);
        p.y+=t*(.33+.46*hash(vec2(column,2.)))+hash(vec2(column,3.))*10.;
        vec2 cell=floor(p);float a=hash(cell);vec2 q=fract(p)-vec2(.18+.65*a,.28);
        q.x+=.036*sin(q.y*17.+a*21.);
        float drop=1.-smoothstep(.06,.2,length(vec2(q.x,q.y*3.3)));
        float streak=(1.-smoothstep(.008,.07,abs(q.x)))*smoothstep(.03,.13,q.y)*(1.-smoothstep(.14,.66,q.y));
        return (drop*.56+streak*.27)*smoothstep(.27,.86,a);
      }
      void main(){
        float alpha=bead(tc*vec2(180.,9.),uTime)+bead(tc*vec2(127.,6.),uTime*.64)*.85;
        float d=length((tc-vec2(.76,.33))*vec2(2.,1.));float amber=.18*exp(-10.*d);
        gl_FragColor=vec4(mix(vec3(.54,.78,1.),vec3(1.,.59,.24),min(1.,amber*8.)),alpha+amber);
      }`,
  });
  addMesh(new THREE.PlaneGeometry(3.37, 1.69), rainMat, 0.032, 1.295, -1.072, false);

  // Window mullions, sill, vertical wall slats & top beams
  for (const x of [-1.65, -0.65, 0.6, 1.71]) {
    addBlock(x, 1.296, -1.043, 0.045, 1.765, 0.077, steel, 0.006);
  }
  for (const y of [0.45, 2.142]) {
    addBlock(0.036, y, -1.043, 3.47, 0.064, 0.106, steel, 0.005);
  }
  addBlock(0.036, 0.397, -1.018, 3.53, 0.053, 0.163, timber, 0.012);
  for (let i = 0; i < 22; i++) {
    addBlock(-1.7, 1.123, -1.052 + i * 0.126, 0.045, 2.22, 0.043, timber, 0.007);
  }
  addBlock(-1.778, 2.263, 0.254, 0.135, 0.07, 2.977, steel, 0.012);
  addBlock(0, 2.263, -1.156, 3.68, 0.07, 0.14, steel, 0.012);

  // Left bookshelf (brass posts + walnut shelves + warm LED strips + books)
  for (const z of [-0.8, 0.5, 1.312]) {
    addBlock(-1.44, 1.02, z, 0.038, 2.04, 0.038, brass, 0.007);
  }
  const bookMats = [0x776545, 0x93634b, 0x2a344c, 0x566779, 0xce9968, 0xc6ae81, 0x353842].map((c) =>
    makeMat(c, 0.04, 0.7)
  );
  const shelfYs = [0.234, 0.716, 1.157, 1.581, 2.02];
  for (let idx = 0; idx < shelfYs.length; idx++) {
    const y = shelfYs[idx];
    addBlock(-1.552, y, 0.286, 0.326, 0.044, 2.172, timber, 0.008);
    if (idx > 0) addBlock(-1.416, y - 0.022, 0.266, 0.015, 0.01, 2.102, warm, 0.003, false);
    if (idx < 4) {
      for (let z = -0.688; z < 1.233; z += 0.066) {
        if ((idx === 0 && z > 0.47) || (idx === 2 && z < -0.11) || (idx === 1 && z < 0.4 && z > 0.1) || (idx === 3 && z > 0.64)) {
          continue;
        }
        const h = 0.167 + 0.169 * rand();
        const cover = bookMats[Math.floor(rand() * bookMats.length)];
        const x = -1.533 + 0.016 * rand();
        addBlock(x, y + 0.023 + h * 0.5, z, 0.184, h, 0.054, cover, 0.004);
        if (rand() > 0.25) addBlock(x + 0.093, y + h * 0.73, z, 0.002, 0.011, 0.039, brass);
      }
    }
  }

  // Walnut tabletop slab & lamp clamp pad
  addBlock(0.156, 0.81, -0.387, 2.046, 0.048, 0.972, timber, 0.012);
  addBlock(1.103, DESK_TOP + 0.016, -0.34, 0.112, 0.037, 0.114, steel, 0.009);

  // Merge static architectural fittings by material to minimize draw calls
  const mergeGroups = new Map<string, THREE.Mesh[]>();
  for (const obj of staticMeshes) {
    const m = obj.material as THREE.MeshStandardMaterial;
    const key = [m.type, m.color.getHexString(), m.roughness, m.metalness, m.map?.uuid ?? ""].join("/");
    let list = mergeGroups.get(key);
    if (!list) {
      list = [];
      mergeGroups.set(key, list);
    }
    list.push(obj);
  }
  for (const items of mergeGroups.values()) {
    if (items.length < 2) continue;
    const geos = items.map((item) => {
      item.updateMatrix();
      const g = item.geometry.index ? item.geometry.toNonIndexed() : item.geometry.clone();
      g.applyMatrix4(item.matrix);
      return g;
    });
    const merged = mergeGeometries(geos, false);
    if (merged) {
      addMesh(merged, items[0].material as THREE.Material, 0, 0, 0, true, false);
      for (const item of items) {
        studioRoot.remove(item);
        item.geometry.dispose();
      }
    }
    for (const g of geos) g.dispose();
  }

  // 96x96 radial contact shadow helper
  const addContactShadow = (x: number, y: number, z: number, w: number, d: number, opacity = 0.8) => {
    const mat = new THREE.MeshBasicMaterial({
      map: shadeTex,
      transparent: true,
      opacity,
      depthWrite: false,
    });
    const f = addMesh(new THREE.PlaneGeometry(w, d), mat, x, y, z, false);
    f.rotation.x = -PI / 2;
    return f;
  };

  addContactShadow(0.156, 0.029, -0.28, 2.84, 1.29);
  addContactShadow(-0.267, 0.029, 0.684, 1.1, 1.03);
  addContactShadow(-1.08, 0.031, 0.184, 0.68, 0.89);
  addContactShadow(-0.14, DESK_TOP + 0.002, -0.045, 0.64, 0.31);
  addContactShadow(-0.416, DESK_TOP + 0.003, -0.54, 0.51, 0.36);
  addContactShadow(0.248, DESK_TOP + 0.003, -0.54, 0.51, 0.36);
  addContactShadow(0.232, DESK_TOP + 0.002, -0.052, 0.29, 0.29, 0.72);
  addContactShadow(0.915, DESK_TOP + 0.002, -0.031, 0.3, 0.28, 0.72);

  // === Lighting (R3 tuned + lean point lights) ===
  studioRoot.add(new THREE.HemisphereLight(0xb8d9ff, 0x8b542b, 0.45));
  const moon = new THREE.DirectionalLight(0x7eaeff, 1.76);
  moon.position.set(-2, 4, -3);
  studioRoot.add(moon);
  const fill = new THREE.DirectionalLight(0xffdab5, 0.77);
  fill.position.set(2, 2, 4);
  studioRoot.add(fill);

  const bulbPos = new THREE.Vector3(0.912, 1.548, -0.329);
  const keySpot = new THREE.SpotLight(0xffb45d, 2.65, 3, 1.11, 0.86, 2);
  keySpot.position.copy(bulbPos).add(new THREE.Vector3(-0.07, -0.086, 0));
  keySpot.target.position.set(0.395, DESK_TOP, -0.21);
  keySpot.castShadow = true;
  keySpot.shadow.mapSize.set(1024, 1024);
  keySpot.shadow.camera.near = 0.04;
  keySpot.shadow.normalBias = 0.0025;
  keySpot.shadow.bias = -0.00025;
  studioRoot.add(keySpot, keySpot.target);

  // 128x128 lightweight Additive glow Sprite at lamp shade opening (no full-screen bloom)
  const glowSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xff9932,
      opacity: 0.62,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  glowSprite.scale.set(0.46, 0.46, 1);
  glowSprite.position.set(0.8, 1.47, -0.329);
  studioRoot.add(glowSprite);

  const addPoint = (x: number, y: number, z: number, c: number, i: number, dist: number) => {
    const p = new THREE.PointLight(c, i, dist, 2);
    p.position.set(x, y, z);
    studioRoot.add(p);
    return p;
  };
  // Essential dynamic point lights (desk lamp bounce + monitor blue + consolidated bookshelf & plant fill)
  const lampBounce = addPoint(0.71, 1.23, -0.165, 0xffb267, 0.4, 1.48);
  addPoint(-0.26, 1.09, -0.26, 0x55adff, 0.24, 1.15);
  addPoint(-1.14, 1.38, 0.32, 0xffb15c, 0.82, 2.15);
  addPoint(-1.12, 0.58, 0.28, 0xffb464, 0.46, 1.65);
  addPoint(1.42, 0.72, 0.49, 0x80abff, 0.32, 1.7);

  // === Re-integrated Formal Site Nodes: Mini Core (B), Mini Pet (C), Seated Developer ===
  const raycastTargets: THREE.Object3D[] = [];
  const registerRaycastGroup = (id: StudioHotspotId, grp: THREE.Object3D) => {
    grp.traverse((node) => {
      node.userData.hotspotId = id;
      if ((node as THREE.Mesh).isMesh) raycastTargets.push(node);
    });
  };

  // Core Box on desk (aligned with R3 core anchor, crisp 4-layer silhouette)
  const miniCore = createDeskMiniCore();
  miniCore.group.position.set(0.232, DESK_TOP, -0.052);
  miniCore.group.scale.setScalar(1.12);
  studioRoot.add(miniCore.group);
  registerRaycastGroup("coreBox", miniCore.group);

  // Cat Voice Pet on desk (aligned with R3 pet anchor, angled toward room camera so lime face & headphones shine)
  const miniPet = createDeskMiniPet();
  miniPet.group.position.set(0.895, DESK_TOP, -0.025);
  miniPet.group.rotation.y = 0.58;
  miniPet.group.scale.setScalar(1.16);
  studioRoot.add(miniPet.group);
  registerRaycastGroup("pet", miniPet.group);

  // Developer seated inside ergonomic-chair coordinate frame
  const dev = createSeatedDeveloper();
  dev.group.position.set(-0.193, 0.028, 0.69);
  dev.group.rotation.y = PI - 0.48;
  dev.group.scale.setScalar(1.025);
  studioRoot.add(dev.group);

  // Dual curved monitor dynamic DisplayPixels textures (independent left & right)
  const screenLeft = createDisplayScreen(0, rand);
  const screenRight = createDisplayScreen(1, rand);

  // Spatial anchor Object3D nodes (R3-handoff.md local coordinates, core/pet slightly above center so icons frame silhouettes cleanly)
  const anchorNodes: Record<StudioHotspotId, THREE.Object3D> = {
    monitor: new THREE.Object3D(),
    server: new THREE.Object3D(),
    coreBox: new THREE.Object3D(),
    pet: new THREE.Object3D(),
  };
  anchorNodes.monitor.position.set(-0.412, 1.155, -0.515);
  anchorNodes.server.position.set(-1.042, 0.342, 0.478);
  anchorNodes.coreBox.position.set(0.226, 1.06, -0.04);
  anchorNodes.pet.position.set(0.905, 1.12, -0.025);
  for (const node of Object.values(anchorNodes)) studioRoot.add(node);

  // Per-object highlight material lists (populated as GLBs mount)
  const leftMonitorMats: THREE.MeshStandardMaterial[] = [];
  const rightMonitorMats: THREE.MeshStandardMaterial[] = [];
  const keyboardMats: THREE.MeshStandardMaterial[] = [];
  const serverMats: THREE.MeshStandardMaterial[] = [];

  // Async GLB Loader (Meshopt ONLY, zero Draco, true AbortController cancellation + per-batch invalidation)
  interface GlbBatchControl {
    failed: boolean;
    controller: AbortController;
  }

  let disposed = false;
  let decorStarted = false;
  const sceneAbortController = new AbortController();
  const activeBatches = new Set<GlbBatchControl>();
  const pendingModels = new Set<THREE.Object3D>();
  const gltfLoader = new GLTFLoader();
  gltfLoader.setMeshoptDecoder(MeshoptDecoder);

  function createBatchControl(): GlbBatchControl {
    const batch: GlbBatchControl = {
      failed: false,
      controller: new AbortController(),
    };
    activeBatches.add(batch);
    return batch;
  }

  function invalidateBatch(batch: GlbBatchControl): void {
    batch.failed = true;
    if (!batch.controller.signal.aborted) {
      batch.controller.abort();
    }
  }

  function flushPendingModels(): void {
    if (pendingModels.size === 0) return;
    const snapshot = Array.from(pendingModels);
    pendingModels.clear();
    for (const obj of snapshot) {
      disposeObject3D(obj);
    }
  }

  async function fetchAndParseGlb(name: string, batch: GlbBatchControl): Promise<THREE.Group | null> {
    const { signal } = batch.controller;
    if (disposed || batch.failed || signal.aborted) return null;
    const url = MODEL_PATHS[name];
    const res = await fetch(url, { signal });
    if (disposed || batch.failed || signal.aborted) return null;
    if (!res.ok) throw new Error(`GLB HTTP ${res.status}: ${name}`);
    const buffer = await res.arrayBuffer();
    if (disposed || batch.failed || signal.aborted) return null;
    const gltf = await gltfLoader.parseAsync(buffer, "");
    if (disposed || batch.failed || signal.aborted) {
      disposeObject3D(gltf.scene);
      return null;
    }
    gltf.scene.updateMatrixWorld(true);
    pendingModels.add(gltf.scene);
    return gltf.scene;
  }

  function placeModel(
    source: THREE.Group,
    x: number,
    y: number,
    z: number,
    rotY = 0,
    scale = 1,
    cloneSource = false
  ): THREE.Group {
    const obj = cloneSource ? source.clone(true) : source;
    obj.scale.multiplyScalar(scale);
    obj.position.set(x, y, z);
    obj.rotation.y = rotY;
    obj.traverse((n) => {
      if ((n as THREE.Mesh).isMesh) {
        const mesh = n as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        if (cloneSource) {
          mesh.material = Array.isArray(mesh.material)
            ? mesh.material.map((m) => m.clone())
            : mesh.material.clone();
        }
      }
    });
    studioRoot.add(obj);
    if (!cloneSource) {
      pendingModels.delete(source);
    }
    return obj;
  }

  let highlightedTarget: StudioHotspotId | null = null;
  let highlightedProjectId: string | null = null;
  let lastScreenRow = -1;
  let lastLeftHi = false;
  let lastRightHi = false;
  let rainTime = 0;
  let rainAccum = 0;
  let nextBlinkAt = 3.2;
  let blinkElapsed = 0;

  function refreshScreens(force = false): void {
    const isMon = highlightedTarget === "monitor";
    const leftHi = isMon && (!highlightedProjectId || !RIGHT_SCREEN_PROJECTS.has(highlightedProjectId));
    const rightHi =
      isMon &&
      (!highlightedProjectId ||
        RIGHT_SCREEN_PROJECTS.has(highlightedProjectId) ||
        BOTH_SCREEN_PROJECTS.has(highlightedProjectId));
    const row = Math.floor(rainTime * 0.42);
    if (force || row !== lastScreenRow || leftHi !== lastLeftHi || rightHi !== lastRightHi) {
      lastScreenRow = row;
      lastLeftHi = leftHi;
      lastRightHi = rightHi;
      screenLeft.update(rainTime, leftHi);
      screenRight.update(rainTime, rightHi);
    }
  }

  async function loadDecorModels(): Promise<void> {
    if (disposed || decorStarted) return;
    decorStarted = true;
    const decorBatch = createBatchControl();
    try {
      const decorEntries = await Promise.all(
        DECOR_MODELS.map(async (name) => [name, await fetchAndParseGlb(name, decorBatch)] as const)
      );
      if (disposed || decorBatch.failed || decorBatch.controller.signal.aborted) {
        flushPendingModels();
        return;
      }

      for (const [name, obj] of decorEntries) {
        if (!obj) continue;
        if (name === "potted_plant_02") {
          placeModel(obj, 1.343, 0, 0.568, -0.41, 1.02, false);
          addContactShadow(1.335, 0.007, 0.57, 0.82, 0.82);
        } else if (name === "potted_plant_04") {
          placeModel(obj, -0.696, DESK_TOP, -0.218, 0, 0.86, false);
          addContactShadow(-0.696, DESK_TOP + 0.003, -0.218, 0.28, 0.22);
        } else if (name === "teacup") {
          placeModel(obj, 0.515, DESK_TOP + 0.001, -0.036, 1.57, 1.075, false);
          addContactShadow(0.515, DESK_TOP + 0.002, -0.03, 0.24, 0.21);
        }
      }
      flushPendingModels();
      if (!renderer.getContext().isContextLost()) {
        renderer.shadowMap.needsUpdate = true;
        renderer.render(scene, orthoCam);
      }
    } catch (err) {
      const cancelledByDispose = disposed || sceneAbortController.signal.aborted;
      invalidateBatch(decorBatch);
      flushPendingModels();
      if (cancelledByDispose) return;
      console.error("[SceneA] Decor GLB load failed:", err);
    } finally {
      activeBatches.delete(decorBatch);
    }
  }

  const onVisibilityForDecor = () => {
    if (!document.hidden && !disposed) {
      document.removeEventListener("visibilitychange", onVisibilityForDecor);
      void loadDecorModels();
    }
  };

  // Stage 1 (Core 6 GLBs: 577,664 B) -> show scene fast -> Stage 2 (Decor 3 GLBs: 596,736 B)
  void (async () => {
    const coreBatch = createBatchControl();
    try {
      const coreEntries = await Promise.all(
        CORE_MODELS.map(async (name) => [name, await fetchAndParseGlb(name, coreBatch)] as const)
      );
      if (disposed || coreBatch.failed || coreBatch.controller.signal.aborted) {
        flushPendingModels();
        return;
      }

      const coreMap = new Map<string, THREE.Group>();
      for (const [name, obj] of coreEntries) {
        if (obj) coreMap.set(name, obj);
      }

      // Metal desk
      const deskSrc = coreMap.get("metal_office_desk");
      if (deskSrc) {
        const desk = placeModel(deskSrc, 0.156, 0.008, -0.387, 0, 1, false);
        desk.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) {
            const mat = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
            if (mat.color) mat.color.set(0xb6a597);
            if (typeof mat.roughness === "number") mat.roughness = 0.63;
          }
        });
      }

      // Ergonomic chair
      const chairSrc = coreMap.get("ergonomic-chair");
      if (chairSrc) {
        placeModel(chairSrc, -0.193, 0.028, 0.69, PI - 0.48, 1.025, false);
      }

      // Dual curved monitors (single GLB fetched & parsed once; right monitor cloned with independent materials)
      const monitorSrc = coreMap.get("curved-monitor");
      if (monitorSrc) {
        const leftMon = placeModel(monitorSrc, -0.416, DESK_TOP, -0.54, 0.17, 1.01, true);
        leftMon.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) {
            const mesh = o as THREE.Mesh;
            const mat = mesh.material as THREE.MeshStandardMaterial;
            if (mat.name === "DisplayPixels") {
              mat.dispose();
              mesh.material = screenLeft.material;
            } else if (mat.isMeshStandardMaterial) {
              leftMonitorMats.push(mat);
            }
          }
        });
        registerRaycastGroup("monitor", leftMon);

        const rightMon = placeModel(monitorSrc, 0.248, DESK_TOP, -0.54, -0.19, 1.01, false);
        rightMon.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) {
            const mesh = o as THREE.Mesh;
            const mat = mesh.material as THREE.MeshStandardMaterial;
            if (mat.name === "DisplayPixels") {
              mat.dispose();
              mesh.material = screenRight.material;
            } else if (mat.isMeshStandardMaterial) {
              rightMonitorMats.push(mat);
            }
          }
        });
        registerRaycastGroup("monitor", rightMon);
      }

      // Workstation tower
      const stationSrc = coreMap.get("workstation");
      if (stationSrc) {
        const station = placeModel(stationSrc, -1.088, 0.027, 0.184, 0.152, 1.26, false);
        station.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) {
            const mat = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
            if (mat.isMeshStandardMaterial && mat.name !== "power") {
              serverMats.push(mat);
            }
          }
        });
        registerRaycastGroup("server", station);
      }

      // Mechanical keyboard
      const kbSrc = coreMap.get("mechanical-keyboard");
      if (kbSrc) {
        const kb = placeModel(kbSrc, -0.14, DESK_TOP, -0.041, -0.04, 1.12, false);
        kb.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) {
            const mat = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
            if (mat.isMeshStandardMaterial) keyboardMats.push(mat);
          }
        });
        registerRaycastGroup("monitor", kb);
      }

      // Articulated desk lamp
      const lampSrc = coreMap.get("desk_lamp_arm_01");
      if (lampSrc) {
        const lamp = placeModel(lampSrc, 1.103, DESK_TOP, -0.34, 1.68, 1.05, false);
        lamp.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) {
            const mat = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
            if (mat.name.endsWith("_light") && mat.emissive) {
              mat.emissive.set(0xffce8b);
              mat.emissiveIntensity = 3.5;
            }
          }
        });
      }

      flushPendingModels();
      if (disposed || renderer.getContext().isContextLost()) {
        if (!disposed) ctx.onSceneAssetsError?.();
        return;
      }

      renderer.shadowMap.needsUpdate = true;
      applyOrthoCamera();
      renderer.render(scene, orthoCam);
      ctx.onSceneAssetsReady?.();

      // Stage 2: Decor 3 GLBs (后台打开时注册一次性切回前台补载)
      if (disposed) return;
      if (document.hidden) {
        document.addEventListener("visibilitychange", onVisibilityForDecor);
      } else {
        void loadDecorModels();
      }
    } catch (err) {
      const cancelledByDispose = disposed || sceneAbortController.signal.aborted;
      invalidateBatch(coreBatch);
      flushPendingModels();
      if (cancelledByDispose) return;
      console.error("[SceneA] GLB load failed:", err);
      ctx.onSceneAssetsError?.();
    } finally {
      activeBatches.delete(coreBatch);
    }
  })();

  applyOrthoCamera();

  const raycaster = new THREE.Raycaster();
  const tapVec = new THREE.Vector2();
  const projVec = new THREE.Vector3();

  function applyHighlightTint(
    mats: THREE.MeshStandardMaterial[],
    active: boolean,
    colorHex: number,
    dt: number
  ): void {
    const goal = active ? 0.34 : 0;
    const k = 1 - Math.exp(-dt * 12);
    for (const m of mats) {
      if (active) m.emissive.setHex(colorHex);
      m.emissiveIntensity = THREE.MathUtils.lerp(m.emissiveIntensity, goal, k);
    }
  }

  return {
    getActiveCamera() {
      return orthoCam;
    },

    getProjectedAnchors(): Record<StudioHotspotId, ProjectedAnchor> {
      studioRoot.updateMatrixWorld(true);
      const out = {} as Record<StudioHotspotId, ProjectedAnchor>;
      for (const id of ["monitor", "server", "coreBox", "pet"] as const) {
        anchorNodes[id].getWorldPosition(projVec);
        projVec.project(orthoCam);
        const u = (projVec.x + 1) * 0.5;
        const v = (1 - projVec.y) * 0.5;
        const visible = Math.abs(projVec.z) <= 1 && u >= 0.02 && u <= 0.98 && v >= 0.02 && v <= 0.98;
        out[id] = { u, v, visible };
      }
      return out;
    },

    update(dt, elapsed, pointer) {
      const clampedDt = Math.min(dt, 0.08);
      if (entryProgress < 1) {
        entryProgress = Math.min(1, entryProgress + clampedDt / 0.52);
      }

      // Smooth damped drag + gentle pointer parallax
      const desiredAz = THREE.MathUtils.clamp(targetAz + pointer.x * 0.045, 0.035, 1.06);
      currentAz = THREE.MathUtils.lerp(currentAz, desiredAz, 1 - Math.exp(-clampedDt * 7));
      applyOrthoCamera();

      // 24 fps cap for rain window shader & staggered monitor code scrolling
      rainAccum += clampedDt;
      if (rainAccum >= 1 / 24) {
        rainTime += Math.min(0.08, rainAccum);
        rainAccum = 0;
        rainMat.uniforms.uTime.value = rainTime;
        refreshScreens(false);
      }

      // Subtle living micro-motion (warm lamp flicker, developer breathing, pet blink)
      lampBounce.intensity = 0.4 + Math.sin(elapsed * 1.9) * 0.025;
      dev.torso.scale.y = 1 + Math.sin(elapsed * 1.65) * 0.012;
      dev.headGroup.rotation.y = Math.sin(elapsed * 0.7) * 0.04;
      miniPet.bodyPivot.position.y = 0.125 + Math.sin(elapsed * 2.2) * 0.005;

      let blinkScale = 1;
      if (elapsed >= nextBlinkAt) {
        blinkElapsed += clampedDt;
        if (blinkElapsed < 0.16) {
          blinkScale = Math.max(0.12, Math.abs(1 - (blinkElapsed / 0.16) * 2));
        } else {
          blinkElapsed = 0;
          nextBlinkAt = elapsed + 3.0 + rand() * 2.2;
        }
      }
      miniPet.setBlink(blinkScale);

      // Independent per-object highlight feedback (zero cross-coloring between monitors)
      const isMon = highlightedTarget === "monitor";
      const leftActive = isMon && (!highlightedProjectId || !RIGHT_SCREEN_PROJECTS.has(highlightedProjectId));
      const rightActive =
        isMon &&
        (!highlightedProjectId ||
          RIGHT_SCREEN_PROJECTS.has(highlightedProjectId) ||
          BOTH_SCREEN_PROJECTS.has(highlightedProjectId));

      applyHighlightTint(leftMonitorMats, leftActive, 0xffbb66, clampedDt);
      applyHighlightTint(rightMonitorMats, rightActive, 0xffbb66, clampedDt);
      applyHighlightTint(keyboardMats, isMon, 0xffbb66, clampedDt);
      applyHighlightTint(serverMats, highlightedTarget === "server", 0xffbb66, clampedDt);

      const coreGoal = highlightedTarget === "coreBox" ? 1.15 : 0.55;
      miniCore.highlightMat.emissiveIntensity = THREE.MathUtils.lerp(
        miniCore.highlightMat.emissiveIntensity,
        coreGoal,
        1 - Math.exp(-clampedDt * 10)
      );
      const petGoal = highlightedTarget === "pet" ? 0.35 : 0.04;
      miniPet.shellMat.emissiveIntensity = THREE.MathUtils.lerp(
        miniPet.shellMat.emissiveIntensity,
        petGoal,
        1 - Math.exp(-clampedDt * 10)
      );
    },

    resize(w, h) {
      aspect = w / Math.max(1, h);
      applyOrthoCamera();
    },

    onPointerDrag(dx) {
      targetAz = THREE.MathUtils.clamp(targetAz - dx * 0.004, 0.035, 1.06);
    },

    onPointerTap(ndcX, ndcY) {
      tapVec.set(ndcX, ndcY);
      raycaster.setFromCamera(tapVec, orthoCam);
      const hits = raycaster.intersectObjects(raycastTargets, false);
      const hitId = hits[0]?.object?.userData?.hotspotId as StudioHotspotId | undefined;
      if (hitId) onStudioHotspot?.(hitId);
    },

    setHighlightedTarget(targetId, projectId = null) {
      highlightedTarget =
        targetId === "monitor" || targetId === "coreBox" || targetId === "server" || targetId === "pet"
          ? targetId
          : null;
      highlightedProjectId = projectId ?? null;
      refreshScreens(true);
    },

    resetView() {
      targetAz = baseAz;
    },

    dispose() {
      disposed = true;
      document.removeEventListener("visibilitychange", onVisibilityForDecor);
      sceneAbortController.abort();
      for (const batch of activeBatches) {
        invalidateBatch(batch);
      }
      activeBatches.clear();
      flushPendingModels();
      if (keySpot.shadow.map) {
        keySpot.shadow.map.dispose();
        keySpot.shadow.map = null;
      }
      if (keySpot.shadow.mapPass) {
        keySpot.shadow.mapPass.dispose();
        keySpot.shadow.mapPass = null;
      }
      keySpot.shadow.dispose();
      keySpot.dispose();
      scene.remove(studioRoot);
      disposeObject3D(studioRoot);
      screenLeft.texture.dispose();
      screenRight.texture.dispose();
      screenLeft.material.dispose();
      screenRight.material.dispose();
      woodTex.dispose();
      skylineTex.dispose();
      shadeTex.dispose();
      glowTex.dispose();
      rainMat.dispose();
      // Restore clean B/C exposure & environment state so warm amber never tints cobalt or lime
      scene.environment = null;
      scene.environmentIntensity = 1;
      renderer.toneMappingExposure = 1.08;
      renderer.shadowMap.enabled = false;
    },
  };
}
