/**
 * Shared helpers for parsing YouTube video URLs and checking direct video URLs.
 */

const YOUTUBE_ID_ONLY_RE = /^[A-Za-z0-9_-]{11}$/;
const YOUTUBE_URL_RE =
  /(?:youtube\.com\/(?:[^/]+\/.+\/|(?:v|e(?:mbed)?|shorts|live)\/|.*[?&]v=)|youtu\.be\/)([^"&?/\s]{11})/i;
const DIRECT_VIDEO_RE = /\.(mp4|webm|ogg|mov)($|\?)/i;

/**
 * Extracts an 11-character YouTube video ID from a URL or raw video ID.
 */
export function getYouTubeVideoId(url?: string | null): string | null {
  if (!url) return null;
  const clean = url.trim();
  if (YOUTUBE_ID_ONLY_RE.test(clean)) {
    return clean;
  }
  const match = clean.match(YOUTUBE_URL_RE);
  return match?.[1] ?? null;
}

export interface YouTubeEmbedOptions {
  autoplay?: boolean;
  startSeconds?: number;
}

/**
 * Returns the standard embeddable YouTube URL for a video URL, or null if invalid.
 * Uses www.youtube.com (instead of youtube-nocookie.com) so signed-in YouTube sessions work when cookies are permitted.
 */
export function getYouTubeEmbedUrl(
  url?: string | null,
  options?: YouTubeEmbedOptions,
): string | null {
  const videoId = getYouTubeVideoId(url);
  if (!videoId) return null;

  const params = new URLSearchParams({
    rel: '0',
    modestbranding: '1',
    iv_load_policy: '3',
    playsinline: '1',
  });

  if (options?.autoplay) {
    params.set('autoplay', '1');
  }
  if (typeof options?.startSeconds === 'number' && options.startSeconds >= 3) {
    params.set('start', String(Math.floor(options.startSeconds)));
  }

  return `https://www.youtube.com/embed/${videoId}?${params.toString()}`;
}

/**
 * Checks whether a URL is a direct video file URL or Cloudinary video asset.
 */
export function isDirectVideoUrl(url?: string | null): boolean {
  if (!url) return false;
  return DIRECT_VIDEO_RE.test(url) || url.includes('cloudinary');
}
