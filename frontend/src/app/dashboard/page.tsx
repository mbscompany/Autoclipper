'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  Plus,
  Upload,
  Link as LinkIcon,
  Scissors,
  FolderOpen,
  Clock,
  Settings,
  LogOut,
  Loader2,
  MoreVertical,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { projectsApi, usageApi } from '@/lib/api';
import { useAuthStore } from '@/store/auth';
import { formatTimeAgo, formatDuration } from '@/lib/utils';

export default function DashboardPage() {
  const router = useRouter();
  const { user, logout } = useAuthStore();
  const [showNewProjectModal, setShowNewProjectModal] = useState(false);

  // Redirect if not logged in
  useEffect(() => {
    if (!user) {
      router.push('/login');
    }
  }, [user, router]);

  const { data: projectsData, isLoading: projectsLoading } = useQuery({
    queryKey: ['projects'],
    queryFn: () => projectsApi.list({ limit: 20 }),
    enabled: !!user,
  });

  const { data: usageData } = useQuery({
    queryKey: ['usage'],
    queryFn: () => usageApi.get(),
    enabled: !!user,
  });

  const projects = projectsData?.data?.projects || [];
  const usage = usageData?.data;

  const handleLogout = () => {
    logout();
    router.push('/');
    toast.success('Logged out successfully');
  };

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary-600" />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-gray-50 dark:bg-gray-950">
      {/* Sidebar */}
      <aside className="fixed left-0 top-0 h-screen w-64 border-r bg-white dark:bg-gray-900">
        <div className="flex h-16 items-center gap-2 border-b px-6">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-600">
            <Scissors className="h-5 w-5 text-white" />
          </div>
          <span className="text-lg font-bold">AutoClip</span>
        </div>

        <nav className="p-4">
          <button
            onClick={() => setShowNewProjectModal(true)}
            className="btn-primary mb-4 w-full justify-center gap-2"
          >
            <Plus className="h-4 w-4" />
            New Project
          </button>

          <ul className="space-y-1">
            <li>
              <Link
                href="/dashboard"
                className="flex items-center gap-3 rounded-lg bg-gray-100 px-3 py-2 text-sm font-medium dark:bg-gray-800"
              >
                <FolderOpen className="h-4 w-4" />
                Projects
              </Link>
            </li>
            <li>
              <Link
                href="/dashboard/exports"
                className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-gray-600 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-800"
              >
                <Clock className="h-4 w-4" />
                Export History
              </Link>
            </li>
            <li>
              <Link
                href="/dashboard/settings"
                className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-gray-600 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-800"
              >
                <Settings className="h-4 w-4" />
                Settings
              </Link>
            </li>
          </ul>
        </nav>

        {/* Usage Stats */}
        {usage && (
          <div className="absolute bottom-20 left-0 w-full px-4">
            <div className="rounded-lg border bg-gray-50 p-4 dark:bg-gray-800">
              <div className="mb-2 flex items-center justify-between text-sm">
                <span className="text-gray-600 dark:text-gray-400">Daily Exports</span>
                <span className="font-medium">
                  {usage.exports_today}/{usage.exports_limit}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
                <div
                  className="h-full bg-primary-600 transition-all"
                  style={{
                    width: `${Math.min((usage.exports_today / usage.exports_limit) * 100, 100)}%`,
                  }}
                />
              </div>
              {user.tier === 'free' && (
                <Link
                  href="/pricing"
                  className="mt-3 block text-center text-xs font-medium text-primary-600 hover:text-primary-700"
                >
                  Upgrade for unlimited exports
                </Link>
              )}
            </div>
          </div>
        )}

        {/* User */}
        <div className="absolute bottom-0 left-0 w-full border-t p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-100 text-sm font-medium text-primary-600">
                {user.display_name?.[0] || user.email[0].toUpperCase()}
              </div>
              <div>
                <p className="text-sm font-medium">{user.display_name || 'User'}</p>
                <p className="text-xs text-gray-500 capitalize">{user.tier}</p>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-gray-800"
              title="Logout"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="ml-64 flex-1 p-8">
        <div className="mb-8">
          <h1 className="text-2xl font-bold">Projects</h1>
          <p className="text-gray-600 dark:text-gray-400">
            Create and manage your video clips
          </p>
        </div>

        {projectsLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-primary-600" />
          </div>
        ) : projects.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed bg-white py-20 dark:bg-gray-900">
            <FolderOpen className="mb-4 h-12 w-12 text-gray-400" />
            <h2 className="mb-2 text-lg font-medium">No projects yet</h2>
            <p className="mb-6 text-gray-500">Create your first project to get started</p>
            <button
              onClick={() => setShowNewProjectModal(true)}
              className="btn-primary gap-2"
            >
              <Plus className="h-4 w-4" />
              New Project
            </button>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {projects.map((project: any) => (
              <ProjectCard key={project.id} project={project} />
            ))}
          </div>
        )}
      </main>

      {/* New Project Modal */}
      {showNewProjectModal && (
        <NewProjectModal onClose={() => setShowNewProjectModal(false)} />
      )}
    </div>
  );
}

