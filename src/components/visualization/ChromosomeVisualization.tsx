import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Text } from '@react-three/drei';
import type { ChromosomeVisual } from '../../types';
import { createChromosomeCurve, COLORS } from '../../services/geometryFactory';

interface ChromosomeVisualizationProps {
  data: ChromosomeVisual;
  index: number;
}

export function ChromosomeVisualization({ data, index }: ChromosomeVisualizationProps) {
  const meshRef = useRef<THREE.Mesh>(null);

  const { geometry, material } = useMemo(() => {
    const curve = createChromosomeCurve(data.points);

    const geometry = new THREE.TubeGeometry(curve, 64, 0.8, 8, false);

    const material = new THREE.MeshStandardMaterial({
      color: data.color || COLORS.chromosome,
      metalness: 0.3,
      roughness: 0.7,
      transparent: true,
      opacity: 0.8,
    });

    return { geometry, material };
  }, [data]);

  // Subtle animation
  useFrame((state) => {
    if (meshRef.current) {
      meshRef.current.rotation.z = Math.sin(state.clock.elapsedTime * 0.1 + index) * 0.01;
    }
  });

  // Calculate label position (first point of the curve)
  const labelPosition = useMemo(() => {
    const firstPoint = data.points[0];
    return [firstPoint[0] - 5, firstPoint[1], firstPoint[2]] as [number, number, number];
  }, [data.points]);

  return (
    <group>
      <mesh ref={meshRef} geometry={geometry} material={material}>
        {/* Chromosome outline for better visibility */}
        <mesh>
          <tubeGeometry args={[createChromosomeCurve(data.points), 64, 0.85, 8, false]} />
          <meshBasicMaterial color="#1e293b" side={THREE.BackSide} />
        </mesh>
      </mesh>

      {/* Chromosome label */}
      <Text
        position={labelPosition}
        fontSize={1.5}
        color="#94a3b8"
        anchorX="right"
        anchorY="middle"
      >
        chr{data.chromosome}
      </Text>

      {/* Centromere indicator (simplified) */}
      <mesh position={[0, index * 15, 0]}>
        <sphereGeometry args={[1.2, 16, 16]} />
        <meshStandardMaterial color="#475569" />
      </mesh>
    </group>
  );
}
