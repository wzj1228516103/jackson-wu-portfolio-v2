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
 * 递归彻底释放 Object3D 下所有几何体、材质、纹理与灯光阴影 RenderTarget，防止场景切换显存/内存泄漏。
 */
export function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const light = obj as THREE.Light & {
      shadow?: {
        map?: THREE.WebGLRenderTarget | null;
        mapPass?: THREE.WebGLRenderTarget | null;
        dispose?: () => void;
      };
      dispose?: () => void;
    };
    if (light.isLight) {
      if (light.shadow) {
        if (light.shadow.map) {
          light.shadow.map.dispose();
          light.shadow.map = null;
        }
        if (light.shadow.mapPass) {
          light.shadow.mapPass.dispose();
          light.shadow.mapPass = null;
        }
        light.shadow.dispose?.();
      }
      light.dispose?.();
    }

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
