import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useProjectStore } from '../../stores/projectStore';
import type { Project } from '../../types';

export function WelcomeScreen() {
  const { projects, setCurrentProject, addProject } = useProjectStore();
  const [showCreateDialog, setShowCreateDialog] = useState(false);

  return (
    <div className="h-full flex items-center justify-center bg-slate-900">
      <div className="max-w-2xl w-full px-8">
        {/* Logo and title */}
        <div className="text-center mb-12">
          <div className="w-20 h-20 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-2xl mx-auto mb-6 flex items-center justify-center">
            <DNAIcon />
          </div>
          <h1 className="text-4xl font-bold mb-2">GnomeViz</h1>
          <p className="text-slate-400">
            Visual Gene Editor - 3D genome visualization with AI-powered health scores
          </p>
        </div>

        {/* Actions */}
        <div className="grid grid-cols-2 gap-4 mb-8">
          <button
            onClick={() => setShowCreateDialog(true)}
            className="p-6 bg-indigo-500 hover:bg-indigo-600 rounded-xl transition-colors text-left"
          >
            <PlusIcon className="w-8 h-8 mb-3" />
            <h3 className="font-semibold text-lg">New Project</h3>
            <p className="text-indigo-200 text-sm mt-1">
              Create a new project and import VCF files
            </p>
          </button>

          <button className="p-6 bg-slate-800 hover:bg-slate-700 rounded-xl transition-colors text-left border border-slate-700">
            <FolderIcon className="w-8 h-8 mb-3" />
            <h3 className="font-semibold text-lg">Open Project</h3>
            <p className="text-slate-400 text-sm mt-1">
              Open an existing project file
            </p>
          </button>
        </div>

        {/* Recent projects */}
        {projects.length > 0 && (
          <div>
            <h2 className="text-sm font-medium text-slate-400 uppercase tracking-wide mb-4">
              Recent Projects
            </h2>
            <div className="space-y-2">
              {projects.slice(0, 5).map((project) => (
                <button
                  key={project.id}
                  onClick={() => setCurrentProject(project)}
                  className="w-full p-4 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors text-left flex items-center gap-4"
                >
                  <div className="w-10 h-10 bg-slate-700 rounded-lg flex items-center justify-center">
                    <ProjectIcon />
                  </div>
                  <div className="flex-1">
                    <div className="font-medium">{project.name}</div>
                    <div className="text-xs text-slate-400">
                      {project.referenceGenome} · Last opened{' '}
                      {formatDate(project.updatedAt)}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Version info */}
        <div className="text-center mt-12 text-slate-500 text-sm">
          <p>Version 0.1.0 · Powered by AlphaGenome</p>
          <p className="text-xs mt-1">
            For research use only. Not for clinical diagnosis.
          </p>
        </div>
      </div>

      {/* Create Project Dialog */}
      <CreateProjectDialog
        open={showCreateDialog}
        onOpenChange={setShowCreateDialog}
        onCreateProject={(project) => {
          addProject(project);
          setCurrentProject(project);
          setShowCreateDialog(false);
        }}
      />
    </div>
  );
}

interface CreateProjectDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreateProject: (project: Project) => void;
}

function CreateProjectDialog({
  open,
  onOpenChange,
  onCreateProject,
}: CreateProjectDialogProps) {
  const [name, setName] = useState('');
  const [referenceGenome, setReferenceGenome] = useState('GRCh38');

  const handleCreate = () => {
    if (!name.trim()) return;

    const project: Project = {
      id: Date.now(),
      name: name.trim(),
      referenceGenome,
      settings: {
        visualizationSettings: {
          lodEnabled: true,
          instancingEnabled: true,
          maxVisibleVariants: 10000,
          contactWireOpacity: 0.5,
        },
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    onCreateProject(project);
    setName('');
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/50" />
        <Dialog.Content className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-slate-800 rounded-xl p-6 w-full max-w-md shadow-xl border border-slate-700">
          <Dialog.Title className="text-xl font-semibold mb-4">
            Create New Project
          </Dialog.Title>

          <div className="space-y-4">
            {/* Project name */}
            <div>
              <label className="block text-sm text-slate-400 mb-1">
                Project Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="My Genome Project"
                className="w-full px-4 py-2 bg-slate-700 rounded-lg border border-slate-600 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            {/* Reference genome */}
            <div>
              <label className="block text-sm text-slate-400 mb-1">
                Reference Genome
              </label>
              <select
                value={referenceGenome}
                onChange={(e) => setReferenceGenome(e.target.value)}
                className="w-full px-4 py-2 bg-slate-700 rounded-lg border border-slate-600 focus:border-indigo-500 focus:outline-none"
              >
                <option value="GRCh38">GRCh38 / hg38</option>
                <option value="GRCh37">GRCh37 / hg19</option>
                <option value="T2T-CHM13">T2T-CHM13 v2.0</option>
              </select>
            </div>
          </div>

          <div className="mt-6 flex gap-3 justify-end">
            <Dialog.Close asChild>
              <button className="px-4 py-2 text-slate-400 hover:text-white transition-colors">
                Cancel
              </button>
            </Dialog.Close>
            <button
              onClick={handleCreate}
              disabled={!name.trim()}
              className="px-4 py-2 bg-indigo-500 hover:bg-indigo-600 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors"
            >
              Create Project
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function DNAIcon() {
  return (
    <svg className="w-10 h-10 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M8 3v1m8-1v1M8 20v1m8-1v1M4 7h16M4 17h16M7 11h10M7 13h10" />
    </svg>
  );
}

function PlusIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M12 5v14m-7-7h14" />
    </svg>
  );
}

function FolderIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
    </svg>
  );
}

function ProjectIcon() {
  return (
    <svg className="w-5 h-5 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7m0 10a2 2 0 002 2h2a2 2 0 002-2V7a2 2 0 00-2-2h-2a2 2 0 00-2 2" />
    </svg>
  );
}

function formatDate(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return 'today';
  if (diffDays === 1) return 'yesterday';
  if (diffDays < 7) return `${diffDays} days ago`;
  if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
  return date.toLocaleDateString();
}
