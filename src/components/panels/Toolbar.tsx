import { useState } from 'react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import * as Dialog from '@radix-ui/react-dialog';
import { useProjectStore } from '../../stores/projectStore';
import { useVisualizationStore } from '../../stores/visualizationStore';
import { HelpTip } from '../ui/HelpTip';
import { availableLanguages, setLanguage, getStoredLanguage } from '../../i18n';
import {
  useApiKeyPresent,
  useSetApiKey,
  useClearApiKey,
  useVerifyApiKey,
} from '../../hooks/useTauriApi';

export function Toolbar() {
  const { currentProject } = useProjectStore();
  const { fps, resetView } = useVisualizationStore();
  const [showSettings, setShowSettings] = useState(false);

  return (
    <header className="h-12 bg-slate-800 border-b border-slate-700 flex items-center justify-between px-4">
      {/* Left section */}
      <div className="flex items-center gap-4">
        {/* Logo */}
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 bg-gradient-to-br from-indigo-500 to-purple-600 rounded" />
          <span className="font-semibold text-lg">GnomeViz</span>
        </div>

        {/* Project name */}
        {currentProject && (
          <div className="flex items-center gap-2 text-slate-400">
            <span>/</span>
            <span className="text-white">{currentProject.name}</span>
          </div>
        )}
      </div>

      {/* Center section - View controls */}
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-2">
          <button
            onClick={resetView}
            className="px-3 py-1.5 text-sm bg-slate-700 hover:bg-slate-600 rounded transition-colors"
            title="Reset view"
          >
            Reset View
          </button>
          <HelpTip textKey="toolbar.resetView" />
        </div>

        <ViewDropdown />
      </div>

      {/* Right section */}
      <div className="flex items-center gap-4">
        {/* FPS counter */}
        <div className="flex items-center gap-2 text-xs text-slate-500 font-mono">
          <span>{fps} FPS</span>
          <HelpTip textKey="toolbar.fps" />
        </div>

        {/* Settings */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowSettings(true)}
            className="p-2 hover:bg-slate-700 rounded transition-colors"
            title="Settings"
          >
            <SettingsIcon />
          </button>
          <HelpTip textKey="toolbar.settings" />
        </div>
      </div>

      {/* Settings Dialog */}
      <SettingsDialog open={showSettings} onOpenChange={setShowSettings} />
    </header>
  );
}