function ProjectCard({ project }: { project: any }) {
  const router = useRouter();

  const statusColors: Record<string, string> = {
    pending: 'bg-yellow-100 text-yellow-700',
    downloading: 'bg-blue-100 text-blue-700',
    processing: 'bg-blue-100 text-blue-700',
    ready: 'bg-green-100 text-green-700',
    error: 'bg-red-100 text-red-700',
  };

  return (
    <div
      className="group cursor-pointer overflow-hidden rounded-xl border bg-white shadow-sm transition-shadow hover:shadow-md dark:bg-gray-900"
      onClick={() => router.push(`/project/${project.id}`)}
    >
      <div className="aspect-video bg-gray-100 dark:bg-gray-800">
        {project.thumbnail_url ? (
          <img
            src={project.thumbnail_url}
            alt={project.title}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full items-center justify-center">
            <Scissors className="h-8 w-8 text-gray-400" />
          </div>
        )}
      </div>
      <div className="p-4">
        <div className="mb-2 flex items-start justify-between">
          <h3 className="font-medium line-clamp-1">{project.title}</h3>
          <button
            onClick={(e) => e.stopPropagation()}
            className="rounded p-1 text-gray-400 opacity-0 hover:bg-gray-100 group-hover:opacity-100 dark:hover:bg-gray-800"
          >
            <MoreVertical className="h-4 w-4" />
          </button>
        </div>
        <div className="flex items-center justify-between text-sm text-gray-500">
          <span className={`rounded-full px-2 py-0.5 text-xs capitalize ${statusColors[project.status] || ''}`}>
            {project.status}
          </span>
          <span>{formatTimeAgo(project.created_at)}</span>
        </div>
        {project.duration_seconds && (
          <p className="mt-2 text-xs text-gray-400">
            {formatDuration(project.duration_seconds)}
          </p>
        )}
      </div>
    </div>
  );
}

function NewProjectModal({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [mode, setMode] = useState<'upload' | 'url'>('url');
  const [url, setUrl] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleUrlSubmit = async () => {
    if (!url.trim()) {
      toast.error('Please enter a URL');
      return;
    }

    setIsLoading(true);
    try {
      const response = await projectsApi.create({
        source_type: 'url',
        source_url: url,
      });
      toast.success('Project created! Downloading video...');
      router.push(`/project/${response.data.project.id}`);
    } catch (error: any) {
      toast.error(error.response?.data?.error?.message || 'Failed to create project');
    } finally {
      setIsLoading(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsLoading(true);
    try {
      // Get presigned URL
      const uploadResponse = await projectsApi.getUploadUrl({
        filename: file.name,
        content_type: file.type,
        file_size: file.size,
      });

      const { project_id, upload_url } = uploadResponse.data;

      // Upload file directly to OCI
      await fetch(upload_url, {
        method: 'PUT',
        body: file,
        headers: {
          'Content-Type': file.type,
        },
      });

      // Notify backend
      await projectsApi.uploadComplete(project_id);

      toast.success('Video uploaded! Processing...');
      router.push(`/project/${project_id}`);
    } catch (error: any) {
      toast.error(error.response?.data?.error?.message || 'Upload failed');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-lg rounded-xl bg-white shadow-xl dark:bg-gray-900">
        <div className="border-b p-6">
          <h2 className="text-xl font-bold">New Project</h2>
          <p className="text-sm text-gray-500">Import a video to start editing</p>
        </div>

        <div className="p-6">
          {/* Mode Tabs */}
          <div className="mb-6 flex gap-2">
            <button
              onClick={() => setMode('url')}
              className={`flex-1 rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
                mode === 'url'
                  ? 'bg-primary-100 text-primary-700 dark:bg-primary-900/30'
                  : 'text-gray-600 hover:bg-gray-100 dark:hover:bg-gray-800'
              }`}
            >
              <LinkIcon className="mr-2 inline-block h-4 w-4" />
              Paste URL
            </button>
            <button
              onClick={() => setMode('upload')}
              className={`flex-1 rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
                mode === 'upload'
                  ? 'bg-primary-100 text-primary-700 dark:bg-primary-900/30'
                  : 'text-gray-600 hover:bg-gray-100 dark:hover:bg-gray-800'
              }`}
            >
              <Upload className="mr-2 inline-block h-4 w-4" />
              Upload File
            </button>
          </div>

          {mode === 'url' ? (
            <div>
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://youtube.com/watch?v=..."
                className="input mb-3"
                disabled={isLoading}
              />
              <p className="text-xs text-gray-500">
                Supports YouTube, TikTok, Instagram, Twitter, and 1000+ sites
              </p>
            </div>
          ) : (
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed p-8 transition-colors hover:border-primary-500 hover:bg-primary-50 dark:hover:bg-primary-900/10">
              <Upload className="mb-3 h-8 w-8 text-gray-400" />
              <p className="mb-1 font-medium">Click to upload</p>
              <p className="text-sm text-gray-500">MP4, MOV, WEBM up to 2GB</p>
              <input
                type="file"
                accept="video/*"
                className="hidden"
                onChange={handleFileUpload}
                disabled={isLoading}
              />
            </label>
          )}
        </div>

        <div className="flex justify-end gap-3 border-t p-6">
          <button onClick={onClose} className="btn-secondary" disabled={isLoading}>
            Cancel
          </button>
          {mode === 'url' && (
            <button
              onClick={handleUrlSubmit}
              className="btn-primary gap-2"
              disabled={isLoading || !url.trim()}
            >
              {isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  Import Video
                  <LinkIcon className="h-4 w-4" />
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
