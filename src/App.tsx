import { useEffect, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { useProjectStore } from './stores/projectStore';
import { GenomeScene } from './components/visualization/GenomeScene';
import { Sidebar } from './components/panels/Sidebar';
import { DetailPanel } from './components/panels/DetailPanel';
import { Toolbar } from './components/panels/Toolbar';
import { WelcomeScreen } from './components/panels/WelcomeScreen';
import { Onboarding } from './components/panels/Onboarding';
import { useApiKeyPresent } from './hooks/useTauriApi';

export default function App() {
  const { currentProject } = useProjectStore();
  const [showDetail, setShowDetail] = useState(false);
  const [demoMode, setDemoMode] = useState(false);
  const [demoChecked, setDemoChecked] = useState(false);
  const apiKeyPresent = useApiKeyPresent();

  useEffect(() => {
    const stored = localStorage.getItem('gnomeviz.demoMode');
    setDemoMode(stored === '1');
    setDemoChecked(true);
  }, []);

  const handleEnableDemo = () => {
    localStorage.setItem('gnomeviz.demoMode', '1');
    setDemoMode(true);
  };

  const handleOnboardingComplete = () => {
    apiKeyPresent.refetch();
  };

  if (!demoChecked || apiKeyPresent.isLoading) {
    return <div className="h-full w-full bg-slate-900" />;
  }

  if (!apiKeyPresent.data && !demoMode) {
    return (
      <Onboarding onComplete={handleOnboardingComplete} onEnableDemo={handleEnableDemo} />
    );
  }

  if (!currentProject) {
    return <WelcomeScreen />;
  }

  return (
    <div className="h-full flex flex-col bg-slate-900">
      {/* Top toolbar */}
      <Toolbar />

      <div className="flex-1 flex overflow-hidden">
        {/* Left sidebar */}
        <Sidebar />

        {/* Main 3D viewport */}
        <div className="flex-1 relative">
          <Canvas
            className="three-canvas"
            camera={{ position: [0, 50, 100], fov: 60 }}
            gl={{ antialias: true, alpha: false }}
            onCreated={({ gl }) => {
              gl.setClearColor('#0f172a');
            }}
          >
            <GenomeScene />
          </Canvas>

          {/* Viewport overlay controls */}
          <div className="absolute bottom-4 left-4 text-slate-400 text-sm">
            <div className="bg-slate-800/80 backdrop-blur-sm rounded px-3 py-2">
              <span className="font-mono">WASD</span> - Move |{' '}
              <span className="font-mono">Mouse</span> - Look |{' '}
              <span className="font-mono">Scroll</span> - Zoom
            </div>
          </div>
        </div>

        {/* Right detail panel */}
        {showDetail && <DetailPanel onClose={() => setShowDetail(false)} />}
      </div>
    </div>
  );
}
