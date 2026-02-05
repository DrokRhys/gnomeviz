import * as Tooltip from '@radix-ui/react-tooltip';
import { useTranslation } from 'react-i18next';

export function HelpTip({ textKey }: { textKey: string }) {
  const { t } = useTranslation('help');

  return (
    <Tooltip.Provider delayDuration={200}>
      <Tooltip.Root>
        <Tooltip.Trigger asChild>
          <button
            type="button"
            className="inline-flex items-center justify-center w-4 h-4 rounded-full border border-slate-500 text-[10px] text-slate-400 hover:text-white hover:border-slate-300 transition-colors"
            aria-label={t(textKey)}
          >
            i
          </button>
        </Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Content
            className="max-w-[240px] text-xs bg-slate-900 text-slate-100 border border-slate-700 px-3 py-2 rounded shadow-xl"
            sideOffset={6}
          >
            {t(textKey)}
          </Tooltip.Content>
        </Tooltip.Portal>
      </Tooltip.Root>
    </Tooltip.Provider>
  );
}
