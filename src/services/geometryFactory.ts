/**
 * Geometry Factory for 3D Visualization
 *
 * Creates Three.js geometries for genomic elements:
 * - Chromosomes: CatmullRomCurve3 → TubeGeometry
 * - Genes: BoxGeometry (exons) + CylinderGeometry (introns)
 * - Enhancers: SphereGeometry with glow shader
 * - Contact wires: QuadraticBezierCurve3
 * - Variants: InstancedMesh with health-based coloring
 */

import * as THREE from 'three';
import type {
  ChromosomeVisual,
  GeneVisual,
  VariantVisual,
  RegulatoryVisual,
  ContactWireVisual,
  HealthCategory,
} from '../types';

// Color constants
export const COLORS = {
  chromosome: new THREE.Color('#6366f1'),
  geneExon: new THREE.Color('#3b82f6'),
  geneIntron: new THREE.Color('#94a3b8'),
  enhancer: new THREE.Color('#f59e0b'),
  variant: new THREE.Color('#8b5cf6'),
  contactWire: new THREE.Color('#06b6d4'),

  // Health score colors
  healthLow: new THREE.Color('#22c55e'),
  healthModerate: new THREE.Color('#eab308'),
  healthHigh: new THREE.Color('#ef4444'),
};

export function getHealthColor(category?: HealthCategory): THREE.Color {
  switch (category) {
    case 'Low':
      return COLORS.healthLow;
    case 'Moderate':
      return COLORS.healthModerate;
    case 'High':
      return COLORS.healthHigh;
    default:
      return COLORS.variant;
  }
}

/**
 * Create chromosome spine curve from 3D points
 */
export function createChromosomeCurve(
  points: [number, number, number][]
): THREE.CatmullRomCurve3 {
  const vectors = points.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
  return new THREE.CatmullRomCurve3(vectors, false, 'catmullrom', 0.5);
}

/**
 * Create chromosome tube geometry
 */
export function createChromosomeGeometry(
  chromosome: ChromosomeVisual,
  tubularSegments = 100,
  radius = 1,
  radialSegments = 8
): THREE.TubeGeometry {
  const curve = createChromosomeCurve(chromosome.points);
  return new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, false);
}

/**
 * Create gene box geometry (for exons)
 */
export function createExonGeometry(
  width: number,
  height: number,
  depth: number
): THREE.BoxGeometry {
  return new THREE.BoxGeometry(width, height, depth);
}

/**
 * Create intron cylinder geometry
 */
export function createIntronGeometry(
  length: number,
  radius = 0.2
): THREE.CylinderGeometry {
  return new THREE.CylinderGeometry(radius, radius, length, 8);
}

/**
 * Create enhancer sphere geometry with glow effect
 */
export function createEnhancerGeometry(radius: number): THREE.SphereGeometry {
  return new THREE.SphereGeometry(radius, 16, 16);
}

/**
 * Create contact wire curve
 */
export function createContactWireCurve(
  wire: ContactWireVisual
): THREE.QuadraticBezierCurve3 {
  const start = new THREE.Vector3(wire.start[0], wire.start[1], wire.start[2]);
  const control = new THREE.Vector3(
    wire.controlPoint[0],
    wire.controlPoint[1],
    wire.controlPoint[2]
  );
  const end = new THREE.Vector3(wire.end[0], wire.end[1], wire.end[2]);

  return new THREE.QuadraticBezierCurve3(start, control, end);
}

/**
 * Create line geometry from curve
 */
export function createWireGeometry(
  curve: THREE.QuadraticBezierCurve3,
  segments = 20
): THREE.BufferGeometry {
  const points = curve.getPoints(segments);
  return new THREE.BufferGeometry().setFromPoints(points);
}

/**
 * Create variant sphere geometry
 */
export function createVariantGeometry(radius = 0.5): THREE.SphereGeometry {
  return new THREE.SphereGeometry(radius, 8, 8);
}

/**
 * Create instanced mesh for variants (performance optimization)
 */
