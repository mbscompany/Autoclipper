'use client';

import { useState } from 'react';
import type { Clip } from './VideoEditor';

interface ExportPanelProps {
  projectId: string;
  clips: Clip[];
  selectedClipId: string | null;
}

const ASPECT_RATIOS = [
  { id: '9:16', label: '9:16', description: 'TikTok, Reels, Shorts' },
  { id: '1:1', label: '1:1', description: 'Instagram Square' },
  { id: '16:9', label: '16:9', description: 'YouTube, Twitter' },
  { id: '4:5', label: '4:5', description: 'Instagram Feed' },
];

const QUALITY_OPTIONS = [
  { id: '1080p', label: '1080p', description: 'Full HD (recommended)' },
  { id: '720p', label: '720p', description: 'HD' },
  { id: '480p', label: '480p', description: 'SD (smaller file)' },
];

export function ExportPanel({ projectId, clips, selectedClipId }: ExportPanelProps) {
  const [aspectRatio, setAspectRatio] = useState('9:16');
  const [quality, setQuality] = useState('1080p');
  const [includeCaptions, setIncludeCaptions] = useState(true);
  const [exportAll, setExportAll] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const selectedClip = clips.find((c) => c.id === selectedClipId);
  const clipsToExport = exportAll ? clips : selectedClip ? [selectedClip] : [];

  const handleExport = async () => {
    if (clipsToExport.length === 0) return;

    setIsExporting(true);
    try {
      // TODO: Call API to create export jobs
      console.log('Exporting clips:', {
        projectId,
        clips: clipsToExport,
        aspectRatio,
        quality,
        includeCaptions,
      });
      
      // Simulate export
      await new Promise((resolve) => setTimeout(resolve, 2000));
      alert('Export started! You will be notified when ready.');
    } catch (error) {
      console.error('Export failed:', error);
      alert('Export failed. Please try again.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="p-4">
      <h3 className="text-white font-medium mb-4">Export Settings</h3>

      {/* Clip Selection */}
      <div className="mb-4">
        <label className="text-gray-400 text-xs block mb-2">Clips to Export</label>
        <div className="space-y-2">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="radio"
              checked={!exportAll}
              onChange={() => setExportAll(false)}
              className="text-purple-600"
            />
            <span className="text-white text-sm">
              Selected clip {selectedClip ? `(${selectedClip.label || 'Clip'})` : '(none)'}
            </span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="radio"
              checked={exportAll}
              onChange={() => setExportAll(true)}
              className="text-purple-600"
            />
            <span className="text-white text-sm">All clips ({clips.length})</span>
          </label>
        </div>
      </div>

      {/* Aspect Ratio */}
      <div className="mb-4">
        <label className="text-gray-400 text-xs block mb-2">Aspect Ratio</label>
        <div className="grid grid-cols-2 gap-2">
          {ASPECT_RATIOS.map((ratio) => (
            <button
              key={ratio.id}
              onClick={() => setAspectRatio(ratio.id)}
              className={`p-2 rounded border text-left ${
                aspectRatio === ratio.id
                  ? 'border-purple-500 bg-purple-600/20'
                  : 'border-gray-600 hover:border-gray-500'
              }`}
            >
              <span className="text-white text-sm font-medium block">{ratio.label}</span>
              <span className="text-gray-400 text-xs">{ratio.description}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Quality */}
      <div className="mb-4">
        <label className="text-gray-400 text-xs block mb-2">Quality</label>
        <select
          value={quality}
          onChange={(e) => setQuality(e.target.value)}
          className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded text-white text-sm"
        >
          {QUALITY_OPTIONS.map((opt) => (
            <option key={opt.id} value={opt.id}>
              {opt.label} - {opt.description}
            </option>
          ))}
        </select>
      </div>

      {/* Captions Toggle */}
      <div className="mb-4">
        <label className="flex items-center gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={includeCaptions}
            onChange={(e) => setIncludeCaptions(e.target.checked)}
            className="w-4 h-4 text-purple-600 rounded"
          />
          <div>
            <span className="text-white text-sm block">Burn in captions</span>
            <span className="text-gray-400 text-xs">Embed captions directly in video</span>
          </div>
        </label>
      </div>

      {/* Export Preview */}
      <div className="mb-4 p-3 bg-gray-700/50 rounded">
        <h4 className="text-gray-400 text-xs mb-2">Export Summary</h4>
        <ul className="text-sm text-white space-y-1">
          <li>• {clipsToExport.length} clip(s)</li>
          <li>• {aspectRatio} aspect ratio</li>
          <li>• {quality} quality</li>
          <li>• {includeCaptions ? 'With' : 'Without'} captions</li>
        </ul>
      </div>

      {/* Export Button */}
      <button
        onClick={handleExport}
        disabled={clipsToExport.length === 0 || isExporting}
        className={`w-full py-3 rounded font-medium flex items-center justify-center gap-2 ${
          clipsToExport.length === 0 || isExporting
            ? 'bg-gray-600 text-gray-400 cursor-not-allowed'
            : 'bg-purple-600 hover:bg-purple-700 text-white'
        }`}
      >
        {isExporting ? (
          <>
            <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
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
            Exporting...
          </>
        ) : (
          <>
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
              />
            </svg>
            Export {clipsToExport.length > 1 ? `${clipsToExport.length} Clips` : 'Clip'}
          </>
        )}
      </button>

      {/* Pro Features Notice */}
      <div className="mt-4 p-3 bg-gradient-to-r from-purple-900/30 to-pink-900/30 rounded border border-purple-500/30">
        <div className="flex items-center gap-2 mb-1">
          <svg className="w-4 h-4 text-purple-400" fill="currentColor" viewBox="0 0 20 20">
            <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
          </svg>
          <span className="text-purple-300 text-sm font-medium">Pro Features</span>
        </div>
        <p className="text-gray-400 text-xs">
          Upgrade to remove watermarks, export in 4K, and get priority processing.
        </p>
      </div>
    </div>
  );
}
