import { useMemo, useState } from 'react';
import { ExternalLink, Layers, MonitorPlay } from 'lucide-react';
import { detectLiveDemoLink } from '../../lib/demoUrl';

interface SmartDemoPreviewProps {
  liveDemoUrl: string;
  demoDisplayMode: 'iframe' | 'card';
  title: string;
  subtitle: string;
  thumbnailUrl: string;
  accentColor: string;
  onChangeUrl: (url: string) => void;
  onChangeMode: (mode: 'iframe' | 'card') => void;
}

export function SmartDemoPreview({
  liveDemoUrl,
  demoDisplayMode,
  title,
  subtitle,
  thumbnailUrl,
  accentColor,
  onChangeUrl,
  onChangeMode,
}: SmartDemoPreviewProps) {
  const [iframeError, setIframeError] = useState(false);
  const detected = useMemo(() => detectLiveDemoLink(liveDemoUrl), [liveDemoUrl]);

  const handleUrlInput = (val: string) => {
    setIframeError(false);
    onChangeUrl(val);
    const nextDetected = detectLiveDemoLink(val);
    if (val.trim()) {
      onChangeMode(nextDetected.recommendedMode);
    }
  };

  return (
    <div className="space-y-3 p-4 rounded-2xl border border-stone-200 bg-stone-50/70">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="text-xs font-semibold text-slate-800">
            Smart Live Demo Link Renderer
          </span>
          <p className="text-[11px] text-slate-500">{detected.notes}</p>
        </div>

        <span className="px-2.5 py-1 rounded-lg bg-white border border-stone-200 text-[11px] font-mono font-medium text-teal-700">
          {detected.platformLabel}
        </span>
      </div>

      <input
        type="url"
        value={liveDemoUrl}
        onChange={(e) => handleUrlInput(e.target.value)}
        placeholder="https://your-app.vercel.app, Hugging Face Space, Streamlit, or YouTube URL"
        className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-white text-xs font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
      />

      {/* Display Mode Switch */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <span className="text-xs font-medium text-slate-600">
          Visitor Modal Presentation
        </span>
        <div className="inline-flex p-1 rounded-xl bg-white border border-stone-200">
          <button
            type="button"
            onClick={() => onChangeMode('iframe')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              demoDisplayMode === 'iframe'
                ? 'bg-teal-600 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <MonitorPlay className="w-3.5 h-3.5" aria-hidden="true" />
            Interactive Live Embed
          </button>
          <button
            type="button"
            onClick={() => onChangeMode('card')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              demoDisplayMode === 'card'
                ? 'bg-teal-600 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Layers className="w-3.5 h-3.5" aria-hidden="true" />
            Preview Card + Launch
          </button>
        </div>
      </div>

      {/* Live Preview Box */}
      <div className="rounded-xl border border-stone-200 bg-white overflow-hidden">
        <div className="px-3 py-2 border-b border-stone-200/80 bg-stone-50 flex items-center justify-between gap-2 text-[11px] font-mono text-slate-500">
          <span className="truncate">
            Preview ({demoDisplayMode === 'iframe' ? 'Interactive Iframe' : 'Preview Card'})
          </span>
          {liveDemoUrl && (
            <a
              href={liveDemoUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-teal-700 hover:underline shrink-0"
            >
              Open URL
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>

        {demoDisplayMode === 'iframe' && detected.embedUrl && !iframeError ? (
          <div className="relative h-64 bg-white">
            <iframe
              title={`${title || 'Project'} demo preview`}
              src={detected.embedUrl}
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
              onError={() => setIframeError(true)}
              className="w-full h-full border-0"
            />
          </div>
        ) : (
          <div className="p-4 flex flex-col sm:flex-row items-start gap-4 bg-gradient-to-br from-[#FAF7F0] to-[#EEF4F1]">
            {thumbnailUrl ? (
              <img
                src={thumbnailUrl}
                alt={title || 'Project thumbnail'}
                className="w-full sm:w-40 h-28 rounded-xl object-cover border border-stone-200 bg-white shrink-0"
              />
            ) : (
              <div
                className="w-full sm:w-40 h-28 rounded-xl border border-stone-200 flex items-center justify-center text-xs font-mono text-white font-semibold shrink-0"
                style={{ backgroundColor: accentColor || '#0D9488' }}
              >
                {detected.platformLabel}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-xs font-mono text-teal-700">{detected.platformLabel}</p>
              <h4 className="mt-0.5 text-sm font-display font-bold text-slate-900 truncate">
                {title || 'Untitled Project'}
              </h4>
              <p className="mt-1 text-xs text-slate-600 line-clamp-2">
                {subtitle || 'Interactive project showcase card with direct external launch.'}
              </p>
              {liveDemoUrl && (
                <a
                  href={liveDemoUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700"
                >
                  <span>Launch Live Demo</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
