import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { ContactWireVisual } from '../../types';
import { COLORS } from '../../services/geometryFactory';

interface ContactWiresProps {
  wires: ContactWireVisual[];
  opacity?: number;
  animated?: boolean;
}

export function ContactWires({ wires, opacity = 0.5, animated = true }: ContactWiresProps) {
  return (
    <group>
      {wires.map((wire, i) => (
        <ContactWire key={i} wire={wire} opacity={opacity} animated={animated} index={i} />
      ))}
    </group>
  );
}

interface ContactWireProps {
  wire: ContactWireVisual;
  opacity: number;
  animated: boolean;
  index: number;
}

function ContactWire({ wire, opacity, animated, index }: ContactWireProps) {
  const lineRef = useRef<THREE.Line>(null);
  const dashOffset = useRef(0);

  // Create curved line geometry
  const { geometry, material } = useMemo(() => {
    const start = new THREE.Vector3(wire.start[0], wire.start[1], wire.start[2]);
    const control = new THREE.Vector3(
      wire.controlPoint[0],
      wire.controlPoint[1],
      wire.controlPoint[2]
    );
    const end = new THREE.Vector3(wire.end[0], wire.end[1], wire.end[2]);

    const curve = new THREE.QuadraticBezierCurve3(start, control, end);
    const points = curve.getPoints(32);
    const geometry = new THREE.BufferGeometry().setFromPoints(points);

    // Color based on interaction strength
    const color = new THREE.Color(COLORS.contactWire);
    color.lerp(new THREE.Color('#ffffff'), wire.strength * 0.3);

    const material = new THREE.LineDashedMaterial({
      color,
      opacity: opacity * (0.3 + wire.strength * 0.7),
      transparent: true,
      dashSize: 1,
      gapSize: 0.5,
      linewidth: 2,
    });

    return { geometry, material };
  }, [wire, opacity]);

  // Animate dash offset
  useFrame((state) => {
    if (animated && lineRef.current) {
      dashOffset.current = (state.clock.elapsedTime * 0.5 + index * 0.1) % 2;
      (lineRef.current.material as THREE.LineDashedMaterial).dashOffset = -dashOffset.current;
    }
  });

  // Compute line distances for dashing
  useMemo(() => {
    geometry.computeBoundingBox();
    const positions = geometry.attributes.position.array;
    let lineLength = 0;

    for (let i = 3; i < positions.length; i += 3) {
      const dx = positions[i] - positions[i - 3];
      const dy = positions[i + 1] - positions[i - 2];
      const dz = positions[i + 2] - positions[i - 1];
      lineLength += Math.sqrt(dx * dx + dy * dy + dz * dz);
    }

    // Need to compute line distances for dashing to work
    const lineDistances = [];
    let totalDistance = 0;
    lineDistances.push(0);

    for (let i = 3; i < positions.length; i += 3) {
      const dx = positions[i] - positions[i - 3];
      const dy = positions[i + 1] - positions[i - 2];
      const dz = positions[i + 2] - positions[i - 1];
      totalDistance += Math.sqrt(dx * dx + dy * dy + dz * dz);
      lineDistances.push(totalDistance);
    }

    geometry.setAttribute(
      'lineDistance',
      new THREE.Float32BufferAttribute(lineDistances, 1)
    );
  }, [geometry]);

  return (
    <group>
      {/* Main wire */}
      <line ref={lineRef} geometry={geometry} material={material} />

      {/* Connection points */}
      <mesh position={wire.start}>
        <sphereGeometry args={[0.3, 8, 8]} />
        <meshBasicMaterial color={COLORS.contactWire} transparent opacity={0.8} />
      </mesh>

      <mesh position={wire.end}>
        <sphereGeometry args={[0.3, 8, 8]} />
        <meshBasicMaterial color={COLORS.contactWire} transparent opacity={0.8} />
      </mesh>

      {/* Strength indicator at control point */}
      {wire.strength > 0.5 && (
        <mesh position={wire.controlPoint}>
          <sphereGeometry args={[0.2, 8, 8]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.5} />
        </mesh>
      )}
    </group>
  );
}

// Glow effect for strong interactions
export function ContactWireGlow({
  position,
  strength,
}: {
  position: [number, number, number];
  strength: number;
}) {
  const glowRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    if (glowRef.current) {
      const scale = 1 + Math.sin(state.clock.elapsedTime * 2) * 0.1;
      glowRef.current.scale.setScalar(scale);
    }
  });

  return (
    <mesh ref={glowRef} position={position}>
      <sphereGeometry args={[0.5 * strength, 16, 16]} />
      <meshBasicMaterial
        color={COLORS.contactWire}
        transparent
        opacity={0.3 * strength}
      />
    </mesh>
  );
}
