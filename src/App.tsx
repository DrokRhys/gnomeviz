import { Component, type ReactNode, useEffect, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { useProjectStore } from './stores/projectStore';
import { GenomeScene } from './components/visualization/GenomeScene';
import { Sidebar } from './components/panels/Sidebar';
import { DetailPanel } from './components/panels/DetailPanel';
import { Toolbar } from './components/panels/Toolbar';
import { WelcomeScreen } from './components/panels/WelcomeScreen';
import { Onboarding } from './components/panels/Onboarding';
import { useApiKeyPresent } from './hooks/useTauriApi';

interface CanvasErrorBoundaryProps {
  children: ReactNode;
}

interface CanvasErrorBoundaryState {
  hasError: boolean;
}

class CanvasErrorBoundary extends Component<
  CanvasErrorBoundaryProps,
  CanvasErrorBoundaryState
> {
  constructor(props: CanvasErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): CanvasErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: unknown) {
    console.error('3D renderer failed to initialize in this WebView.', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-900">
          <div className="max-w-lg rounded-xl border border-slate-700 bg-slate-800 p-6 text-center">
            <h2 className="mb-2 text-lg font-semibold">3D viewport se nepodařilo inicializovat</h2>
            <p className="text-sm text-slate-300">
              Spusťte aplikaci přes `npm run tauri dev` (X11 mód), nebo aktualizujte GPU/WebKit
              ovladače. Ostatní panely aplikace zůstávají dostupné.
            </p>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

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
          <CanvasErrorBoundary>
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
          </CanvasErrorBoundary>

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
