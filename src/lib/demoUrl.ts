export type DemoUrlPlatform =
  | 'youtube'
  | 'huggingface'
  | 'streamlit'
  | 'github'
  | 'webapp'
  | 'none';

export interface DetectedDemoLink {
  platform: DemoUrlPlatform;
  platformLabel: string;
  embedUrl: string | null;
  recommendedMode: 'iframe' | 'card';
  notes: string;
}

export function detectLiveDemoLink(rawUrl?: string): DetectedDemoLink {
  const url = (rawUrl || '').trim();
  if (!url) {
    return {
      platform: 'none',
      platformLabel: 'No Demo URL',
      embedUrl: null,
      recommendedMode: 'card',
      notes: 'Add a live deployment, Hugging Face Space, Streamlit app, or YouTube walkthrough URL.',
    };
  }

  let parsed: URL | null = null;
  try {
    parsed = new URL(url);
  } catch {
    return {
      platform: 'none',
      platformLabel: 'Invalid URL',
      embedUrl: null,
      recommendedMode: 'card',
      notes: 'Enter a valid https:// URL.',
    };
  }

  const host = parsed.hostname.toLowerCase();

  // YouTube (watch, youtu.be, shorts, embed)
  if (
    host.includes('youtube.com') ||
    host === 'youtu.be' ||
    host.endsWith('.youtu.be')
  ) {
    let videoId = '';
    if (host.includes('youtu.be')) {
      videoId = parsed.pathname.replace(/^\//, '').split('/')[0] || '';
    } else if (parsed.pathname.startsWith('/shorts/')) {
      videoId = parsed.pathname.split('/')[2] || '';
    } else if (parsed.pathname.startsWith('/embed/')) {
      videoId = parsed.pathname.split('/')[2] || '';
    } else {
      videoId = parsed.searchParams.get('v') || '';
    }
    const embedUrl = videoId
      ? `https://www.youtube-nocookie.com/embed/${videoId}`
      : url;
    return {
      platform: 'youtube',
      platformLabel: 'YouTube Demo Video',
      embedUrl,
      recommendedMode: 'iframe',
      notes: 'Detected YouTube video — automatically formatted for clean in-modal playback.',
    };
  }

  // Hugging Face Spaces
  if (host === 'huggingface.co' || host.endsWith('.hf.space')) {
    let embedUrl = url;
    if (host === 'huggingface.co' && parsed.pathname.startsWith('/spaces/')) {
      const parts = parsed.pathname.split('/').filter(Boolean);
      if (parts.length >= 3) {
        const owner = parts[1].toLowerCase().replace(/[^a-z0-9-]/g, '-');
        const space = parts[2].toLowerCase().replace(/[^a-z0-9-]/g, '-');
        embedUrl = `https://${owner}-${space}.hf.space`;
      }
    }
    return {
      platform: 'huggingface',
      platformLabel: 'Hugging Face Space',
      embedUrl,
      recommendedMode: 'iframe',
      notes: 'Detected Hugging Face Space — interactive iframe embed supported.',
    };
  }

  // Streamlit Community Cloud
  if (host.endsWith('.streamlit.app') || host.includes('streamlit.app')) {
    const embedObj = new URL(url);
    if (!embedObj.searchParams.has('embed')) {
      embedObj.searchParams.set('embed', 'true');
    }
    return {
      platform: 'streamlit',
      platformLabel: 'Streamlit App',
      embedUrl: embedObj.toString(),
      recommendedMode: 'iframe',
      notes: 'Detected Streamlit app — ?embed=true added automatically for cleaner framing.',
    };
  }

  // GitHub Repository (GitHub blocks X-Frame-Options)
  if (host === 'github.com' || host.endsWith('.github.com')) {
    return {
      platform: 'github',
      platformLabel: 'GitHub Repository',
      embedUrl: null,
      recommendedMode: 'card',
      notes: 'GitHub blocks iframe embedding (X-Frame-Options). Preview Card + Launch button is recommended.',
    };
  }

  return {
    platform: 'webapp',
    platformLabel: 'Deployed Web App',
    embedUrl: url,
    recommendedMode: 'iframe',
    notes: 'Web deployment detected — use Interactive Embed, or switch to Preview Card if the host sets X-Frame-Options.',
  };
}
