import Hls from 'hls.js';
import {
  Maximize2,
  Pause,
  PictureInPicture2,
  Play,
  RotateCw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

interface HlsStreamPlayerProps {
  url: string;
  title: string;
}

export function HlsStreamPlayer({ url, title }: HlsStreamPlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    setLoading(true);
    setError(null);
    let hls: Hls | null = null;

    const isHlsSource = /\.m3u8(\?|$)/i.test(url) || url.toLowerCase().includes('m3u8');

    if (isHlsSource && Hls.isSupported()) {
      hls = new Hls({ enableWorker: true, lowLatencyMode: true });
      hls.loadSource(url);
      hls.attachMedia(video);

      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        setLoading(false);
        video.play().catch(() => {
          setPlaying(false);
        });
      });

      hls.on(Hls.Events.ERROR, (_ev, data) => {
        if (data.fatal) {
          setLoading(false);
          setError('Unable to load this stream right now. It may be offline or block browser playback (CORS).');
          hls?.destroy();
        }
      });
    } else {
      video.src = url;
      video.play().catch(() => {
        setPlaying(false);
      });
    }

    return () => {
      if (hls) {
        hls.destroy();
      }
      video.pause();
      video.removeAttribute('src');
      video.load();
    };
  }, [url, reloadNonce]);

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      video.play().catch(() => {});
    } else {
      video.pause();
    }
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    setMuted(video.muted);
  };

  const handleVolume = (val: number) => {
    const video = videoRef.current;
    if (!video) return;
    const clamped = Math.min(1, Math.max(0, val));
    video.volume = clamped;
    video.muted = clamped === 0;
    setVolume(clamped);
    setMuted(clamped === 0);
  };

  const togglePip = async () => {
    const video = videoRef.current;
    if (!video || !document.pictureInPictureEnabled) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else {
        await video.requestPictureInPicture();
      }
    } catch {
      // PiP not allowed by browser state
    }
  };

  const toggleFullscreen = async () => {
    const el = containerRef.current;
    if (!el) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await el.requestFullscreen();
      }
    } catch {
      // Ignore fullscreen denial
    }
  };

  return (
    <div
      ref={containerRef}
      className="relative w-full aspect-video rounded-2xl overflow-hidden bg-black border border-white/[0.08] flex flex-col justify-between group"
    >
      <video
        ref={videoRef}
        playsInline
        onClick={togglePlay}
        onPlay={() => {
          setPlaying(true);
          setLoading(false);
        }}
        onPause={() => setPlaying(false)}
        onWaiting={() => setLoading(true)}
        onPlaying={() => setLoading(false)}
        onCanPlay={() => setLoading(false)}
        onError={() => {
          setLoading(false);
          setError('Unable to play this video source.');
        }}
        aria-label={title}
        className="w-full h-full object-contain bg-black cursor-pointer"
      />

      {loading && !error && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/30">
          <div className="w-9 h-9 rounded-full border-2 border-white/25 border-t-white animate-spin" />
        </div>
      )}

      {error && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 text-center bg-black/85">
          <p className="text-sm text-[#E2E6ED] max-w-md">{error}</p>
          <button
            type="button"
            onClick={() => setReloadNonce((n) => n + 1)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#F5F6F8] text-[#07080B] text-xs font-semibold hover:bg-white cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
            Retry Stream
          </button>
        </div>
      )}

      {/* Minimal Apple TV controls overlay */}
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/45 to-transparent px-4 pt-10 pb-3.5 flex items-center justify-between gap-4 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity duration-200">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={togglePlay}
            aria-label={playing ? 'Pause' : 'Play'}
            className="w-9 h-9 rounded-full bg-white/[0.16] hover:bg-white/[0.26] flex items-center justify-center text-white cursor-pointer"
          >
            {playing ? (
              <Pause className="w-4 h-4 fill-current" aria-hidden="true" />
            ) : (
              <Play className="w-4 h-4 fill-current ml-0.5" aria-hidden="true" />
            )}
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? 'Unmute' : 'Mute'}
              className="text-white/85 hover:text-white cursor-pointer"
            >
              {muted || volume === 0 ? (
                <VolumeX className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Volume2 className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={muted ? 0 : volume}
              onChange={(e) => handleVolume(Number(e.target.value))}
              aria-label="Volume"
              className="w-20 accent-[#F5F6F8] cursor-pointer"
            />
          </div>

          <span className="text-xs font-medium text-white/85 truncate max-w-[200px] sm:max-w-xs">
            {title}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={togglePip}
            aria-label="Picture in Picture"
            className="w-8 h-8 rounded-full hover:bg-white/[0.16] flex items-center justify-center text-white/85 hover:text-white cursor-pointer"
          >
            <PictureInPicture2 className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label="Toggle fullscreen"
            className="w-8 h-8 rounded-full hover:bg-white/[0.16] flex items-center justify-center text-white/85 hover:text-white cursor-pointer"
          >
            <Maximize2 className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
