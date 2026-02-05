import { useState } from 'react';
import * as Tabs from '@radix-ui/react-tabs';
import * as Accordion from '@radix-ui/react-accordion';
import * as Slider from '@radix-ui/react-slider';
import { useVariantStore } from '../../stores/variantStore';
import type { HealthCategory } from '../../types';
import { HelpTip } from '../ui/HelpTip';

export function Sidebar() {
  return (
    <aside className="w-72 bg-slate-800 border-r border-slate-700 flex flex-col">
      <Tabs.Root defaultValue="filters" className="flex flex-col h-full">
        <Tabs.List className="flex border-b border-slate-700">
          <Tabs.Trigger
            value="filters"
            className="flex-1 px-4 py-3 text-sm text-slate-400 data-[state=active]:text-white data-[state=active]:bg-slate-700/50 transition-colors"
          >
            Filters
          </Tabs.Trigger>
          <Tabs.Trigger
            value="variants"
            className="flex-1 px-4 py-3 text-sm text-slate-400 data-[state=active]:text-white data-[state=active]:bg-slate-700/50 transition-colors"
          >
            Variants
          </Tabs.Trigger>
          <Tabs.Trigger
            value="presets"
            className="flex-1 px-4 py-3 text-sm text-slate-400 data-[state=active]:text-white data-[state=active]:bg-slate-700/50 transition-colors"
          >
            Presets
          </Tabs.Trigger>
        </Tabs.List>

        <div className="flex-1 overflow-y-auto">
          <Tabs.Content value="filters" className="p-4">
            <FiltersPanel />
          </Tabs.Content>

          <Tabs.Content value="variants" className="p-4">
            <VariantsListPanel />
          </Tabs.Content>

          <Tabs.Content value="presets" className="p-4">
            <PresetsPanel />
          </Tabs.Content>
        </div>
      </Tabs.Root>
    </aside>
  );
}

function FiltersPanel() {
  const { filters, setFilters, resetFilters, filteredVariants } = useVariantStore();
  const filteredCount = filteredVariants().length;

  return (
    <div className="space-y-4">
      {/* Results count */}
      <div className="text-sm text-slate-400">
        Showing <span className="text-white font-medium">{filteredCount}</span> variants
      </div>

      <Accordion.Root type="multiple" defaultValue={['health', 'chromosome']} className="space-y-2">
        {/* Health Score Filter */}
        <Accordion.Item value="health" className="bg-slate-700/50 rounded-lg">
          <Accordion.Trigger className="flex items-center justify-between w-full px-4 py-3 text-sm font-medium">
            <span className="flex items-center gap-2">
              Health Score
              <HelpTip textKey="sidebar.filters.healthScore" />
            </span>
            <ChevronIcon />
          </Accordion.Trigger>
          <Accordion.Content className="px-4 pb-4">
            <div className="space-y-3">
              {/* Category checkboxes */}
              <div className="space-y-2">
                {(['Low', 'Moderate', 'High'] as HealthCategory[]).map((category) => (
                  <label key={category} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={filters.healthCategories.includes(category)}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setFilters({
                            healthCategories: [...filters.healthCategories, category],
                          });
                        } else {
                          setFilters({
                            healthCategories: filters.healthCategories.filter(
                              (c) => c !== category
                            ),
                          });
                        }
                      }}
                      className="rounded border-slate-500 bg-slate-600"
                    />
                    <span className={`text-sm ${getCategoryColorClass(category)}`}>
                      {category}
                    </span>
                  </label>
                ))}
              </div>

              {/* Score range slider */}
              <div className="pt-2">
                <label className="text-xs text-slate-400 block mb-2">
                  <span className="inline-flex items-center gap-2">
                    Score Range
                    <HelpTip textKey="sidebar.filters.scoreRange" />
                  </span>
                </label>
                <Slider.Root
                  className="relative flex items-center w-full h-5"
                  defaultValue={[0, 100]}
                  min={0}
                  max={100}
                  step={1}
                  onValueChange={([min, max]) => {
                    setFilters({ minHealthScore: min, maxHealthScore: max });
                  }}
                >
                  <Slider.Track className="bg-slate-600 relative grow h-1 rounded-full">
                    <Slider.Range className="absolute bg-indigo-500 h-full rounded-full" />
                  </Slider.Track>
                  <Slider.Thumb className="block w-4 h-4 bg-white rounded-full shadow-md focus:outline-none" />
                  <Slider.Thumb className="block w-4 h-4 bg-white rounded-full shadow-md focus:outline-none" />
                </Slider.Root>
                <div className="flex justify-between text-xs text-slate-400 mt-1">
                  <span>{filters.minHealthScore ?? 0}</span>
                  <span>{filters.maxHealthScore ?? 100}</span>
                </div>
              </div>
            </div>
          </Accordion.Content>
        </Accordion.Item>

        {/* Chromosome Filter */}
        <Accordion.Item value="chromosome" className="bg-slate-700/50 rounded-lg">
          <Accordion.Trigger className="flex items-center justify-between w-full px-4 py-3 text-sm font-medium">
            <span className="flex items-center gap-2">
              Chromosomes
              <HelpTip textKey="sidebar.filters.chromosomes" />
            </span>
            <ChevronIcon />
          </Accordion.Trigger>
          <Accordion.Content className="px-4 pb-4">
            <div className="grid grid-cols-6 gap-1">
              {Array.from({ length: 22 }, (_, i) => i + 1)
                .concat(['X', 'Y', 'M'] as any)
                .map((chrom) => (
                  <button
                    key={chrom}
                    onClick={() => {
                      const chromStr = String(chrom);
                      if (filters.chromosomes.includes(chromStr)) {
                        setFilters({
                          chromosomes: filters.chromosomes.filter((c) => c !== chromStr),
                        });
                      } else {
                        setFilters({
                          chromosomes: [...filters.chromosomes, chromStr],
                        });
                      }
                    }}
                    className={`px-2 py-1 text-xs rounded ${
                      filters.chromosomes.includes(String(chrom))
                        ? 'bg-indigo-500 text-white'
                        : 'bg-slate-600 text-slate-300 hover:bg-slate-500'
                    }`}
                  >
                    {chrom}
                  </button>
                ))}
            </div>
          </Accordion.Content>
        </Accordion.Item>

        {/* Additional Filters */}
        <Accordion.Item value="other" className="bg-slate-700/50 rounded-lg">
          <Accordion.Trigger className="flex items-center justify-between w-full px-4 py-3 text-sm font-medium">
            <span className="flex items-center gap-2">
              Other Filters
              <HelpTip textKey="sidebar.filters.otherFilters" />
            </span>
            <ChevronIcon />
          </Accordion.Trigger>
          <Accordion.Content className="px-4 pb-4 space-y-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={filters.passingOnly}
                onChange={(e) => setFilters({ passingOnly: e.target.checked })}
                className="rounded border-slate-500 bg-slate-600"
              />
              <span className="text-sm inline-flex items-center gap-2">
                PASS filter only
                <HelpTip textKey="sidebar.filters.passOnly" />
              </span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={filters.hasRsId === true}
                onChange={(e) =>
                  setFilters({ hasRsId: e.target.checked ? true : null })
                }
                className="rounded border-slate-500 bg-slate-600"
              />
              <span className="text-sm inline-flex items-center gap-2">
                Has rsID
                <HelpTip textKey="sidebar.filters.hasRsId" />
              </span>
            </label>
          </Accordion.Content>
        </Accordion.Item>
      </Accordion.Root>

      {/* Reset button */}
      <button
        onClick={resetFilters}
        className="w-full py-2 text-sm text-slate-400 hover:text-white border border-slate-600 hover:border-slate-500 rounded transition-colors"
      >
        Reset Filters
      </button>
    </div>
  );
}

