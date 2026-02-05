import { useRef, useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Stats, Grid } from '@react-three/drei';
import * as THREE from 'three';
import { useVisualizationStore } from '../../stores/visualizationStore';
import { useVariantStore } from '../../stores/variantStore';
import { ChromosomeVisualization } from './ChromosomeVisualization';
import { VariantInstances } from './VariantInstances';
import { GeneVisualization } from './GeneVisualization';
import { ContactWires } from './ContactWires';
import { getLODManager } from '../../services/lodManager';

export function GenomeScene() {
  const { camera } = useThree();
  const controlsRef = useRef<any>(null);
  const lodManager = useMemo(() => getLODManager(), []);

  const {
    showChromosomes,
    showGenes,
    showVariants,
    showContactWires,
    lodEnabled,
    setFps,
  } = useVisualizationStore();

  const { visibleVariants } = useVariantStore();

  // FPS counter
  const frameCount = useRef(0);
  const lastTime = useRef(performance.now());

  useFrame(() => {
    frameCount.current++;
    const now = performance.now();

    if (now - lastTime.current >= 1000) {
      setFps(frameCount.current);
      frameCount.current = 0;
      lastTime.current = now;
    }

    // Update LOD
    if (lodEnabled) {
      lodManager.update(camera);
    }
  });

  // Demo data for visualization
  const demoChromosomes = useMemo(() => generateDemoChromosomes(), []);
  const demoGenes = useMemo(() => generateDemoGenes(), []);
  const demoVariants = useMemo(() => generateDemoVariants(), []);
  const demoWires = useMemo(() => generateDemoContactWires(), []);

  return (
    <>
      {/* Lighting */}
      <ambientLight intensity={0.4} />
      <directionalLight position={[50, 50, 50]} intensity={0.8} castShadow />
      <directionalLight position={[-50, 50, -50]} intensity={0.3} />

      {/* Camera controls */}
      <OrbitControls
        ref={controlsRef}
        enableDamping
        dampingFactor={0.05}
        minDistance={10}
        maxDistance={1000}
        maxPolarAngle={Math.PI / 2}
      />

      {/* Grid helper */}
      <Grid
        position={[0, -1, 0]}
        args={[200, 200]}
        cellSize={10}
        cellThickness={0.5}
        cellColor="#334155"
        sectionSize={50}
        sectionThickness={1}
        sectionColor="#475569"
        fadeDistance={400}
        fadeStrength={1}
        infiniteGrid
      />

      {/* Chromosomes */}
      {showChromosomes &&
        demoChromosomes.map((chrom, i) => (
          <ChromosomeVisualization key={chrom.chromosome} data={chrom} index={i} />
        ))}

      {/* Genes */}
      {showGenes &&
        demoGenes.map((gene) => (
          <GeneVisualization key={gene.geneId} data={gene} />
        ))}

      {/* Variants */}
      {showVariants && <VariantInstances variants={demoVariants} />}

      {/* Contact wires */}
      {showContactWires && <ContactWires wires={demoWires} />}

      {/* Stats (development only) */}
      {process.env.NODE_ENV === 'development' && <Stats />}
    </>
  );
}

// Demo data generators
function generateDemoChromosomes() {
  const chromosomes = [];

  for (let i = 0; i < 5; i++) {
    const points: [number, number, number][] = [];
    const length = 100 + Math.random() * 50;

    for (let j = 0; j <= 20; j++) {
      const t = j / 20;
      points.push([
        t * length - length / 2,
        i * 15 + Math.sin(t * Math.PI * 2) * 2,
        Math.cos(t * Math.PI * 4) * 3,
      ]);
    }

    chromosomes.push({
      chromosome: `${i + 1}`,
      points,
      color: `hsl(${240 + i * 20}, 70%, 60%)`,
    });
  }

  return chromosomes;
}

function generateDemoGenes() {
  const genes = [];

  for (let i = 0; i < 10; i++) {
    const chromIndex = Math.floor(Math.random() * 5);
    const startX = Math.random() * 80 - 40;

    const exonCount = 3 + Math.floor(Math.random() * 4);
    const exonPositions = [];

    for (let j = 0; j < exonCount; j++) {
      exonPositions.push({
        position: [startX + j * 5, chromIndex * 15 + 2, 0] as [number, number, number],
        size: [3, 1, 1] as [number, number, number],
      });
    }

    genes.push({
      geneId: i,
      symbol: `GENE${i + 1}`,
      position: [startX + (exonCount * 5) / 2, chromIndex * 15 + 2, 0] as [number, number, number],
      size: [exonCount * 5, 1, 1] as [number, number, number],
      strand: Math.random() > 0.5 ? '+' : '-' as const,
      exonPositions,
    });
  }

  return genes;
}

function generateDemoVariants() {
  const variants = [];
  const categories = ['Low', 'Moderate', 'High'] as const;
  const types = ['SNP', 'Insertion', 'Deletion'] as const;

  for (let i = 0; i < 500; i++) {
    const chromIndex = Math.floor(Math.random() * 5);

    variants.push({
      variantId: i,
      position: [
        Math.random() * 100 - 50,
        chromIndex * 15 + 1,
        Math.random() * 4 - 2,
      ] as [number, number, number],
      healthScore: Math.random() * 100,
      category: categories[Math.floor(Math.random() * 3)],
      variantType: types[Math.floor(Math.random() * 3)],
    });
  }

  return variants;
}

function generateDemoContactWires() {
  const wires = [];

  for (let i = 0; i < 20; i++) {
    const chromIndex = Math.floor(Math.random() * 5);
    const startX = Math.random() * 60 - 30;
    const endX = startX + 10 + Math.random() * 30;
    const y = chromIndex * 15;

    wires.push({
      start: [startX, y + 2, 0] as [number, number, number],
      end: [endX, y + 2, 0] as [number, number, number],
      controlPoint: [(startX + endX) / 2, y + 10 + Math.random() * 10, 0] as [number, number, number],
      strength: Math.random(),
    });
  }

  return wires;
}
