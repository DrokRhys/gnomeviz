import { useMemo, useState } from 'react';
import { Text, Html } from '@react-three/drei';
import * as THREE from 'three';
import type { GeneVisual } from '../../types';
import { COLORS } from '../../services/geometryFactory';

interface GeneVisualizationProps {
  data: GeneVisual;
  showLabel?: boolean;
}

export function GeneVisualization({ data, showLabel = true }: GeneVisualizationProps) {
  const [hovered, setHovered] = useState(false);

  // Create exon and intron geometries
  const exonMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: hovered ? '#60a5fa' : COLORS.geneExon,
        metalness: 0.2,
        roughness: 0.8,
        emissive: hovered ? '#3b82f6' : '#000000',
        emissiveIntensity: hovered ? 0.2 : 0,
      }),
    [hovered]
  );

  const intronMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: COLORS.geneIntron,
        metalness: 0.1,
        roughness: 0.9,
      }),
    []
  );

  // Create intron connections between exons
  const introns = useMemo(() => {
    const connections = [];

    for (let i = 0; i < data.exonPositions.length - 1; i++) {
      const exon1 = data.exonPositions[i];
      const exon2 = data.exonPositions[i + 1];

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

      connections.push({ start, end, length: start.distanceTo(end) });
    }

    return connections;
  }, [data.exonPositions]);

  // Strand indicator arrow
  const arrowDirection = data.strand === '+' ? 1 : -1;

  return (
    <group
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
    >
      {/* Exons */}
      {data.exonPositions.map((exon, i) => (
        <mesh
          key={`exon-${i}`}
          position={exon.position}
          material={exonMaterial}
        >
          <boxGeometry args={[exon.size[0], exon.size[1], exon.size[2]]} />
        </mesh>
      ))}

      {/* Introns */}
      {introns.map((intron, i) => {
        const midpoint = intron.start.clone().add(intron.end).multiplyScalar(0.5);
        const direction = intron.end.clone().sub(intron.start).normalize();

        return (
          <mesh
            key={`intron-${i}`}
            position={[midpoint.x, midpoint.y, midpoint.z]}
            material={intronMaterial}
            rotation={[0, 0, Math.atan2(direction.y, direction.x)]}
          >
            <cylinderGeometry args={[0.15, 0.15, intron.length, 8]} />
          </mesh>
        );
      })}

      {/* Strand direction arrow */}
      <mesh
        position={[
          data.position[0] + (data.size[0] / 2 + 1) * arrowDirection,
          data.position[1],
          data.position[2],
        ]}
        rotation={[0, 0, arrowDirection === 1 ? -Math.PI / 2 : Math.PI / 2]}
      >
        <coneGeometry args={[0.4, 1, 8]} />
        <meshStandardMaterial color={COLORS.geneExon} />
      </mesh>

      {/* Gene label */}
      {showLabel && (
        <Text
          position={[data.position[0], data.position[1] + 2, data.position[2]]}
          fontSize={0.8}
          color={hovered ? '#60a5fa' : '#cbd5e1'}
          anchorX="center"
          anchorY="bottom"
        >
          {data.symbol}
        </Text>
      )}

      {/* Hover tooltip */}
      {hovered && (
        <Html position={[data.position[0], data.position[1] + 3, data.position[2]]}>
          <div className="bg-slate-800 text-white px-3 py-2 rounded-lg shadow-lg text-sm whitespace-nowrap">
            <div className="font-semibold">{data.symbol}</div>
            <div className="text-slate-400 text-xs">
              {data.exonPositions.length} exons | {data.strand} strand
            </div>
          </div>
        </Html>
      )}
    </group>
  );
}