function VariantsListPanel() {
  const { filteredVariants, selectVariant, selectedVariant } = useVariantStore();
  const variants = filteredVariants().slice(0, 100); // Limit for performance

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
        <span className="inline-flex items-center gap-2">
          Variants
          <HelpTip textKey="sidebar.variants.title" />
        </span>
        <span>Showing first 100 of {filteredVariants().length}</span>
      </div>

      {variants.map((variant) => (
        <button
          key={variant.id}
          onClick={() => selectVariant(variant)}
          className={`w-full text-left p-3 rounded-lg transition-colors ${
            selectedVariant?.id === variant.id
              ? 'bg-indigo-500/20 border border-indigo-500'
              : 'bg-slate-700/50 hover:bg-slate-700'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-sm">
              chr{variant.chromosome}:{variant.position}
            </span>
            {variant.healthScore && (
              <span
                className={`text-xs px-2 py-0.5 rounded ${getCategoryBgClass(
                  variant.healthScore.category
                )}`}
              >
                {Math.round(variant.healthScore.score)}
              </span>
            )}
          </div>
          <div className="text-xs text-slate-400 mt-1">
            {variant.reference} → {variant.alternate}
            {variant.rsId && <span className="ml-2">{variant.rsId}</span>}
          </div>
        </button>
      ))}
    </div>
  );
}

function PresetsPanel() {
  const presets = [
    {
      name: 'default',
      label: 'Default',
      description: 'Balanced weights across all modalities',
    },
    {
      name: 'cancer_focus',
      label: 'Cancer Focus',
      description: 'Increased weight on expression changes',
    },
    {
      name: 'rare_disease_splicing',
      label: 'Rare Disease / Splicing',
      description: 'Increased weight on splice site disruption',
    },
    {
      name: 'regulatory_variant',
      label: 'Regulatory Variant',
      description: 'Increased weights on accessibility and TF binding',
    },
    {
      name: 'structural_impact',
      label: 'Structural Impact',
      description: 'Increased weight on contact map changes',
    },
  ];

  const [selectedPreset, setSelectedPreset] = useState('default');

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 text-sm text-slate-300">
        Presets
        <HelpTip textKey="sidebar.presets.title" />
      </div>
      <p className="text-sm text-slate-400 mb-4">
        Select a preset to adjust health score weights for different analysis contexts.
      </p>

      {presets.map((preset) => (
        <button
          key={preset.name}
          onClick={() => setSelectedPreset(preset.name)}
          className={`w-full text-left p-3 rounded-lg transition-colors ${
            selectedPreset === preset.name
              ? 'bg-indigo-500/20 border border-indigo-500'
              : 'bg-slate-700/50 hover:bg-slate-700'
          }`}
        >
          <div className="font-medium text-sm">{preset.label}</div>
          <div className="text-xs text-slate-400 mt-1">{preset.description}</div>
        </button>
      ))}
    </div>
  );
}

function ChevronIcon() {
  return (
    <svg
      className="w-4 h-4 transition-transform [[data-state=open]_&]:rotate-180"
      viewBox="0 0 20 20"
      fill="currentColor"
    >
      <path
        fillRule="evenodd"
        d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
        clipRule="evenodd"
      />
    </svg>
  );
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

function getCategoryBgClass(category: HealthCategory): string {
  switch (category) {
    case 'Low':
      return 'bg-green-500/20 text-green-400';
    case 'Moderate':
      return 'bg-yellow-500/20 text-yellow-400';
    case 'High':
      return 'bg-red-500/20 text-red-400';
  }
}
