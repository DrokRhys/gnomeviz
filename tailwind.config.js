/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        // Health score colors
        'health-low': '#22c55e',      // Green - Low risk (0-30)
        'health-moderate': '#eab308', // Yellow - Moderate risk (31-60)
        'health-high': '#ef4444',     // Red - High risk (61-100)
        // Genomic element colors
        'chromosome': '#6366f1',      // Indigo
        'gene-exon': '#3b82f6',       // Blue
        'gene-intron': '#94a3b8',     // Slate
        'enhancer': '#f59e0b',        // Amber
        'variant': '#8b5cf6',         // Violet
        'contact-wire': '#06b6d4',    // Cyan
      },
      fontFamily: {
        mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
      },
    },
  },
  plugins: [],
};
