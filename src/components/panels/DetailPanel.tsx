import * as Tabs from '@radix-ui/react-tabs';
import { useVariantStore } from '../../stores/variantStore';
import type { HealthCategory, Variant, HealthScore } from '../../types';
import { HelpTip } from '../ui/HelpTip';

interface DetailPanelProps {
  onClose: () => void;
}

export function DetailPanel({ onClose }: DetailPanelProps) {
  const { selectedVariant } = useVariantStore();

  if (!selectedVariant) {
    return (
      <aside className="w-80 bg-slate-800 border-l border-slate-700 p-4">
        <div className="text-center text-slate-400 mt-8">
          Select a variant to view details
        </div>
      </aside>
    );
  }

  return (
    <aside className="w-80 bg-slate-800 border-l border-slate-700 flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-slate-700">
        <div className="flex items-center gap-2">
          <h2 className="font-semibold">Variant Details</h2>
          <HelpTip textKey="detail.title" />
        </div>
        <button
          onClick={onClose}
          className="p-1 hover:bg-slate-700 rounded transition-colors"
        >
          <CloseIcon />
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        <Tabs.Root defaultValue="info">
          <Tabs.List className="flex border-b border-slate-700">
            <Tabs.Trigger
              value="info"
              className="flex-1 px-4 py-2 text-sm text-slate-400 data-[state=active]:text-white data-[state=active]:border-b-2 data-[state=active]:border-indigo-500"
            >
              Info
            </Tabs.Trigger>
            <Tabs.Trigger
              value="health"
              className="flex-1 px-4 py-2 text-sm text-slate-400 data-[state=active]:text-white data-[state=active]:border-b-2 data-[state=active]:border-indigo-500"
            >
              Health Score
            </Tabs.Trigger>
            <Tabs.Trigger
              value="tracks"
              className="flex-1 px-4 py-2 text-sm text-slate-400 data-[state=active]:text-white data-[state=active]:border-b-2 data-[state=active]:border-indigo-500"
            >
              Tracks
            </Tabs.Trigger>
          </Tabs.List>

          <Tabs.Content value="info" className="p-4">
            <VariantInfoTab variant={selectedVariant} />
          </Tabs.Content>

          <Tabs.Content value="health" className="p-4">
            <HealthScoreTab healthScore={selectedVariant.healthScore} />
          </Tabs.Content>

          <Tabs.Content value="tracks" className="p-4">
            <TracksTab variant={selectedVariant} />
          </Tabs.Content>
        </Tabs.Root>
      </div>

      {/* External links */}
      <div className="p-4 border-t border-slate-700">
        <ExternalLinks variant={selectedVariant} />
      </div>
    </aside>
  );
}

function VariantInfoTab({ variant }: { variant: Variant }) {
  return (
    <div className="space-y-4">
      {/* Position */}
      <div>
        <label className="text-xs text-slate-400 block mb-1">
          <span className="inline-flex items-center gap-2">
            Position
            <HelpTip textKey="detail.position" />
          </span>
        </label>
        <div className="font-mono text-sm">
          chr{variant.chromosome}:{variant.position.toLocaleString()}
        </div>
      </div>

      {/* Alleles */}
      <div>
        <label className="text-xs text-slate-400 block mb-1">
          <span className="inline-flex items-center gap-2">
            Alleles
            <HelpTip textKey="detail.alleles" />
          </span>
        </label>
        <div className="flex items-center gap-2">
          <span className="px-2 py-1 bg-slate-700 rounded font-mono text-sm">
            {variant.reference}
          </span>
          <span className="text-slate-400">→</span>
          <span className="px-2 py-1 bg-indigo-500/20 text-indigo-400 rounded font-mono text-sm">
            {variant.alternate}
          </span>
        </div>
      </div>

      {/* rsID */}
      {variant.rsId && (
        <div>
          <label className="text-xs text-slate-400 block mb-1">
            <span className="inline-flex items-center gap-2">
              rsID
              <HelpTip textKey="detail.rsid" />
            </span>
          </label>
          <div className="text-sm">{variant.rsId}</div>
        </div>
      )}

      {/* Quality */}
      {variant.quality !== undefined && (
        <div>
          <label className="text-xs text-slate-400 block mb-1">
            <span className="inline-flex items-center gap-2">
              Quality
              <HelpTip textKey="detail.quality" />
            </span>
          </label>
          <div className="text-sm">{variant.quality.toFixed(2)}</div>
        </div>
      )}

      {/* Filter */}
      {variant.filter && (
        <div>
          <label className="text-xs text-slate-400 block mb-1">
            <span className="inline-flex items-center gap-2">
              Filter
              <HelpTip textKey="detail.filter" />
            </span>
          </label>
          <span
            className={`px-2 py-0.5 rounded text-xs ${
              variant.filter === 'PASS'
                ? 'bg-green-500/20 text-green-400'
                : 'bg-red-500/20 text-red-400'
            }`}
          >
            {variant.filter}
          </span>
        </div>
      )}

      {/* Variant type */}
      <div>
        <label className="text-xs text-slate-400 block mb-1">
          <span className="inline-flex items-center gap-2">
            Type
            <HelpTip textKey="detail.type" />
          </span>
        </label>
        <span className="text-sm">{getVariantType(variant)}</span>
      </div>
    </div>
  );
}