export function createVariantInstancedMesh(
  variants: VariantVisual[],
  geometry: THREE.SphereGeometry,
  maxInstances: number
): THREE.InstancedMesh {
  const material = new THREE.MeshStandardMaterial({
    metalness: 0.3,
    roughness: 0.7,
  });

  const mesh = new THREE.InstancedMesh(geometry, material, maxInstances);

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  variants.forEach((variant, i) => {
    if (i >= maxInstances) return;

    // Set position
    dummy.position.set(
      variant.position[0],
      variant.position[1],
      variant.position[2]
    );
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);

    // Set color based on health score
    color.copy(getHealthColor(variant.category));
    mesh.setColorAt(i, color);
  });

  mesh.count = Math.min(variants.length, maxInstances);
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

  return mesh;
}

/**
 * Update instanced mesh positions and colors
 */
export function updateVariantInstancedMesh(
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

    color.copy(getHealthColor(variant.category));
    mesh.setColorAt(i, color);
  });

  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
}

/**
 * Create glow shader material for enhancers
 */
export function createGlowMaterial(color: THREE.Color): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      glowColor: { value: color },
      viewVector: { value: new THREE.Vector3() },
      coefficient: { value: 0.5 },
      power: { value: 2.0 },
    },
    vertexShader: `
      uniform vec3 viewVector;
      uniform float coefficient;
      uniform float power;
      varying float intensity;

      void main() {
        vec3 vNormal = normalize(normalMatrix * normal);
        vec3 vNormel = normalize(normalMatrix * viewVector);
        intensity = pow(coefficient - dot(vNormal, vNormel), power);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 glowColor;
      varying float intensity;

      void main() {
        vec3 glow = glowColor * intensity;
        gl_FragColor = vec4(glow, intensity);
      }
    `,
    side: THREE.FrontSide,
    blending: THREE.AdditiveBlending,
    transparent: true,
  });
}

/**
 * Convert genomic coordinates to 3D space
 */
export function genomicToWorld(
  chromosome: string,
  position: number,
  chromosomeIndex: number,
  scale = 0.00001
): [number, number, number] {
  // Simple linear mapping - in production, use chromosome lengths
  const x = position * scale;
  const y = chromosomeIndex * 10; // Stack chromosomes vertically
  const z = 0;

  return [x, y, z];
}

/**
 * Convert 3D position back to genomic coordinates
 */
export function worldToGenomic(
  x: number,
  y: number,
  scale = 0.00001
): { chromosome: string; position: number } {
  const chromosomeIndex = Math.round(y / 10);
  const position = Math.round(x / scale);

  // Map index to chromosome name (1-22, X, Y, M)
  const chromosomes = [
    '1', '2', '3', '4', '5', '6', '7', '8', '9', '10',
    '11', '12', '13', '14', '15', '16', '17', '18', '19', '20',
    '21', '22', 'X', 'Y', 'M',
  ];

  return {
    chromosome: chromosomes[chromosomeIndex] || '1',
    position: Math.max(0, position),
  };
}

/**
 * Create a gene structure group (exons + introns)
 */
export function createGeneGroup(gene: GeneVisual): THREE.Group {
  const group = new THREE.Group();

  // Create exons
  gene.exonPositions.forEach((exon, i) => {
    const geometry = createExonGeometry(exon.size[0], exon.size[1], exon.size[2]);
    const material = new THREE.MeshStandardMaterial({
      color: COLORS.geneExon,
      metalness: 0.2,
      roughness: 0.8,
    });

    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(exon.position[0], exon.position[1], exon.position[2]);
    mesh.name = `exon-${i}`;
    group.add(mesh);
  });

  // Create intron connectors
  for (let i = 0; i < gene.exonPositions.length - 1; i++) {
    const exon1 = gene.exonPositions[i];
    const exon2 = gene.exonPositions[i + 1];

    const start = new THREE.Vector3(
      exon1.position[0] + exon1.size[0] / 2,
      exon1.position[1],
      exon1.position[2]
    );
    const end = new THREE.Vector3(
      exon2.position[0] - exon2.size[0] / 2,
      exon2.position[1],
      exon2.position[2]
    );

    const length = start.distanceTo(end);
    const geometry = createIntronGeometry(length);
    const material = new THREE.MeshStandardMaterial({
      color: COLORS.geneIntron,
      metalness: 0.1,
      roughness: 0.9,
    });

    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.copy(start.clone().add(end).multiplyScalar(0.5));
    mesh.lookAt(end);
    mesh.rotateX(Math.PI / 2);
    mesh.name = `intron-${i}`;
    group.add(mesh);
  }

  group.name = `gene-${gene.symbol}`;
  group.userData = { geneId: gene.geneId, symbol: gene.symbol };

  return group;
}
