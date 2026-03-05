'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { VideoEditor, Clip, Caption } from '@/components/editor';
import { projectsApi, clipsApi, captionsApi, jobsApi } from '@/lib/api';
import { useAuthStore } from '@/store/auth';

interface Project {
  id: string;
  title: string;
  sourceUrl: string;
  status: string;
  duration?: number;
  proxyUrl?: string;
  clips: any[];
  captions: any[];
}

export default function ProjectEditorPage() {
  const params = useParams();
  const router = useRouter();
  const { isAuthenticated, accessToken } = useAuthStore();
  const projectId = params.id as string;

  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [isAutoClipping, setIsAutoClipping] = useState(false);
  const [autoClipJobId, setAutoClipJobId] = useState<string | null>(null);

  // Wait for zustand hydration
  useEffect(() => {
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    
    if (!isAuthenticated && !accessToken) {
      router.push('/login');
      return;
    }

    const fetchProject = async () => {
      try {
        const response = await projectsApi.get(projectId);
        setProject(response.data);
      } catch (err: any) {
        setError(err.message || 'Failed to load project');
      } finally {
        setLoading(false);
      }
    };

    fetchProject();
  }, [projectId, isAuthenticated, accessToken, hydrated, router]);

  const handleAutoClip = async () => {
    setIsAutoClipping(true);
    try {
      const response = await projectsApi.autoClip(projectId, { maxClips: 10, minScore: 40 });
      setAutoClipJobId(response.data.jobId);
      // Poll for job status
      pollJobStatus(response.data.jobId);
    } catch (err: any) {
      console.error('Auto-clip failed:', err);
      alert('Failed to start auto-clip');
      setIsAutoClipping(false);
    }
  };

  const pollJobStatus = async (jobId: string) => {
    const checkJob = async () => {
      try {
        const response = await jobsApi.get(jobId);
        const job = response.data;
        
        if (job.status === 'completed') {
          // Refresh project to get new clips
          const projectResponse = await projectsApi.get(projectId);
          setProject(projectResponse.data);
          setIsAutoClipping(false);
          setAutoClipJobId(null);
          alert(`AI generated ${job.output_data?.clipsGenerated || 0} clips!`);
        } else if (job.status === 'failed') {
          setIsAutoClipping(false);
          setAutoClipJobId(null);
          alert('Auto-clip failed: ' + (job.error_message || 'Unknown error'));
        } else {
          // Still processing, check again in 2 seconds
          setTimeout(checkJob, 2000);
        }
      } catch (err) {
        console.error('Failed to poll job status:', err);
        setIsAutoClipping(false);
      }
    };
    checkJob();
  };

  const handleSave = async (clips: Clip[], captions: Caption[]) => {
    try {
      // Save clips
      for (const clip of clips) {
        if (clip.id.startsWith('clip-')) {
          // New clip - create it
          await clipsApi.create(projectId, {
            start_time: clip.startTime,
            end_time: clip.endTime,
            title: clip.label,
          });
        } else {
          // Existing clip - update it
          await clipsApi.update(clip.id, {
            start_time: clip.startTime,
            end_time: clip.endTime,
            title: clip.label,
          });
        }
      }

      // Captions would be updated per clip - skipping for now

      // Refresh project data
      const response = await projectsApi.get(projectId);
      setProject(response.data);
    } catch (err) {
      console.error('Save failed:', err);
      alert('Failed to save changes');
    }
  };

  if (!hydrated || loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-gray-900">
        <div className="flex flex-col items-center gap-4">
          <svg className="w-10 h-10 text-purple-500 animate-spin" fill="none" viewBox="0 0 24 24">
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            />
          </svg>
          <p className="text-gray-400">Loading project...</p>
        </div>
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="h-screen flex items-center justify-center bg-gray-900">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-white mb-2">Error</h1>
          <p className="text-gray-400 mb-4">{error || 'Project not found'}</p>
          <button
            onClick={() => router.push('/dashboard')}
            className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  // Check if project is still processing
  if (project.status === 'downloading' || project.status === 'processing') {
    return (
      <div className="h-screen flex items-center justify-center bg-gray-900">
        <div className="text-center max-w-md">
          <svg className="w-16 h-16 mx-auto text-purple-500 animate-pulse mb-4" fill="none" viewBox="0 0 24 24">
            <path
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="1.5"
              d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"
            />
          </svg>
          <h1 className="text-2xl font-bold text-white mb-2">Processing Video</h1>
          <p className="text-gray-400 mb-4">
            Your video is being processed. This may take a few minutes depending on the length.
          </p>
          <div className="w-full bg-gray-700 rounded-full h-2 mb-4">
            <div className="bg-purple-600 h-2 rounded-full animate-pulse w-1/2" />
          </div>
          <p className="text-sm text-gray-500">Status: {project.status}</p>
        </div>
      </div>
    );
  }

  // Transform clips and captions for the editor
  const initialClips: Clip[] = project.clips.map((clip: any) => ({
    id: clip.id,
    startTime: clip.startTime,
    endTime: clip.endTime,
    label: clip.label,
  }));

  const initialCaptions: Caption[] = project.captions?.map((cap: any) => ({
    id: cap.id,
    text: cap.text,
    startTime: cap.startTime,
    endTime: cap.endTime,
    words: cap.words,
  })) || [];

  // Use proxy URL or source URL
  const videoUrl = project.proxyUrl || project.sourceUrl;

  return (
    <div className="h-screen flex flex-col">
      {/* Header */}
      <header className="flex items-center justify-between px-4 py-2 bg-gray-900 border-b border-gray-800">
        <div className="flex items-center gap-4">
          <button
            onClick={() => router.push('/dashboard')}
            className="p-2 text-gray-400 hover:text-white"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <h1 className="text-white font-medium">{project.title}</h1>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleAutoClip}
            disabled={isAutoClipping}
            className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg font-medium transition-all"
          >
            {isAutoClipping ? (
              <>
                <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                AI Analyzing...
              </>
            ) : (
              <>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
                Auto-Clip with AI
              </>
            )}
          </button>
          <span className="text-xs text-gray-400">
            {project.clips?.length || 0} clips
          </span>
        </div>
      </header>

      {/* Editor */}
      <div className="flex-1 overflow-hidden">
        <VideoEditor
          projectId={projectId}
          videoUrl={videoUrl}
          initialClips={initialClips}
          initialCaptions={initialCaptions}
          duration={project.duration || 0}
          onSave={handleSave}
        />
      </div>
    </div>
  );
}