function ViewDropdown() {
  const {
    showChromosomes,
    showGenes,
    showVariants,
    showRegulatoryElements,
    showContactWires,
    showLabels,
    setShowChromosomes,
    setShowGenes,
    setShowVariants,
    setShowRegulatoryElements,
    setShowContactWires,
    setShowLabels,
  } = useVisualizationStore();

  return (
    <DropdownMenu.Root>
      <div className="flex items-center gap-2">
        <DropdownMenu.Trigger asChild>
          <button className="px-3 py-1.5 text-sm bg-slate-700 hover:bg-slate-600 rounded transition-colors flex items-center gap-2">
            View
            <ChevronDownIcon />
          </button>
        </DropdownMenu.Trigger>
        <HelpTip textKey="toolbar.viewMenu" />
      </div>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          className="bg-slate-800 border border-slate-700 rounded-lg p-1 min-w-[180px] shadow-xl"
          sideOffset={5}
        >
          <DropdownMenu.CheckboxItem
            className="flex items-center gap-2 px-3 py-2 text-sm rounded hover:bg-slate-700 cursor-pointer outline-none"
            checked={showChromosomes}
            onCheckedChange={setShowChromosomes}
          >
            <CheckIndicator checked={showChromosomes} />
            Chromosomes
          </DropdownMenu.CheckboxItem>

          <DropdownMenu.CheckboxItem
            className="flex items-center gap-2 px-3 py-2 text-sm rounded hover:bg-slate-700 cursor-pointer outline-none"
            checked={showGenes}
            onCheckedChange={setShowGenes}
          >
            <CheckIndicator checked={showGenes} />
            Genes
          </DropdownMenu.CheckboxItem>

          <DropdownMenu.CheckboxItem
            className="flex items-center gap-2 px-3 py-2 text-sm rounded hover:bg-slate-700 cursor-pointer outline-none"
            checked={showVariants}
            onCheckedChange={setShowVariants}
          >
            <CheckIndicator checked={showVariants} />
            Variants
          </DropdownMenu.CheckboxItem>

          <DropdownMenu.CheckboxItem
            className="flex items-center gap-2 px-3 py-2 text-sm rounded hover:bg-slate-700 cursor-pointer outline-none"
            checked={showRegulatoryElements}
            onCheckedChange={setShowRegulatoryElements}
          >
            <CheckIndicator checked={showRegulatoryElements} />
            Regulatory Elements
          </DropdownMenu.CheckboxItem>

          <DropdownMenu.CheckboxItem
            className="flex items-center gap-2 px-3 py-2 text-sm rounded hover:bg-slate-700 cursor-pointer outline-none"
            checked={showContactWires}
            onCheckedChange={setShowContactWires}
          >
            <CheckIndicator checked={showContactWires} />
            Contact Wires
          </DropdownMenu.CheckboxItem>

          <DropdownMenu.Separator className="h-px bg-slate-700 my-1" />

          <DropdownMenu.CheckboxItem
            className="flex items-center gap-2 px-3 py-2 text-sm rounded hover:bg-slate-700 cursor-pointer outline-none"
            checked={showLabels}
            onCheckedChange={setShowLabels}
          >
            <CheckIndicator checked={showLabels} />
            Labels
          </DropdownMenu.CheckboxItem>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

function SettingsDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { lodEnabled, setLodEnabled, renderQuality, setRenderQuality } =
    useVisualizationStore();
  const [language, setLanguageState] = useState(getStoredLanguage() ?? 'en');
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [apiStatus, setApiStatus] = useState<'unknown' | 'ok' | 'missing'>('unknown');
  const [apiError, setApiError] = useState<string | null>(null);

  const apiKeyPresent = useApiKeyPresent();
  const setApiKeyMutation = useSetApiKey();
  const clearApiKeyMutation = useClearApiKey();
  const verifyApiKeyMutation = useVerifyApiKey();

  const handleVerify = async () => {
    setApiError(null);
    setApiStatus('unknown');
    try {
      const ok = await verifyApiKeyMutation.mutateAsync();
      setApiStatus(ok ? 'ok' : 'missing');
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Ověření selhalo');
      setApiStatus('missing');
    }
  };

  const handleReplace = async () => {
    if (!apiKeyInput.trim()) return;
    setApiError(null);
    try {
      await setApiKeyMutation.mutateAsync(apiKeyInput.trim());
      setApiKeyInput('');
      await apiKeyPresent.refetch();
      await handleVerify();
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Uložení selhalo');
    }
  };

  const handleClear = async () => {
    setApiError(null);
    try {
      await clearApiKeyMutation.mutateAsync();
      await apiKeyPresent.refetch();
      setApiStatus('missing');
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Smazání selhalo');
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/50" />
        <Dialog.Content className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-slate-800 rounded-lg p-6 w-full max-w-md shadow-xl border border-slate-700">
          <Dialog.Title className="text-lg font-semibold mb-4">Settings</Dialog.Title>

          <div className="space-y-4">
            {/* LOD Setting */}
            <div className="flex items-center justify-between">
              <label className="text-sm">Level of Detail (LOD)</label>
              <button
                onClick={() => setLodEnabled(!lodEnabled)}
                className={`w-10 h-6 rounded-full transition-colors ${
                  lodEnabled ? 'bg-indigo-500' : 'bg-slate-600'
                }`}
              >
                <div
                  className={`w-4 h-4 rounded-full bg-white transition-transform ${
                    lodEnabled ? 'translate-x-5' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {/* Render Quality */}
            <div>
              <label className="text-sm block mb-2">Render Quality</label>
              <select
                value={renderQuality}
                onChange={(e) => setRenderQuality(e.target.value as any)}
                className="w-full bg-slate-700 rounded px-3 py-2 text-sm"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="auto">Auto</option>
              </select>
            </div>

            {/* Language */}
            <div>
              <label className="text-sm block mb-2">Language</label>
              <select
                value={language}
                onChange={(e) => {
                  const next = e.target.value;
                  setLanguageState(next);
                  setLanguage(next);
                }}
                className="w-full bg-slate-700 rounded px-3 py-2 text-sm"
              >
                {availableLanguages.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
            </div>

            {/* API Key */}
            <div className="pt-2 border-t border-slate-700">
              <div className="flex items-center justify-between mb-2">
                <label className="text-sm">API Key</label>
                <span
                  className={`text-xs px-2 py-0.5 rounded ${
                    apiKeyPresent.data
                      ? 'bg-green-900/30 text-green-300 border border-green-900/50'
                      : 'bg-slate-700 text-slate-300 border border-slate-600'
                  }`}
                >
                  {apiKeyPresent.data ? 'Connected' : 'Not connected'}
                </span>
              </div>

              <input
                type="password"
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
                placeholder="••••••••••"
                className="w-full bg-slate-700 rounded px-3 py-2 text-sm border border-slate-600 focus:border-indigo-500 focus:outline-none"
              />

              {apiError && (
                <div className="text-xs text-red-400 mt-2">{apiError}</div>
              )}

              <div className="mt-3 flex items-center gap-2">
                <button
                  onClick={handleVerify}
                  className="px-3 py-1.5 text-sm bg-slate-700 hover:bg-slate-600 rounded transition-colors"
                >
                  Verify
                </button>
                <button
                  onClick={handleReplace}
                  disabled={!apiKeyInput.trim()}
                  className="px-3 py-1.5 text-sm bg-indigo-500 hover:bg-indigo-600 disabled:opacity-50 disabled:cursor-not-allowed rounded transition-colors"
                >
                  Replace
                </button>
                <button
                  onClick={handleClear}
                  className="px-3 py-1.5 text-sm bg-slate-700 hover:bg-slate-600 rounded transition-colors"
                >
                  Clear
                </button>
              </div>

              {apiStatus === 'ok' && (
                <div className="text-xs text-green-400 mt-2">Connected</div>
              )}
              {apiStatus === 'missing' && (
                <div className="text-xs text-slate-400 mt-2">Not connected</div>
              )}
            </div>
          </div>

          <div className="mt-6 flex justify-end">
            <Dialog.Close asChild>
              <button className="px-4 py-2 bg-indigo-500 hover:bg-indigo-600 rounded text-sm transition-colors">
                Close
              </button>
            </Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function CheckIndicator({ checked }: { checked: boolean }) {
  return (
    <div
      className={`w-4 h-4 rounded border ${
        checked ? 'bg-indigo-500 border-indigo-500' : 'border-slate-500'
      } flex items-center justify-center`}
    >
      {checked && (
        <svg className="w-3 h-3 text-white" viewBox="0 0 12 12">
          <path
            fill="currentColor"
            d="M10.28 2.28L4 8.56 1.72 6.28a1 1 0 0 0-1.44 1.44l3 3a1 1 0 0 0 1.44 0l7-7a1 1 0 0 0-1.44-1.44z"
          />
        </svg>
      )}
    </div>
  );
}

function ChevronDownIcon() {
  return (
    <svg className="w-4 h-4" viewBox="0 0 20 20" fill="currentColor">
      <path
        fillRule="evenodd"
        d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
        clipRule="evenodd"
      />
    </svg>
  );
}

function SettingsIcon() {
  return (
    <svg className="w-5 h-5" viewBox="0 0 20 20" fill="currentColor">
      <path
        fillRule="evenodd"
        d="M11.49 3.17c-.38-1.56-2.6-1.56-2.98 0a1.532 1.532 0 01-2.286.948c-1.372-.836-2.942.734-2.106 2.106.54.886.061 2.042-.947 2.287-1.561.379-1.561 2.6 0 2.978a1.532 1.532 0 01.947 2.287c-.836 1.372.734 2.942 2.106 2.106a1.532 1.532 0 012.287.947c.379 1.561 2.6 1.561 2.978 0a1.533 1.533 0 012.287-.947c1.372.836 2.942-.734 2.106-2.106a1.533 1.533 0 01.947-2.287c1.561-.379 1.561-2.6 0-2.978a1.532 1.532 0 01-.947-2.287c.836-1.372-.734-2.942-2.106-2.106a1.532 1.532 0 01-2.287-.947zM10 13a3 3 0 100-6 3 3 0 000 6z"
        clipRule="evenodd"
      />
    </svg>
  );
}
