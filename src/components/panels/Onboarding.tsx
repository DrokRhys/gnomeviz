import { useMemo, useState } from 'react';
import { useSetApiKey, useVerifyApiKey } from '../../hooks/useTauriApi';

type VerifyState = 'idle' | 'saving' | 'verifying' | 'success' | 'error';

interface OnboardingProps {
  onComplete: () => void;
  onEnableDemo: () => void;
}

export function Onboarding({ onComplete, onEnableDemo }: OnboardingProps) {
  const [apiKey, setApiKey] = useState('');
  const [step, setStep] = useState<1 | 2>(1);
  const [status, setStatus] = useState<VerifyState>('idle');
  const [error, setError] = useState<string | null>(null);

  const setApiKeyMutation = useSetApiKey();
  const verifyApiKeyMutation = useVerifyApiKey();

  const canSubmit = useMemo(() => apiKey.trim().length > 0, [apiKey]);

  const handleVerify = async () => {
    if (!canSubmit || status === 'saving' || status === 'verifying') return;
    setError(null);
    setStatus('saving');

    try {
      await setApiKeyMutation.mutateAsync(apiKey.trim());
      setStatus('verifying');
      await verifyApiKeyMutation.mutateAsync();
      setStatus('success');
      setStep(2);
    } catch (err) {
      setStatus('error');
      setError(err instanceof Error ? err.message : 'Ověření selhalo');
    }
  };

  return (
    <div className="h-full w-full flex items-center justify-center bg-slate-900">
      <div className="max-w-xl w-full px-8 py-10 bg-slate-800 rounded-2xl border border-slate-700 shadow-xl">
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">Vítejte v GnomeViz</h1>
          <p className="text-slate-400">
            Než začnete, potřebujeme ověřit váš API klíč pro AlphaGenome.
          </p>
        </div>

        {step === 1 && (
          <div className="space-y-4">
            <div>
              <label className="block text-sm text-slate-400 mb-1">
                API klíč
              </label>
              <input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="Vložte svůj API klíč"
                className="w-full px-4 py-2 bg-slate-700 rounded-lg border border-slate-600 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            {status === 'error' && error && (
              <div className="text-sm text-red-400 bg-red-900/20 border border-red-900/40 rounded-lg px-3 py-2">
                {error}
              </div>
            )}

            <div className="flex items-center gap-3">
              <button
                onClick={handleVerify}
                disabled={!canSubmit || status === 'saving' || status === 'verifying'}
                className="px-4 py-2 bg-indigo-500 hover:bg-indigo-600 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors"
              >
                {status === 'saving' && 'Ukládám...'}
                {status === 'verifying' && 'Ověřuji...'}
                {status === 'idle' && 'Ověřit klíč'}
                {status === 'success' && 'Ověřeno'}
                {status === 'error' && 'Zkusit znovu'}
              </button>

              <button
                onClick={onEnableDemo}
                className="px-4 py-2 text-slate-300 hover:text-white transition-colors"
              >
                Pokračovat v demo režimu
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div className="text-green-400 text-sm bg-green-900/20 border border-green-900/40 rounded-lg px-3 py-2">
              API klíč ověřen. Můžete pokračovat.
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={onComplete}
                className="px-4 py-2 bg-indigo-500 hover:bg-indigo-600 rounded-lg transition-colors"
              >
                Importovat data
              </button>
              <button
                onClick={onComplete}
                className="px-4 py-2 text-slate-300 hover:text-white transition-colors"
              >
                Přeskočit zatím
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
