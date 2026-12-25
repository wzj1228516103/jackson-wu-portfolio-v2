import * as THREE from "three";
import type { CoreLayerId, PetMood, StudioHotspotId } from "../types";

export interface ProjectedAnchor {
  u: number;
  v: number;
  visible: boolean;
}

export interface SceneMountContext {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  width: number;
  height: number;
  getSharedEnvTexture: () => THREE.Texture;
  onSceneAssetsReady?: () => void;
  onSceneAssetsError?: () => void;
  onStudioHotspot?: (id: StudioHotspotId) => void;
  onCoreLayerSelect?: (layer: CoreLayerId) => void;
  onPetInteract?: () => void;
}

export interface InteractiveSceneController {
  update(dt: number, elapsed: number, pointer: { x: number; y: number }): void;
  resize(width: number, height: number): void;
  getActiveCamera?(): THREE.Camera;
  getProjectedAnchors?(): Record<StudioHotspotId, ProjectedAnchor> | null;
  onPointerDrag?(dx: number, dy: number): void;
  onPointerTap?(ndcX: number, ndcY: number): void;
  setHighlightedTarget?(targetId: string | null, projectId?: string | null): void;
  setExplode?(value: number): void;
  resetView?(): void;
  setPetMood?(mood: PetMood, audioLevel: number): void;
  dispose(): void;
}

const TEXTURE_KEYS = [
  "map",
  "emissiveMap",
  "roughnessMap",
  "metalnessMap",
  "normalMap",
  "bumpMap",
  "alphaMap",
  "aoMap",
  "envMap",
  "lightMap",
  "specularMap",
] as const;

function disposeMaterial(mat: THREE.Material): void {
  const record = mat as unknown as Record<string, unknown>;
  for (const key of TEXTURE_KEYS) {
    const tex = record[key];
    if (tex instanceof THREE.Texture) {
      tex.dispose();
    }
  }
  mat.dispose();
}

/**
 * 递归彻底释放 Object3D 下所有几何体、材质与纹理，防止场景切换内存泄漏。
 */
export function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh | THREE.Line | THREE.Points;
    if (mesh.geometry instanceof THREE.BufferGeometry) {
      mesh.geometry.dispose();
    }
    const mat = (mesh as { material?: THREE.Material | THREE.Material[] }).material;
    if (Array.isArray(mat)) {
      for (const m of mat) disposeMaterial(m);
    } else if (mat) {
      disposeMaterial(mat);
    }
  });
  root.clear();
}
