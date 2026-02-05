/**
 * Level of Detail (LOD) Manager
 *
 * Manages detail levels for genomic visualization based on camera distance:
 * - < 50 units: Full 3D structure
 * - 50-200: Simplified box
 * - 200-500: Single colored box
 * - > 500: Billboard sprite
 */

import * as THREE from 'three';
import type { VariantVisual, GeneVisual } from '../types';

export enum LODLevel {
  Full = 0,      // < 50 units
  Simplified = 1, // 50-200 units
  Box = 2,       // 200-500 units
  Billboard = 3, // > 500 units
}

export interface LODThresholds {
  full: number;
  simplified: number;
  box: number;
}

const DEFAULT_THRESHOLDS: LODThresholds = {
  full: 50,
  simplified: 200,
  box: 500,
};

export class LODManager {
  private thresholds: LODThresholds;
  private currentLevel: LODLevel = LODLevel.Full;
  private lodObjects: Map<string, THREE.LOD> = new Map();
  private frameCount = 0;
  private updateInterval = 5; // Update every N frames

  constructor(thresholds?: Partial<LODThresholds>) {
    this.thresholds = { ...DEFAULT_THRESHOLDS, ...thresholds };
  }

  /**
   * Get LOD level based on distance
   */
  getLevelForDistance(distance: number): LODLevel {
    if (distance < this.thresholds.full) {
      return LODLevel.Full;
    } else if (distance < this.thresholds.simplified) {
      return LODLevel.Simplified;
    } else if (distance < this.thresholds.box) {
      return LODLevel.Box;
    }
    return LODLevel.Billboard;
  }

  /**
   * Create LOD object for a gene
   */
  createGeneLOD(gene: GeneVisual, id: string): THREE.LOD {
    const lod = new THREE.LOD();

    // Level 0: Full detail (exons + introns)
    const fullDetail = this.createFullDetailGene(gene);
    lod.addLevel(fullDetail, 0);

    // Level 1: Simplified (fewer segments)
    const simplified = this.createSimplifiedGene(gene);
    lod.addLevel(simplified, this.thresholds.full);

    // Level 2: Single box
    const box = this.createBoxGene(gene);
    lod.addLevel(box, this.thresholds.simplified);

    // Level 3: Billboard sprite
    const billboard = this.createBillboardGene(gene);
    lod.addLevel(billboard, this.thresholds.box);

    lod.name = `lod-gene-${id}`;
    this.lodObjects.set(id, lod);

    return lod;
  }

  /**
   * Create LOD object for variants (batch)
   */
  createVariantLOD(
    variants: VariantVisual[],
    id: string,
    maxInstances = 10000
  ): THREE.LOD {
    const lod = new THREE.LOD();

    // Level 0: Full spheres
    const fullDetail = this.createFullDetailVariants(variants, maxInstances);
    lod.addLevel(fullDetail, 0);

    // Level 1: Smaller spheres, fewer segments
    const simplified = this.createSimplifiedVariants(variants, maxInstances);
    lod.addLevel(simplified, this.thresholds.full);

    // Level 2: Points
    const points = this.createPointVariants(variants);
    lod.addLevel(points, this.thresholds.simplified);

    // Level 3: Aggregated heatmap
    const heatmap = this.createHeatmapVariants(variants);
    lod.addLevel(heatmap, this.thresholds.box);

    lod.name = `lod-variants-${id}`;
    this.lodObjects.set(id, lod);

    return lod;
  }