function HealthScoreTab({ healthScore }: { healthScore?: HealthScore }) {
  if (!healthScore) {
    return (
      <div className="text-center text-slate-400 py-8">
        No health score calculated yet
        <button className="block mx-auto mt-4 px-4 py-2 bg-indigo-500 hover:bg-indigo-600 rounded text-white text-sm transition-colors">
          Calculate Score
        </button>
      </div>
    );
  }

  const deltas = healthScore.deltas;

  return (
    <div className="space-y-4">
      {/* Score display */}
      <div className="text-center py-4">
        <div
          className={`text-5xl font-bold ${getCategoryColorClass(
            healthScore.category
          )}`}
        >
          {Math.round(healthScore.score)}
        </div>
        <div className="flex items-center justify-center gap-2 mt-1">
          <span className={`text-sm ${getCategoryColorClass(healthScore.category)}`}>
            {healthScore.category} Risk
          </span>
          <HelpTip textKey="detail.riskLabel" />
        </div>
      </div>

      {/* Score breakdown */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <h4 className="text-xs text-slate-400 uppercase tracking-wide">
            Modality Deltas
          </h4>
          <HelpTip textKey="detail.modalityDeltas" />
        </div>

        <DeltaBar label="Expression" value={deltas.expression} color="bg-blue-500" />
        <DeltaBar label="Splicing" value={deltas.splicing} color="bg-purple-500" />
        <DeltaBar label="Accessibility" value={deltas.accessibility} color="bg-green-500" />
        <DeltaBar label="TF Binding" value={deltas.tfBinding} color="bg-yellow-500" />
        <DeltaBar label="Contact Map" value={deltas.contactMap} color="bg-cyan-500" />
        <DeltaBar label="Conservation" value={deltas.conservation} color="bg-orange-500" />
      </div>

      {/* Preset used */}
      {healthScore.presetUsed && (
        <div className="text-xs text-slate-400 mt-4">
          <span className="inline-flex items-center gap-2">
            Preset: {healthScore.presetUsed}
            <HelpTip textKey="detail.presetUsed" />
          </span>
        </div>
      )}
    </div>
  );
}

function DeltaBar({
  label,
  value,
  color,
}: {
  label: string;
  value?: number;
  color: string;
}) {
  const normalizedValue = value ? Math.min(Math.abs(value), 2) / 2 : 0;

  return (
    <div>
      <div className="flex justify-between text-xs mb-1">
        <span className="text-slate-400">{label}</span>
        <span className="font-mono">{value?.toFixed(3) ?? '-'}</span>
      </div>
      <div className="h-2 bg-slate-700 rounded-full overflow-hidden">
        <div
          className={`h-full ${color} transition-all duration-300`}
          style={{ width: `${normalizedValue * 100}%` }}
        />
      </div>
    </div>
  );
}

function TracksTab({ variant }: { variant: Variant }) {
  return (
    <div className="space-y-4">
      <div className="text-center text-slate-400 py-8">
        <p>Track visualization coming soon</p>
        <p className="text-xs mt-2 inline-flex items-center gap-2 justify-center">
          View RNA-seq, splicing, accessibility, and other tracks
          <HelpTip textKey="detail.tracks" />
        </p>
      </div>

      {/* Placeholder track preview */}
      <div className="space-y-2">
        {['RNA-seq', 'Splicing', 'Accessibility'].map((track) => (
          <div key={track} className="bg-slate-700/50 rounded p-3">
            <div className="text-xs text-slate-400 mb-2">{track}</div>
            <div className="h-8 bg-slate-600 rounded flex items-end px-1 gap-0.5">
              {Array.from({ length: 20 }).map((_, i) => (
                <div
                  key={i}
                  className="flex-1 bg-indigo-500 rounded-t"
                  style={{ height: `${Math.random() * 100}%` }}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function ExternalLinks({ variant }: { variant: Variant }) {
  const links = [
    {
      name: 'ClinVar',
      url: `https://www.ncbi.nlm.nih.gov/clinvar/?term=${variant.rsId || `${variant.chromosome}:${variant.position}`}`,
    },
    {
      name: 'gnomAD',
      url: `https://gnomad.broadinstitute.org/variant/${variant.chromosome}-${variant.position}-${variant.reference}-${variant.alternate}`,
    },
    {
      name: 'Ensembl',
      url: `https://www.ensembl.org/Homo_sapiens/Location/View?r=${variant.chromosome}:${variant.position - 50}-${variant.position + 50}`,
    },
  ];

  return (
    <div>
      <label className="text-xs text-slate-400 block mb-2">
        <span className="inline-flex items-center gap-2">
          External Links
          <HelpTip textKey="detail.externalLinks" />
        </span>
      </label>
      <div className="flex flex-wrap gap-2">
        {links.map((link) => (
          <a
            key={link.name}
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-1.5 text-xs bg-slate-700 hover:bg-slate-600 rounded transition-colors"
          >
            {link.name} ↗
          </a>
        ))}
      </div>
    </div>
  );
}

function CloseIcon() {
  return (
    <svg className="w-5 h-5" viewBox="0 0 20 20" fill="currentColor">
      <path
        fillRule="evenodd"
        d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
        clipRule="evenodd"
      />
    </svg>
  );
}

function getVariantType(variant: Variant): string {
  const refLen = variant.reference.length;
  const altLen = variant.alternate.length;

  if (refLen === 1 && altLen === 1) return 'SNP';
  if (refLen < altLen) return 'Insertion';
  if (refLen > altLen) return 'Deletion';
  return 'Complex';
}

function getCategoryColorClass(category: HealthCategory): string {
  switch (category) {
    case 'Low':
      return 'text-green-400';
    case 'Moderate':
      return 'text-yellow-400';
    case 'High':
      return 'text-red-400';
  }
}
