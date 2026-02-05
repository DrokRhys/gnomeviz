import { useRef, useMemo, useEffect } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { VariantVisual, HealthCategory } from '../../types';
import { useVariantStore } from '../../stores/variantStore';
import { getHealthColor } from '../../services/geometryFactory';

interface VariantInstancesProps {
  variants: VariantVisual[];
  maxInstances?: number;
}

export function VariantInstances({ variants, maxInstances = 10000 }: VariantInstancesProps) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const { raycaster, pointer, camera } = useThree();
  const { selectVariant, setHoveredVariant } = useVariantStore();

  const dummy = useMemo(() => new THREE.Object3D(), []);

  // Create geometry and material
  const { geometry, material } = useMemo(() => {
    const geometry = new THREE.SphereGeometry(0.4, 12, 12);
    const material = new THREE.MeshStandardMaterial({
      metalness: 0.4,
      roughness: 0.6,
    });

    return { geometry, material };
  }, []);

  // Update instance positions and colors
  useEffect(() => {
    if (!meshRef.current) return;

    const mesh = meshRef.current;
    const color = new THREE.Color();

    variants.forEach((variant, i) => {
      if (i >= maxInstances) return;

      // Set position
      dummy.position.set(
        variant.position[0],
        variant.position[1],
        variant.position[2]
      );

      // Scale based on variant type
      const scale = variant.variantType === 'SNP' ? 1 : variant.variantType === 'Insertion' ? 1.2 : 0.8;
      dummy.scale.setScalar(scale);

      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);

      // Set color based on health score
      color.copy(getHealthColor(variant.category));
      mesh.setColorAt(i, color);
    });

    mesh.count = Math.min(variants.length, maxInstances);
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [variants, maxInstances, dummy]);

  // Handle hover and click
  useFrame(() => {
    if (!meshRef.current) return;

    raycaster.setFromCamera(pointer, camera);
    const intersects = raycaster.intersectObject(meshRef.current);

    if (intersects.length > 0) {
      const instanceId = intersects[0].instanceId;
      if (instanceId !== undefined && instanceId < variants.length) {
        const variant = variants[instanceId];
        setHoveredVariant({
          id: variant.variantId,
          projectId: 0,
          chromosome: '',
          position: 0,
          reference: '',
          alternate: '',
          healthScore: variant.healthScore
            ? {
                id: 0,
                variantId: variant.variantId,
                score: variant.healthScore,
                category: variant.category as HealthCategory,
                deltas: {},
                calculatedAt: '',
              }
            : undefined,
        });
      }
    } else {
      setHoveredVariant(null);
    }
  });

  const handleClick = (event: THREE.Event) => {
    if (!meshRef.current) return;

    raycaster.setFromCamera(pointer, camera);
    const intersects = raycaster.intersectObject(meshRef.current);

    if (intersects.length > 0) {
      const instanceId = intersects[0].instanceId;
      if (instanceId !== undefined && instanceId < variants.length) {
        const variant = variants[instanceId];
        selectVariant({
          id: variant.variantId,
          projectId: 0,
          chromosome: '',
          position: 0,
          reference: '',
          alternate: '',
          healthScore: variant.healthScore
            ? {
                id: 0,
                variantId: variant.variantId,
                score: variant.healthScore,
                category: variant.category as HealthCategory,
                deltas: {},
                calculatedAt: '',
              }
            : undefined,
        });
      }
    }
  };

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, material, maxInstances]}
      onClick={handleClick}
      frustumCulled
    />
  );
}

// Highlight ring for selected/hovered variants
export function VariantHighlight({
  position,
  color = '#ffffff',
  scale = 1.5,
}: {
  position: [number, number, number];
  color?: string;
  scale?: number;
}) {
  const ringRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    if (ringRef.current) {
      ringRef.current.rotation.z = state.clock.elapsedTime;
    }
  });

  return (
    <mesh ref={ringRef} position={position}>
      <ringGeometry args={[0.5 * scale, 0.6 * scale, 32]} />
      <meshBasicMaterial color={color} side={THREE.DoubleSide} transparent opacity={0.8} />
    </mesh>
  );
}
