import {
  ArrowLeft,
  Check,
  Copy,
  Monitor,
  Play,
  Plus,
  Trash2,
  Tv,
  Upload,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { HlsStreamPlayer } from '@/src/components/HlsStreamPlayer';
import { getKinoDesktop } from '@/src/lib/desktop';
import { isValidStreamUrl, parseM3uPlaylist } from '@/src/lib/m3u';
import type { CustomStream } from '@/src/types/media';

interface TvViewProps {
  onWatchCustomStream?: (stream: CustomStream) => void;
}

interface TvChannel {
  id: string;
  name: string;
  group: 'VRT Live' | 'DPG & Music' | 'Belgium TV' | 'Netherlands TV';
  category: string;
  tagline: string;
  streamUrl: string;
  tone: [string, string];
  monogram: string;
  featured?: boolean;
}

const CUSTOM_STREAMS_KEY = 'kino.custom.streams.v1';

interface DesktopTvService {
  id: string;
  name: string;
  network: 'VTM GO' | 'VRT MAX';
  subtitle: string;
  url: string;
  tone: [string, string];
  monogram: string;
}

const DESKTOP_TV_SERVICES: DesktopTvService[] = [
  {
    id: 'vtm-live',
    name: 'VTM Live',
    network: 'VTM GO',
    subtitle: 'Direct VTM live stream & VTM Nieuws (sign in once)',
    url: 'https://www.vtmgo.be/vtmgo/live-kijken/vtm',
    tone: ['#1E2232', '#090B12'],
    monogram: 'VTM',
  },
  {
    id: 'vtm2-live',
    name: 'VTM 2 Live',
    network: 'VTM GO',
    subtitle: 'Direct VTM 2 live broadcast stream',
    url: 'https://www.vtmgo.be/vtmgo/live-kijken/vtm2',
    tone: ['#182330', '#080C12'],
    monogram: '2',
  },
  {
    id: 'vtm3-live',
    name: 'VTM 3 Live',
    network: 'VTM GO',
    subtitle: 'Direct VTM 3 live movies & series stream',
    url: 'https://www.vtmgo.be/vtmgo/live-kijken/vtm3',
    tone: ['#231C30', '#0A0812'],
    monogram: '3',
  },
  {
    id: 'vtm4-live',
    name: 'VTM 4 Live',
    network: 'VTM GO',
    subtitle: 'Direct VTM 4 live action & entertainment stream',
    url: 'https://www.vtmgo.be/vtmgo/live-kijken/vtm4',
    tone: ['#2A1E1B', '#0D0908'],
    monogram: '4',
  },
  {
    id: 'vtm-gold-live',
    name: 'VTM Gold Live',
    network: 'VTM GO',
    subtitle: 'Direct VTM Gold live classics stream',
    url: 'https://www.vtmgo.be/vtmgo/live-kijken/vtm-gold',
    tone: ['#2B2415', '#0D0B07'],
    monogram: 'G',
  },
  {
    id: 'vrt-nws',
    name: 'VRT NWS Live',
    network: 'VRT MAX',
    subtitle: 'Direct live news bulletins & press briefings',
    url: 'https://www.vrt.be/vrtmax/livestream/video/vrt-nws/',
    tone: ['#2B181C', '#0D080A'],
    monogram: 'NWS',
  },
  {
    id: 'vrt-1',
    name: 'VRT 1 Live',
    network: 'VRT MAX',
    subtitle: 'Direct VRT 1 live broadcasts & Journaal',
    url: 'https://www.vrt.be/vrtmax/livestream/video/vrt1/',
    tone: ['#15252D', '#070C0F'],
    monogram: '1',
  },
  {
    id: 'vrt-canvas',
    name: 'VRT Canvas Live',
    network: 'VRT MAX',
    subtitle: 'Direct Canvas live documentaries & current affairs',
    url: 'https://www.vrt.be/vrtmax/livestream/video/vrt-canvas/',
    tone: ['#1E222E', '#090A0F'],
    monogram: 'C',
  },
  {
    id: 'vrt-sporza',
    name: 'Sporza Live',
    network: 'VRT MAX',
    subtitle: 'Direct live Belgian cycling, football & sports',
    url: 'https://www.vrt.be/vrtmax/livestream/video/sporza/',
    tone: ['#16291D', '#070E0A'],
    monogram: 'S',
  },
  {
    id: 'vrt-ketnet',
    name: 'Ketnet Live',
    network: 'VRT MAX',
    subtitle: 'Direct Ketnet live broadcast stream',
    url: 'https://www.vrt.be/vrtmax/livestream/video/ketnet/',
    tone: ['#262314', '#0B0A06'],
    monogram: 'K',
  },
];

const LIVE_TV_CHANNELS: TvChannel[] = [
  {
    id: 'vrt-radio1',
    name: 'VRT Radio 1 Live',
    group: 'VRT Live',
    category: 'News & Talk',
    tagline: 'Official VRT live studio broadcast with Belgian news, interviews, and talk.',
    streamUrl: 'https://live.vrtcdn.be/groupa/live/3c3a12b5-093d-4a19-ae1f-3e775433286e/live.isml/.m3u8',
    tone: ['#15252D', '#070C0F'],
    monogram: '1',
    featured: true,
  },
  {
    id: 'vrt-stubru',
    name: 'VRT StuBru Live',
    group: 'VRT Live',
    category: 'Music & Culture',
    tagline: 'Studio Brussel live studio feed—alternative music, sessions, and shows.',
    streamUrl: 'https://live.vrtcdn.be/groupb/live/450aa9d1-7173-47f3-aaaa-9701426f8ddd/live.isml/.m3u8',
    tone: ['#2C2115', '#0D0A06'],
    monogram: 'SB',
  },
  {
    id: 'vrt-radio2',
    name: 'VRT Radio 2 Live',
    group: 'VRT Live',
    category: 'Entertainment',
    tagline: 'Belgium’s biggest live public station with music, stories, and regional updates.',
    streamUrl: 'https://live.vrtcdn.be/groupa/live/66a9668e-b37b-4de2-878e-0218563b2dd2/live.isml/.m3u8',
    tone: ['#1E2924', '#080D0B'],
    monogram: '2',
  },
  {
    id: 'vrt-klara',
    name: 'VRT Klara Live',
    group: 'VRT Live',
    category: 'Arts & Classical',
    tagline: 'Live classical concerts, jazz, cinema soundtracks, and cultural programming.',
    streamUrl: 'https://live.vrtcdn.be/groupb/live/9c429b62-e160-417a-b438-cdf985bcd352/live.isml/.m3u8',
    tone: ['#211D2D', '#0A0910'],
    monogram: 'K',
  },
  {
    id: 'kanaal-z',
    name: 'Kanaal Z',
    group: 'Belgium TV',
    category: 'Business News',
    tagline: 'Continuous Belgian financial, tech, and economic news in 1080p.',
    streamUrl: 'https://d1hz1p2gea2zy4.cloudfront.net/live/rmgtv/RMG-TRENDSZNL-LIVE/index.m3u8',
    tone: ['#14212F', '#070B11'],
    monogram: 'Z',
  },
  {
    id: 'bx1',
    name: 'BX1 Brussels',
    group: 'Belgium TV',
    category: 'Regional News',
    tagline: 'Live Brussels news, city debates, culture, and local sports.',
    streamUrl: 'https://dlgt0tdl2hpq3.cloudfront.net/rtbf/clr-rtbf/7ec67c8d/index.m3u8',
    tone: ['#2A181E', '#0D080A'],
    monogram: 'BX1',
  },
  {
    id: 'telesambre',
    name: 'Télésambre',
    group: 'Belgium TV',
    category: 'Regional TV',
    tagline: 'Live Belgian regional television from Charleroi and Hainaut.',
    streamUrl: 'https://dlgt0tdl2hpq3.cloudfront.net/rtbf/clr-rtbf/2f00284b/index.m3u8',
    tone: ['#1D222E', '#080A0F'],
    monogram: 'TS',
  },
  {
    id: 'bouke',
    name: 'Bouke',
    group: 'Belgium TV',
    category: 'Regional TV',
    tagline: 'Live Belgian community news, magazines, and local events.',
    streamUrl: 'https://dlgt0tdl2hpq3.cloudfront.net/rtbf/clr-rtbf/e1ccc6aa/index.m3u8',
    tone: ['#1E2820', '#090D0A'],
    monogram: 'BK',
  },
  {
    id: 'matele',
    name: 'Matélé',
    group: 'Belgium TV',
    category: 'Regional TV',
    tagline: 'Live Walloon television broadcasts in HD.',
    streamUrl: 'https://live.matele.be/hls/live.m3u8',
    tone: ['#282018', '#0D0A07'],
    monogram: 'MT',
  },
  {
    id: 'fun-vision',
    name: 'Fun Vision',
    group: 'Belgium TV',
    category: 'Music TV',
    tagline: 'Non-stop Belgian dance hits, live DJ mixes, and studio video.',
    streamUrl: 'https://funradiovisionhd.vedge.infomaniak.com/livecast/ik:funradiovisionhd/manifest.m3u8',
    tone: ['#2B1826', '#0D080B'],
    monogram: 'FV',
  },
  {
    id: 'qmusic-live',
    name: 'Qmusic Live',
    group: 'DPG & Music',
    category: 'DPG Media · 720p',
    tagline: 'Official live studio video stream from Qmusic (DPG Media, sister brand of VTM GO).',
    streamUrl: 'https://stream.qmusic.nl/qmusic/videohls.m3u8',
    tone: ['#2E1418', '#0D0608'],
    monogram: 'Q',
  },
  {
    id: 'radio-538',
    name: 'Radio 538 Live',
    group: 'DPG & Music',
    category: 'Music & Shows',
    tagline: 'Live studio feed from Radio 538 with non-stop hits and DJ shows.',
    streamUrl: 'https://radio538.prd1.talpatvcdn.nl/22e9bbf9616547d7bc162c993009c533/index.m3u8',
    tone: ['#132722', '#060D0B'],
    monogram: '538',
  },
  {
    id: 'dance-tv',
    name: 'Dance Television',
    group: 'DPG & Music',
    category: 'Electronic · 1080p',
    tagline: '24/7 live electronic music, club sets, and festival visuals in 1080p.',
    streamUrl: 'https://m1b2.worldcast.tv/dancetelevisionone/2/dancetelevisionone.m3u8',
    tone: ['#1F172F', '#090710'],
    monogram: 'DT',
  },
  {
    id: 'beattv',
    name: 'BEATTV',
    group: 'DPG & Music',
    category: 'Entertainment · 1080p',
    tagline: 'Live Dutch music videos, entertainment, and studio broadcasts in 1080p.',
    streamUrl: 'https://tv.beatfm.nl/live.m3u8',
    tone: ['#2A1D14', '#0D0806'],
    monogram: 'BT',
  },
  {
    id: '360tunebox',
    name: '360TuneBox',
    group: 'DPG & Music',
    category: 'Music · 1080p',
    tagline: 'Continuous international music television stream in HD.',
    streamUrl: 'https://dash3.antik.sk/live/test_360_tunebox_medium_atk/playlist.m3u8',
    tone: ['#16212C', '#070B10'],
    monogram: '360',
  },
  {
    id: 'at5',
    name: 'AT5 Amsterdam',
    group: 'Netherlands TV',
    category: 'City News',
    tagline: 'Live 1080p Amsterdam news, culture, and daily city coverage.',
    streamUrl: 'https://takeoff.jetstre.am/?account=atvijf&file=live&output=playlist.m3u8&protocol=https&service=wowza&type=live',
    tone: ['#2A1818', '#0D0808'],
    monogram: 'AT5',
  },
  {
    id: '1twente',
    name: '1Twente TV',
    group: 'Netherlands TV',
    category: 'Regional TV',
    tagline: 'Live Dutch regional news and studio broadcasts in 1080p.',
    streamUrl: 'https://ms7.mx-cd.net/dtv-11/198-989148/1Twente_TV.smil/chunklist_w954512639_b4292608_slNLD.m3u8',
    tone: ['#16242C', '#070C10'],
    monogram: '1T',
  },
  {
    id: '1almere',
    name: '1AlmereTV',
    group: 'Netherlands TV',
    category: 'Regional TV',
    tagline: 'Live Dutch public television broadcast stream.',
    streamUrl: 'https://d3472rjicrodic.cloudfront.net/nlpo/clr-nlpo/709d5260/index.m3u8',
    tone: ['#1C262B', '#080C0E'],
    monogram: '1A',
  },
  {
    id: 'a1-tv',
    name: 'A1 TV',
    group: 'Netherlands TV',
    category: 'Regional TV · 1080p',
    tagline: 'Live Dutch local television news and events in 1080p.',
    streamUrl: 'https://stream.a1mediagroep.nl/hls/a1tv.m3u8',
    tone: ['#1D2722', '#080D0B'],
    monogram: 'A1',
  },
  {
    id: 'altena-tv',
    name: 'Altena TV',
    group: 'Netherlands TV',
    category: 'Regional TV',
    tagline: 'Live public regional television feed from the Netherlands.',
    streamUrl: 'https://dnx1f4sl30ba2.cloudfront.net/nlpo/clr-nlpo/altenatv/index.m3u8',
    tone: ['#24201B', '#0C0A08'],
    monogram: 'AL',
  },
  {
    id: 'dtv-denbosch',
    name: 'DTV Den Bosch',
    group: 'Netherlands TV',
    category: 'City TV · 1080p',
    tagline: 'Live local news, talk, and community programming in 1080p.',
    streamUrl: 'https://rrr.sz.xlcdn.com/?account=dtvmaasland&file=dtv2&output=playlist.m3u8&protocol=https&service=wowza&type=live',
    tone: ['#19212D', '#070B10'],
    monogram: 'DB',
  },
];

export function TvView({ onWatchCustomStream }: TvViewProps) {
  const [groupFilter, setGroupFilter] = useState<'All' | TvChannel['group']>('All');
  const [activeChannel, setActiveChannel] = useState<{
    name: string;
    subtitle: string;
    url: string;
  } | null>(null);

  const [customStreams, setCustomStreams] = useState<CustomStream[]>(() => {
    try {
      const raw = window.localStorage.getItem(CUSTOM_STREAMS_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as CustomStream[]) : [];
    } catch {
      return [];
    }
  });

  const [showAddStream, setShowAddStream] = useState(false);
  const [streamName, setStreamName] = useState('');
  const [streamCategory, setStreamCategory] = useState('Live TV');
  const [streamUrl, setStreamUrl] = useState('');
  const [streamError, setStreamError] = useState<string | null>(null);
  const [showChannelDrawer, setShowChannelDrawer] = useState(false);
  const [showDesktopGuide, setShowDesktopGuide] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const desktopBridge = getKinoDesktop();

  const handleOpenDesktopService = async (service: DesktopTvService) => {
    if (desktopBridge) {
      if (desktopBridge.openTvAppWindow) {
        await desktopBridge.openTvAppWindow(service.url);
      } else {
        await desktopBridge.openTvView(service.url, { theater: true });
      }
      return;
    }
    setShowDesktopGuide(true);
  };

  const handleCopyDesktopCmd = async () => {
    try {
      await navigator.clipboard.writeText('npm install -D electron && npm run desktop');
      setCopiedCmd(true);
      window.setTimeout(() => setCopiedCmd(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  useEffect(() => {
    try {
      window.localStorage.setItem(CUSTOM_STREAMS_KEY, JSON.stringify(customStreams));
    } catch {
      // Ignore storage error
    }
  }, [customStreams]);

  useEffect(() => {
    if (!activeChannel) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveChannel(null);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [activeChannel]);

  const visibleChannels = useMemo(() => {
    if (groupFilter === 'All') return LIVE_TV_CHANNELS;
    return LIVE_TV_CHANNELS.filter((ch) => ch.group === groupFilter);
  }, [groupFilter]);

  const featuredChannel = LIVE_TV_CHANNELS[0];

  const handleOpenChannel = (ch: TvChannel) => {
    setActiveChannel({
      name: ch.name,
      subtitle: `${ch.group} · ${ch.category}`,
      url: ch.streamUrl,
    });
  };

  const handleOpenCustom = (stream: CustomStream) => {
    if (onWatchCustomStream) {
      setActiveChannel({
        name: stream.name,
        subtitle: `${stream.category} · Direct HLS stream`,
        url: stream.url,
      });
      return;
    }
    setActiveChannel({
      name: stream.name,
      subtitle: `${stream.category} · Direct HLS stream`,
      url: stream.url,
    });
  };

  const handleAddStream = (e: React.FormEvent) => {
    e.preventDefault();
    setStreamError(null);
    const trimmed = streamUrl.trim();
    if (!isValidStreamUrl(trimmed)) {
      setStreamError('Enter a valid http:// or https:// .m3u8 or .mp4 stream URL.');
      return;
    }
    const next: CustomStream = {
      id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: streamName.trim() || 'Live TV Channel',
      category: streamCategory.trim() || 'Live TV',
      url: trimmed,
      addedAt: Date.now(),
    };
    setCustomStreams((prev) => [next, ...prev]);
    setStreamName('');
    setStreamUrl('');
    setShowAddStream(false);
    handleOpenCustom(next);
  };

  const handleImportM3u = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStreamError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      const imported = parseM3uPlaylist(content);
      if (imported.length === 0) {
        setStreamError('No valid stream URLs found in that playlist.');
      } else {
        setCustomStreams((prev) => [...imported, ...prev].slice(0, 200));
        setShowAddStream(false);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const removeCustomStream = (id: string) => {
    setCustomStreams((prev) => prev.filter((s) => s.id !== id));
  };

  return (
    <div className="pb-20 space-y-14">
      {/* Apple TV Full-Bleed Hero featuring in-Kino Live VRT & Benelux TV */}
      <section
        className="relative w-full min-h-[66vh] lg:min-h-[70vh] max-h-[720px] flex items-end overflow-hidden bg-[#07080B]"
        aria-label="Featured Live TV"
      >
        <img
          src="/src/assets/images/tv_vrtmax_hero_1797935640775.jpg"
          alt="VRT Live Broadcast Studio"
          loading="eager"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />

        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#07080B] via-[#07080B]/52 to-[#07080B]/25"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#07080B]/92 via-[#07080B]/52 to-transparent"
        />

        <div className="relative z-10 w-full max-w-[1440px] mx-auto px-5 md:px-10 pt-28 pb-12 md:pb-16">
          <div className="max-w-2xl space-y-5">
            <div className="flex flex-wrap items-center gap-2 text-xs md:text-sm text-[#D1D6E0]">
              <span className="inline-flex items-center gap-1.5 text-red-400 font-medium">
                <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" aria-hidden="true" />
                Live Inside Kino
              </span>
              <span aria-hidden="true">·</span>
              <span>VRT &amp; Benelux</span>
              <span aria-hidden="true">·</span>
              <span>{LIVE_TV_CHANNELS.length} Free Streams</span>
            </div>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-[#F5F6F8] leading-[1.06]">
              Live TV
            </h1>

            <p className="text-sm md:text-base text-[#D1D6E0]/90 leading-relaxed max-w-xl">
              Every channel here plays natively inside Kino with zero external tabs, zero iframes, and zero popups—including official open VRT live studio feeds, Qmusic Live (DPG Media), and free Belgian &amp; Dutch TV. (DRM-locked VRT MAX &amp; VTM GO channels cannot be embedded by any web app.)
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => handleOpenChannel(featuredChannel)}
                className="flex items-center gap-2.5 px-6 py-3 bg-[#F5F6F8] text-[#07080B] text-sm font-semibold rounded-full hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                <span>Watch {featuredChannel.name}</span>
              </button>

              <a
                href="#tv-channels"
                className="flex items-center gap-2 px-5 py-3 bg-white/[0.12] text-[#F5F6F8] text-sm font-medium rounded-full backdrop-blur-md hover:bg-white/[0.2] transition-colors whitespace-nowrap shrink-0"
              >
                <Tv className="w-4 h-4" aria-hidden="true" />
                <span>All Channels</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Live TV Channel Grid (100% Native In-Kino HLS Playback) */}
      <section
        id="tv-channels"
        className="max-w-[1440px] mx-auto px-5 md:px-10 space-y-6 -mt-4 relative z-10 scroll-mt-24"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/[0.08] pb-4">
          <div className="space-y-0.5">
            <h2 className="font-display text-2xl font-semibold tracking-tight text-[#F5F6F8]">
              Channels
            </h2>
            <p className="text-xs text-[#8A93A2]">
              Plays natively inside Kino&apos;s built-in player — nothing opens externally
            </p>
          </div>

          <div
            className="flex items-center gap-1 p-1 rounded-full bg-white/[0.06] overflow-x-auto no-scrollbar"
            role="group"
            aria-label="Filter TV channels"
          >
            {(['All', 'VRT Live', 'DPG & Music', 'Belgium TV', 'Netherlands TV'] as const).map((group) => {
              const active = groupFilter === group;
              return (
                <button
                  key={group}
                  type="button"
                  onClick={() => setGroupFilter(group)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#F5F6F8] text-[#07080B]'
                      : 'text-[#A1A8B6] hover:text-[#F5F6F8]'
                  }`}
                >
                  {group}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 md:gap-5">
          {visibleChannels.map((ch) => (
            <button
              key={ch.id}
              type="button"
              onClick={() => handleOpenChannel(ch)}
              style={{
                background: `linear-gradient(145deg, ${ch.tone[0]} 0%, ${ch.tone[1]} 100%)`,
              }}
              className="group relative aspect-video rounded-2xl overflow-hidden border border-white/[0.08] hover:border-white/[0.24] transition-all duration-200 hover:scale-[1.018] flex flex-col justify-between p-5 text-left cursor-pointer"
            >
              <div className="relative z-10 w-full flex items-center justify-between gap-2 text-[11px] font-mono">
                <span className="text-red-400 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" aria-hidden="true" />
                  LIVE
                </span>
                <span className="text-white/60">{ch.group}</span>
              </div>

              <span
                aria-hidden="true"
                className="font-display text-6xl font-bold text-white/[0.06] leading-none select-none self-end -my-2"
              >
                {ch.monogram}
              </span>

              <div className="space-y-1.5 relative z-10 w-full">
                <div className="flex items-end justify-between gap-3">
                  <div className="min-w-0 space-y-0.5">
                    <h3 className="font-display text-base md:text-lg font-semibold text-[#F5F6F8] truncate">
                      {ch.name}
                    </h3>
                    <p className="text-xs text-white/65 truncate">{ch.category}</p>
                  </div>
                  <span className="w-9 h-9 rounded-full bg-[#F5F6F8] text-[#07080B] flex items-center justify-center shrink-0 opacity-90 group-hover:opacity-100 group-hover:scale-105 transition-all">
                    <Play className="w-3.5 h-3.5 fill-current ml-0.5" aria-hidden="true" />
                  </span>
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* VTM GO & VRT MAX Native Desktop Channels (persistent login in Electron shell) */}
      <section className="max-w-[1440px] mx-auto px-5 md:px-10 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-4">
          <div className="space-y-0.5">
            <h2 className="font-display text-xl md:text-2xl font-semibold tracking-tight text-[#F5F6F8] flex items-center gap-2.5">
              <Monitor className="w-5 h-5 text-[#A1A8B6]" aria-hidden="true" />
              <span>VTM GO &amp; VRT MAX (Kino Desktop)</span>
            </h2>
            <p className="text-xs text-[#8A93A2]">
              {desktopBridge
                ? 'Opens each live stream in a borderless app window (no browser tabs) with full Widevine DRM & permanent login.'
                : 'Sign in once and watch VTM GO, VTM Nieuws, and VRT MAX via Kino Desktop with full Widevine DRM.'}
            </p>
          </div>
          {!desktopBridge && (
            <button
              type="button"
              onClick={() => setShowDesktopGuide((v) => !v)}
              className="px-4 py-2 rounded-full bg-white/[0.08] hover:bg-white/[0.16] text-xs font-medium text-[#F5F6F8] transition-colors whitespace-nowrap cursor-pointer"
            >
              {showDesktopGuide ? 'Hide Setup' : 'Desktop Setup'}
            </button>
          )}
        </div>

        {!desktopBridge && showDesktopGuide && (
          <div className="p-5 rounded-2xl bg-[#111319] border border-white/[0.1] space-y-3">
            <p className="text-sm text-[#D1D6E0] leading-relaxed">
              Standard web browsers block <span className="font-mono text-[#F5F6F8]">vtmgo.be</span> and <span className="font-mono text-[#F5F6F8]">vrt.be</span> inside iframes. Run Kino&apos;s built-in Electron desktop wrapper on your computer to open them directly inside Kino&apos;s window with persistent login sessions (use Castlabs Electron for Widevine DRM live video; full steps in <span className="font-mono text-[#F5F6F8]">electron/README.md</span>):
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <code className="px-3.5 py-2 rounded-lg bg-[#07080B] border border-white/10 font-mono text-xs text-[#F5F6F8]">
                npm install -D electron &amp;&amp; npm run desktop
              </code>
              <button
                type="button"
                onClick={handleCopyDesktopCmd}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/[0.08] hover:bg-white/[0.16] text-xs font-medium text-[#F5F6F8] transition-colors cursor-pointer"
              >
                {copiedCmd ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedCmd ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 md:gap-5">
          {DESKTOP_TV_SERVICES.map((svc) => (
            <button
              key={svc.id}
              type="button"
              onClick={() => handleOpenDesktopService(svc)}
              style={{
                background: `linear-gradient(145deg, ${svc.tone[0]} 0%, ${svc.tone[1]} 100%)`,
              }}
              className="group relative aspect-video rounded-2xl overflow-hidden border border-white/[0.08] hover:border-white/[0.24] transition-all duration-200 hover:scale-[1.018] flex flex-col justify-between p-5 text-left cursor-pointer"
            >
              <div className="relative z-10 w-full flex items-center justify-between gap-2 text-[11px] font-mono">
                <span className="text-[#D1D6E0]">{svc.network}</span>
                <span className="text-white/55">{desktopBridge ? 'In Kino' : 'Desktop App'}</span>
              </div>

              <span
                aria-hidden="true"
                className="font-display text-6xl font-bold text-white/[0.06] leading-none select-none self-end -my-2"
              >
                {svc.monogram}
              </span>

              <div className="space-y-1 relative z-10 w-full flex items-end justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="font-display text-base md:text-lg font-semibold text-[#F5F6F8] truncate">
                    {svc.name}
                  </h3>
                  <p className="text-xs text-white/65 line-clamp-2">{svc.subtitle}</p>
                </div>
                <span className="w-9 h-9 rounded-full bg-[#F5F6F8] text-[#07080B] flex items-center justify-center shrink-0 opacity-90 group-hover:opacity-100 group-hover:scale-105 transition-all">
                  {desktopBridge ? (
                    <Play className="w-3.5 h-3.5 fill-current ml-0.5" aria-hidden="true" />
                  ) : (
                    <Monitor className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                </span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Add Your Own Live TV Streams (.m3u8 / M3U) */}
      <section className="max-w-[1440px] mx-auto px-5 md:px-10 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-4">
          <div className="space-y-0.5">
            <h2 className="font-display text-xl md:text-2xl font-semibold tracking-tight text-[#F5F6F8]">
              My TV Streams
            </h2>
            <p className="text-xs text-[#8A93A2]">
              Add any public .m3u8 / .mp4 live TV stream or import an .m3u playlist to watch natively inside Kino.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept=".m3u,.m3u8,.txt"
              onChange={handleImportM3u}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/[0.08] hover:bg-white/[0.16] text-xs font-medium text-[#F5F6F8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Import M3U</span>
            </button>
            <button
              type="button"
              onClick={() => setShowAddStream((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#F5F6F8] text-[#07080B] text-xs font-semibold hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Add TV Stream</span>
            </button>
          </div>
        </div>

        {showAddStream && (
          <form
            onSubmit={handleAddStream}
            className="p-5 rounded-2xl bg-[#111319] border border-white/[0.09] space-y-4"
          >
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <input
                type="text"
                value={streamName}
                onChange={(e) => setStreamName(e.target.value)}
                placeholder="Channel name (e.g. News Live HD)"
                aria-label="Channel name"
                className="md:col-span-3 px-3.5 py-2.5 rounded-lg bg-[#07080B] border border-white/10 text-sm text-[#F5F6F8] placeholder:text-[#707887]"
              />
              <input
                type="text"
                value={streamCategory}
                onChange={(e) => setStreamCategory(e.target.value)}
                placeholder="Category"
                aria-label="Channel category"
                className="md:col-span-2 px-3.5 py-2.5 rounded-lg bg-[#07080B] border border-white/10 text-sm text-[#F5F6F8] placeholder:text-[#707887]"
              />
              <input
                type="url"
                required
                value={streamUrl}
                onChange={(e) => setStreamUrl(e.target.value)}
                placeholder="https://example.com/live/channel.m3u8"
                aria-label="Direct stream URL"
                className="md:col-span-5 px-3.5 py-2.5 rounded-lg bg-[#07080B] border border-white/10 text-sm font-mono text-[#F5F6F8] placeholder:text-[#707887]"
              />
              <button
                type="submit"
                className="md:col-span-2 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#F5F6F8] text-[#07080B] text-sm font-semibold hover:bg-white transition-colors cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                <span>Save &amp; Play</span>
              </button>
            </div>
            {streamError && <p className="text-xs text-red-300">{streamError}</p>}
          </form>
        )}

        {customStreams.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {customStreams.map((stream) => (
              <div
                key={stream.id}
                className="p-4 rounded-xl bg-[#111319] border border-white/[0.07] hover:bg-[#171A23] transition-colors flex items-center justify-between gap-3 group"
              >
                <button
                  type="button"
                  onClick={() => handleOpenCustom(stream)}
                  className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                >
                  <span className="w-9 h-9 rounded-full bg-white/[0.1] group-hover:bg-[#F5F6F8] group-hover:text-[#07080B] flex items-center justify-center shrink-0 transition-colors">
                    <Play className="w-3.5 h-3.5 fill-current ml-0.5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#F5F6F8] truncate">{stream.name}</p>
                    <p className="text-xs text-[#8A93A2] truncate">{stream.category}</p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => removeCustomStream(stream.id)}
                  aria-label={`Remove ${stream.name}`}
                  className="p-1.5 text-[#707887] hover:text-[#F5F6F8] cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Full-Viewport Direct Stream Player (Zero External Links, Zero Iframes) */}
      {activeChannel && (
        <div
          className="fixed inset-0 z-50 bg-[#050608] text-[#F5F6F8] flex flex-col overflow-hidden"
          role="dialog"
          aria-modal="true"
          aria-label={`Watching ${activeChannel.name}`}
        >
          <div className="shrink-0 z-20 bg-[#050608] border-b border-white/[0.08]">
            <div className="max-w-[1440px] mx-auto px-5 md:px-10 h-14 flex items-center justify-between gap-4">
              <div className="flex items-center gap-4 min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    setShowChannelDrawer(false);
                    setActiveChannel(null);
                  }}
                  className="flex items-center gap-2 text-sm font-medium text-[#A1A8B6] hover:text-[#F5F6F8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  <span>TV</span>
                </button>
                <div className="h-4 w-px bg-white/15 shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <h2 className="font-display text-sm md:text-base font-semibold text-[#F5F6F8] truncate">
                    {activeChannel.name}
                  </h2>
                  <p className="text-[11px] text-[#8A93A2] truncate">{activeChannel.subtitle}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowChannelDrawer((v) => !v)}
                className="px-3.5 py-1.5 rounded-full bg-white/[0.08] hover:bg-white/[0.16] text-xs font-medium text-[#F5F6F8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {showChannelDrawer ? 'Hide Channels' : 'Channels'}
              </button>
            </div>
          </div>

          <div className="relative flex-1 min-h-0 flex bg-black">
            <div className="flex-1 min-w-0 flex items-center justify-center bg-black p-2 md:p-4">
              <div className="w-full max-w-[1440px] max-h-full">
                <HlsStreamPlayer url={activeChannel.url} title={activeChannel.name} />
              </div>
            </div>

            {showChannelDrawer && (
              <aside className="w-72 sm:w-80 shrink-0 bg-[#0A0C12] border-l border-white/[0.08] overflow-y-auto p-4 space-y-2">
                <h3 className="font-display text-sm font-semibold text-[#F5F6F8] px-1 pb-1">
                  Switch Channel
                </h3>
                {LIVE_TV_CHANNELS.map((ch) => {
                  const selected = activeChannel.url === ch.streamUrl;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => {
                        handleOpenChannel(ch);
                        setShowChannelDrawer(false);
                      }}
                      className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                        selected
                          ? 'bg-white/[0.12] border-white/25'
                          : 'bg-[#111319] border-white/[0.07] hover:bg-[#171A23]'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#F5F6F8] truncate">{ch.name}</p>
                        <p className="text-xs text-[#8A93A2] truncate">{ch.group}</p>
                      </div>
                      <Play className="w-3.5 h-3.5 text-[#D1D6E0] fill-current shrink-0" aria-hidden="true" />
                    </button>
                  );
                })}
              </aside>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