  private createFullDetailGene(gene: GeneVisual): THREE.Group {
    const group = new THREE.Group();

    // Full exon boxes
    gene.exonPositions.forEach((exon, i) => {
      const geometry = new THREE.BoxGeometry(
        exon.size[0],
        exon.size[1],
        exon.size[2]
      );
      const material = new THREE.MeshStandardMaterial({
        color: 0x3b82f6,
        metalness: 0.2,
        roughness: 0.8,
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(exon.position[0], exon.position[1], exon.position[2]);
      group.add(mesh);
    });

    return group;
  }

  private createSimplifiedGene(gene: GeneVisual): THREE.Group {
    const group = new THREE.Group();

    // Simplified exon boxes (fewer faces)
    gene.exonPositions.forEach((exon) => {
      const geometry = new THREE.BoxGeometry(
        exon.size[0],
        exon.size[1],
        exon.size[2],
        1, 1, 1 // Minimal segments
      );
      const material = new THREE.MeshBasicMaterial({ color: 0x3b82f6 });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(exon.position[0], exon.position[1], exon.position[2]);
      group.add(mesh);
    });

    return group;
  }

  private createBoxGene(gene: GeneVisual): THREE.Mesh {
    // Single box representing entire gene
    const size = gene.size;
    const geometry = new THREE.BoxGeometry(size[0], size[1], size[2], 1, 1, 1);
    const material = new THREE.MeshBasicMaterial({ color: 0x3b82f6 });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(gene.position[0], gene.position[1], gene.position[2]);
    return mesh;
  }

  private createBillboardGene(gene: GeneVisual): THREE.Sprite {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;

    // Draw gene indicator
    ctx.fillStyle = '#3b82f6';
    ctx.fillRect(8, 24, 48, 16);

    const texture = new THREE.CanvasTexture(canvas);
    const material = new THREE.SpriteMaterial({ map: texture });
    const sprite = new THREE.Sprite(material);
    sprite.position.set(gene.position[0], gene.position[1], gene.position[2]);
    sprite.scale.set(gene.size[0], gene.size[1], 1);

    return sprite;
  }

  private createFullDetailVariants(
    variants: VariantVisual[],
    maxInstances: number
  ): THREE.InstancedMesh {
    const geometry = new THREE.SphereGeometry(0.5, 16, 16);
    const material = new THREE.MeshStandardMaterial({
      metalness: 0.3,
      roughness: 0.7,
    });

    const mesh = new THREE.InstancedMesh(geometry, material, maxInstances);
    this.updateInstancedMesh(mesh, variants);

    return mesh;
  }

  private createSimplifiedVariants(
    variants: VariantVisual[],
    maxInstances: number
  ): THREE.InstancedMesh {
    const geometry = new THREE.SphereGeometry(0.4, 8, 8);
    const material = new THREE.MeshBasicMaterial();

    const mesh = new THREE.InstancedMesh(geometry, material, maxInstances);
    this.updateInstancedMesh(mesh, variants);

    return mesh;
  }

  private createPointVariants(variants: VariantVisual[]): THREE.Points {
    const positions: number[] = [];
    const colors: number[] = [];

    variants.forEach((v) => {
      positions.push(v.position[0], v.position[1], v.position[2]);

      const color = this.getHealthColor(v.category);
      colors.push(color.r, color.g, color.b);
    });

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(positions, 3)
    );
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));

    const material = new THREE.PointsMaterial({
      size: 2,
      vertexColors: true,
      sizeAttenuation: true,
    });

    return new THREE.Points(geometry, material);
  }

  private createHeatmapVariants(variants: VariantVisual[]): THREE.Mesh {
    // Create a simplified heatmap representation
    const geometry = new THREE.PlaneGeometry(100, 10, 100, 1);
    const material = new THREE.MeshBasicMaterial({
      color: 0x8b5cf6,
      transparent: true,
      opacity: 0.5,
    });

    const mesh = new THREE.Mesh(geometry, material);
    mesh.rotation.x = -Math.PI / 2;

    return mesh;
  }

  private updateInstancedMesh(
    mesh: THREE.InstancedMesh,
    variants: VariantVisual[]
  ): void {
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    variants.forEach((variant, i) => {
      if (i >= mesh.count) return;

      dummy.position.set(
        variant.position[0],
        variant.position[1],
        variant.position[2]
      );
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);

      color.copy(this.getHealthColor(variant.category));
      mesh.setColorAt(i, color);
    });

    mesh.count = Math.min(variants.length, mesh.count);
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  private getHealthColor(category?: string): THREE.Color {
    switch (category) {
      case 'Low':
        return new THREE.Color(0x22c55e);
      case 'Moderate':
        return new THREE.Color(0xeab308);
      case 'High':
        return new THREE.Color(0xef4444);
      default:
        return new THREE.Color(0x8b5cf6);
    }
  }

  /**
   * Update LOD objects based on camera position
   */
  update(camera: THREE.Camera): void {
    this.frameCount++;
    if (this.frameCount % this.updateInterval !== 0) return;

    this.lodObjects.forEach((lod) => {
      lod.update(camera);
    });
  }

  /**
   * Get current LOD statistics
   */
  getStats(): { level: LODLevel; objectCount: number } {
    return {
      level: this.currentLevel,
      objectCount: this.lodObjects.size,
    };
  }

  /**
   * Dispose of all LOD objects
   */
  dispose(): void {
    this.lodObjects.forEach((lod) => {
      lod.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
    });
    this.lodObjects.clear();
  }
}

// Singleton instance
let lodManager: LODManager | null = null;

export function getLODManager(): LODManager {
  if (!lodManager) {
    lodManager = new LODManager();
  }
  return lodManager;
}

export function disposeLODManager(): void {
  if (lodManager) {
    lodManager.dispose();
    lodManager = null;
  }
}
