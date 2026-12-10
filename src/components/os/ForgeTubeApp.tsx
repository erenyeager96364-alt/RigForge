import {
  ArrowLeft,
  Bookmark,
  Check,
  Film,
  Heart,
  Home,
  ListVideo,
  MessageSquare,
  Play,
  Plus,
  Repeat,
  RotateCcw,
  RotateCw,
  Search,
  Share2,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Upload,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';

export type ForgeTubeCategory =
  | 'All'
  | 'Hardware Guides'
  | 'Overclocking'
  | 'My Uploads'
  | 'Watch Later'
  | 'Liked';

export interface VideoChapter {
  time: number;
  label: string;
}

export interface ForgeTubeVideo {
  id: string;
  title: string;
  channel: string;
  channelHandle: string;
  subscribers: string;
  views: string;
  uploadedAt: string;
  category: 'Hardware Guides' | 'Overclocking' | 'Custom';
  durationSec: number;
  thumbSeekSec: number;
  src: string;
  description: string;
  chapters: VideoChapter[];
  likes: number;
  isCustom?: boolean;
  isObjectUrl?: boolean;
}

export interface ForgeTubeComment {
  id: string;
  author: string;
  text: string;
  timestamp: string;
  likes: number;
}

interface PersistedForgeTubeState {
  likedIds: string[];
  dislikedIds: string[];
  savedIds: string[];
  subscribedChannels: string[];
  commentsByVideo: Record<string, ForgeTubeComment[]>;
  customUrlVideos: ForgeTubeVideo[];
  autoplayNext: boolean;
}

const STORAGE_KEY = 'rigforge_forgetube_v1';

const BUILTIN_VIDEOS: ForgeTubeVideo[] = [
  {
    id: 'pc-overclocking-explained',
    title: 'PC Overclocking Explained: Pushing Your PC Past Factory Speed',
    channel: 'Silicon Lab',
    channelHandle: '@SiliconLab',
    subscribers: '142K',
    views: '48.2K',
    uploadedAt: '2 days ago',
    category: 'Overclocking',
    durationSec: 79,
    thumbSeekSec: 5.5,
    src: '/assets/aistudio/PC_Overclocking_Explained_fb548d08.mp4',
    description:
      'A clear visual walkthrough of CPU, GPU, and RAM overclocking: what clock cycles actually do (4.0 GHz = 4 billion cycles/sec), unlocked hardware requirements (Intel K-series / AMD Ryzen + Z/B/X boards + sufficient cooling and PSU headroom), stepping up CPU Core Ratio in BIOS/UEFI, stress testing with Cinebench/OCCT, and why +10% clock and voltage raises switching power by roughly 33%.',
    chapters: [
      { time: 0, label: 'Intro · 3.5 to 5.0 GHz' },
      { time: 9, label: 'What is clock speed?' },
      { time: 20, label: 'Check your hardware' },
      { time: 31, label: 'Small steps, then test' },
      { time: 46, label: 'Speed costs heat' },
      { time: 58, label: 'GPU and memory (XMP/EXPO)' },
      { time: 68, label: 'Know the risks' },
    ],
    likes: 3420,
  },
  {
    id: 'inside-your-pc',
    title: 'Inside Your PC: What Does Each Part Actually Do?',
    channel: 'RigForge Official',
    channelHandle: '@RigForge',
    subscribers: '318K',
    views: '112K',
    uploadedAt: '5 days ago',
    category: 'Hardware Guides',
    durationSec: 60,
    thumbSeekSec: 1.2,
    src: '/assets/aistudio/Inside_Your_PC_5f3a28a5.mp4',
    description:
      'Step inside a RigForge desktop build in 3D to see how every core component works together: the Motherboard as the communication hub, CPU instruction processing, Cooler + Thermal Paste heat dissipation, volatile RAM vs persistent NVMe SSD storage, GPU frame rendering, and PSU AC-to-DC power delivery.',
    chapters: [
      { time: 0, label: 'Inside Your PC' },
      { time: 5, label: 'Motherboard' },
      { time: 12, label: 'CPU (Processor)' },
      { time: 19, label: 'Cooler + Thermal Paste' },
      { time: 25, label: 'RAM (Memory)' },
      { time: 32, label: 'SSD (Storage)' },
      { time: 39, label: 'GPU (Graphics Card)' },
      { time: 46, label: 'PSU (Power Supply)' },
      { time: 52, label: 'All together · Boot up' },
    ],
    likes: 8910,
  },
];

const DEFAULT_COMMENTS: Record<string, ForgeTubeComment[]> = {
  'pc-overclocking-explained': [
    {
      id: 'c-oc-1',
      author: 'BuilderAlex',
      text: 'Tested +200 MHz in the RigForge UEFI BIOS right after watching this — kept temps under 82°C in ForgeMark.',
      timestamp: '1 day ago',
      likes: 42,
    },
    {
      id: 'c-oc-2',
      author: 'ThermalPasta',
      text: 'The power = frequency × voltage² formula explains why pushing voltage too hard cooks a basic air cooler.',
      timestamp: '18 hours ago',
      likes: 27,
    },
  ],
  'inside-your-pc': [
    {
      id: 'c-pc-1',
      author: 'FirstRigSam',
      text: 'Finally understand why XMP matters on DDR5 and why RAM clears on shutdown while SSD keeps files.',
      timestamp: '3 days ago',
      likes: 64,
    },
    {
      id: 'c-pc-2',
      author: 'CableManager99',
      text: 'That PSU rail diagram at 0:46 saved me when I forgot to plug my PCIe GPU power cable.',
      timestamp: '1 day ago',
      likes: 31,
    },
  ],
};

function loadState(): PersistedForgeTubeState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        likedIds: [],
        dislikedIds: [],
        savedIds: [],
        subscribedChannels: [],
        commentsByVideo: DEFAULT_COMMENTS,
        customUrlVideos: [],
        autoplayNext: true,
      };
    }
    const parsed = JSON.parse(raw) as Partial<PersistedForgeTubeState>;
    return {
      likedIds: Array.isArray(parsed.likedIds) ? parsed.likedIds : [],
      dislikedIds: Array.isArray(parsed.dislikedIds) ? parsed.dislikedIds : [],
      savedIds: Array.isArray(parsed.savedIds) ? parsed.savedIds : [],
      subscribedChannels: Array.isArray(parsed.subscribedChannels)
        ? parsed.subscribedChannels
        : [],
      commentsByVideo: parsed.commentsByVideo ?? DEFAULT_COMMENTS,
      customUrlVideos: Array.isArray(parsed.customUrlVideos)
        ? parsed.customUrlVideos
        : [],
      autoplayNext: parsed.autoplayNext ?? true,
    };
  } catch {
    return {
      likedIds: [],
      dislikedIds: [],
      savedIds: [],
      subscribedChannels: [],
      commentsByVideo: DEFAULT_COMMENTS,
      customUrlVideos: [],
      autoplayNext: true,
    };
  }
}

function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function formatCompactCount(n: number): string {
  if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
  return String(n);
}

function ChannelAvatar({
  name,
  size = 'md',
}: {
  name: string;
  size?: 'sm' | 'md';
}) {
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

  const hue =
    name.includes('RigForge')
      ? 'bg-amber-500 text-slate-950'
      : name.includes('Silicon')
      ? 'bg-sky-500 text-slate-950'
      : 'bg-rose-600 text-white';

  return (
    <div
      className={`${
        size === 'sm' ? 'w-7 h-7 text-[11px]' : 'w-9 h-9 text-xs'
      } ${hue} rounded-full font-bold flex items-center justify-center shrink-0 select-none`}
    >
      {initials || 'FT'}
    </div>
  );
}

function VideoPreviewThumb({
  video,
  durationSec,
  onDetectedDuration,
  compact = false,
}: {
  video: ForgeTubeVideo;
  durationSec: number;
  onDetectedDuration: (id: string, dur: number) => void;
  compact?: boolean;
}) {
  const [frameReady, setFrameReady] = useState(false);

  return (
    <div
      className={`relative bg-[#111216] overflow-hidden ${
        compact ? 'w-36 aspect-video rounded-md shrink-0' : 'w-full aspect-video rounded-xl'
      }`}
    >
      <video
        src={video.src}
        muted
        playsInline
        preload="metadata"
        onLoadedMetadata={(e) => {
          const el = e.currentTarget;
          if (Number.isFinite(el.duration) && el.duration > 0) {
            onDetectedDuration(video.id, el.duration);
            const target = Math.min(
              video.thumbSeekSec,
              Math.max(0.2, el.duration * 0.2),
            );
            try {
              el.currentTime = target;
            } catch {
              setFrameReady(true);
            }
          }
        }}
        onSeeked={() => setFrameReady(true)}
        onLoadedData={() => setFrameReady(true)}
        className={`w-full h-full object-cover transition-opacity duration-200 ${
          frameReady ? 'opacity-100' : 'opacity-85'
        }`}
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent pointer-events-none" />
      {!frameReady && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <Film className="w-6 h-6 text-white/40" />
        </div>
      )}
      <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/85 text-white font-mono-tabular text-[11px] font-semibold">
        {formatDuration(durationSec)}
      </span>
    </div>
  );
}

export function ForgeTubeApp() {
  const [persisted, setPersisted] = useState<PersistedForgeTubeState>(() =>
    loadState(),
  );
  const [sessionVideos, setSessionVideos] = useState<ForgeTubeVideo[]>([]);
  const [durations, setDurations] = useState<Record<string, number>>({});
  const [activeVideoId, setActiveVideoId] = useState<string | null>(null);
  const [category, setCategory] = useState<ForgeTubeCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [loopVideo, setLoopVideo] = useState(false);
  const [theaterMode, setTheaterMode] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [descriptionExpanded, setDescriptionExpanded] = useState(false);
  const [commentDraft, setCommentDraft] = useState('');
  const [shareCopied, setShareCopied] = useState(false);

  // Add video modal state
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [addMode, setAddMode] = useState<'file' | 'url'>('file');
  const [draftTitle, setDraftTitle] = useState('');
  const [draftChannel, setDraftChannel] = useState('RigForge Creator');
  const [draftCategory, setDraftCategory] = useState<
    'Custom' | 'Hardware Guides' | 'Overclocking'
  >('Custom');
  const [draftDescription, setDraftDescription] = useState('');
  const [draftUrl, setDraftUrl] = useState('');
  const [draftFile, setDraftFile] = useState<File | null>(null);
  const [addError, setAddError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const sessionUrlsRef = useRef<string[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(persisted));
    } catch {
      // Ignore storage quota errors
    }
  }, [persisted]);

  useEffect(() => {
    const urls = sessionUrlsRef.current;
    return () => {
      for (const u of urls) {
        URL.revokeObjectURL(u);
      }
    };
  }, []);

  const allVideos = useMemo(
    () => [
      ...sessionVideos,
      ...persisted.customUrlVideos,
      ...BUILTIN_VIDEOS,
    ],
    [sessionVideos, persisted.customUrlVideos],
  );

  const activeVideo = useMemo(
    () => allVideos.find((v) => v.id === activeVideoId) ?? null,
    [allVideos, activeVideoId],
  );

  const filteredVideos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allVideos.filter((v) => {
      if (category === 'Hardware Guides' && v.category !== 'Hardware Guides') {
        return false;
      }
      if (category === 'Overclocking' && v.category !== 'Overclocking') {
        return false;
      }
      if (category === 'My Uploads' && !v.isCustom) {
        return false;
      }
      if (category === 'Watch Later' && !persisted.savedIds.includes(v.id)) {
        return false;
      }
      if (category === 'Liked' && !persisted.likedIds.includes(v.id)) {
        return false;
      }
      if (!q) return true;
      return (
        v.title.toLowerCase().includes(q) ||
        v.channel.toLowerCase().includes(q) ||
        v.description.toLowerCase().includes(q) ||
        v.category.toLowerCase().includes(q)
      );
    });
  }, [allVideos, category, searchQuery, persisted.savedIds, persisted.likedIds]);

  const upNextVideos = useMemo(
    () => allVideos.filter((v) => v.id !== activeVideoId),
    [allVideos, activeVideoId],
  );

  const handleDetectedDuration = (id: string, dur: number) => {
    setDurations((prev) => {
      if (prev[id] && Math.abs(prev[id] - dur) < 0.5) return prev;
      return { ...prev, [id]: dur };
    });
  };

  const openVideo = (id: string) => {
    setActiveVideoId(id);
    setCurrentTime(0);
    setDescriptionExpanded(false);
    setShareCopied(false);
  };

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate, activeVideoId]);

  const seekTo = (sec: number) => {
    const el = videoRef.current;
    if (!el) return;
    el.currentTime = Math.max(0, sec);
    setCurrentTime(el.currentTime);
    el.play().catch(() => {});
  };

  const seekRelative = (delta: number) => {
    const el = videoRef.current;
    if (!el) return;
    const dur = Number.isFinite(el.duration) ? el.duration : 9999;
    el.currentTime = Math.max(0, Math.min(dur, el.currentTime + delta));
    setCurrentTime(el.currentTime);
  };

  const toggleLike = (id: string) => {
    setPersisted((prev) => {
      const isLiked = prev.likedIds.includes(id);
      return {
        ...prev,
        likedIds: isLiked
          ? prev.likedIds.filter((x) => x !== id)
          : [...prev.likedIds, id],
        dislikedIds: prev.dislikedIds.filter((x) => x !== id),
      };
    });
  };

  const toggleDislike = (id: string) => {
    setPersisted((prev) => {
      const isDisliked = prev.dislikedIds.includes(id);
      return {
        ...prev,
        dislikedIds: isDisliked
          ? prev.dislikedIds.filter((x) => x !== id)
          : [...prev.dislikedIds, id],
        likedIds: prev.likedIds.filter((x) => x !== id),
      };
    });
  };

  const toggleSave = (id: string) => {
    setPersisted((prev) => {
      const isSaved = prev.savedIds.includes(id);
      return {
        ...prev,
        savedIds: isSaved
          ? prev.savedIds.filter((x) => x !== id)
          : [...prev.savedIds, id],
      };
    });
  };

  const toggleSubscribe = (channel: string) => {
    setPersisted((prev) => {
      const subbed = prev.subscribedChannels.includes(channel);
      return {
        ...prev,
        subscribedChannels: subbed
          ? prev.subscribedChannels.filter((x) => x !== channel)
          : [...prev.subscribedChannels, channel],
      };
    });
  };

  const handlePostComment = (videoId: string) => {
    const clean = commentDraft.trim();
    if (!clean) return;
    const newComment: ForgeTubeComment = {
      id: `cmt-${Date.now().toString(36)}`,
      author: 'Builder (You)',
      text: clean,
      timestamp: 'Just now',
      likes: 0,
    };
    setPersisted((prev) => ({
      ...prev,
      commentsByVideo: {
        ...prev.commentsByVideo,
        [videoId]: [newComment, ...(prev.commentsByVideo[videoId] ?? [])],
      },
    }));
    setCommentDraft('');
  };

  const handleDeleteCustomVideo = (video: ForgeTubeVideo) => {
    if (!video.isCustom) return;
    if (video.isObjectUrl) {
      URL.revokeObjectURL(video.src);
      sessionUrlsRef.current = sessionUrlsRef.current.filter(
        (u) => u !== video.src,
      );
      setSessionVideos((prev) => prev.filter((v) => v.id !== video.id));
    } else {
      setPersisted((prev) => ({
        ...prev,
        customUrlVideos: prev.customUrlVideos.filter((v) => v.id !== video.id),
      }));
    }
    if (activeVideoId === video.id) {
      setActiveVideoId(null);
    }
  };

  const resetAddForm = () => {
    setDraftTitle('');
    setDraftChannel('RigForge Creator');
    setDraftCategory('Custom');
    setDraftDescription('');
    setDraftUrl('');
    setDraftFile(null);
    setAddError(null);
  };

  const handleSubmitAddVideo = (e: React.FormEvent) => {
    e.preventDefault();
    setAddError(null);

    if (addMode === 'file') {
      if (!draftFile) {
        setAddError('Choose a video file (.mp4, .webm, or .mov) first.');
        return;
      }
      const objectUrl = URL.createObjectURL(draftFile);
      sessionUrlsRef.current.push(objectUrl);
      const fallbackTitle = draftFile.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
      const newVid: ForgeTubeVideo = {
        id: `custom-${Date.now().toString(36)}`,
        title: draftTitle.trim() || fallbackTitle || 'Uploaded RigForge Video',
        channel: draftChannel.trim() || 'RigForge Creator',
        channelHandle: `@${(draftChannel.trim() || 'Creator').replace(/\s+/g, '')}`,
        subscribers: '1',
        views: '1',
        uploadedAt: 'Just now',
        category: draftCategory,
        durationSec: 0,
        thumbSeekSec: 1.5,
        src: objectUrl,
        description:
          draftDescription.trim() ||
          'Uploaded directly from your local drive to ForgeTube.',
        chapters: [],
        likes: 0,
        isCustom: true,
        isObjectUrl: true,
      };
      setSessionVideos((prev) => [newVid, ...prev]);
      setAddModalOpen(false);
      resetAddForm();
      openVideo(newVid.id);
      return;
    }

    const cleanUrl = draftUrl.trim();
    if (!cleanUrl) {
      setAddError('Enter a direct .mp4 or .webm video URL.');
      return;
    }
    const safeUrl =
      cleanUrl.startsWith('https://') ||
      cleanUrl.startsWith('http://') ||
      cleanUrl.startsWith('/')
        ? cleanUrl
        : null;
    if (!safeUrl) {
      setAddError('URL must start with https://, http://, or /');
      return;
    }
    const newVid: ForgeTubeVideo = {
      id: `url-${Date.now().toString(36)}`,
      title: draftTitle.trim() || 'Custom Video Stream',
      channel: draftChannel.trim() || 'RigForge Creator',
      channelHandle: `@${(draftChannel.trim() || 'Creator').replace(/\s+/g, '')}`,
      subscribers: '1',
      views: '1',
      uploadedAt: 'Just now',
      category: draftCategory,
      durationSec: 0,
      thumbSeekSec: 1.5,
      src: safeUrl,
      description: draftDescription.trim() || 'Custom video added to ForgeTube.',
      chapters: [],
      likes: 0,
      isCustom: true,
      isObjectUrl: false,
    };
    setPersisted((prev) => ({
      ...prev,
      customUrlVideos: [newVid, ...prev.customUrlVideos],
    }));
    setAddModalOpen(false);
    resetAddForm();
    openVideo(newVid.id);
  };

  const activeChapterIndex = useMemo(() => {
    if (!activeVideo || activeVideo.chapters.length === 0) return -1;
    let idx = 0;
    for (let i = 0; i < activeVideo.chapters.length; i++) {
      if (currentTime >= activeVideo.chapters[i].time) {
        idx = i;
      }
    }
    return idx;
  }, [activeVideo, currentTime]);

  const categories: ForgeTubeCategory[] = [
    'All',
    'Hardware Guides',
    'Overclocking',
    'My Uploads',
    'Watch Later',
    'Liked',
  ];

  return (
    <div className="@container h-full w-full flex flex-col bg-[#0f0f0f] text-[#f1f1f1] select-text">
      {/* Top Bar */}
      <header className="px-3.5 py-2.5 bg-[#0f0f0f] border-b border-white/10 flex items-center justify-between gap-4 shrink-0">
        {/* Zone 1: Brand / Home */}
        <div className="flex items-center gap-2 shrink-0">
          {activeVideo && (
            <button
              type="button"
              onClick={() => setActiveVideoId(null)}
              title="Back to Home"
              aria-label="Back to Home"
              className="min-w-[36px] min-h-[36px] rounded-lg hover:bg-white/10 text-slate-200 flex items-center justify-center cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setActiveVideoId(null);
              setCategory('All');
              setSearchQuery('');
            }}
            className="flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
          >
            <span className="w-7 h-5 rounded-md bg-[#ff0033] flex items-center justify-center shadow-xs">
              <Play className="w-3.5 h-3.5 text-white fill-white ml-0.5" />
            </span>
            <span className="font-bold text-base tracking-tight text-white">
              ForgeTube
            </span>
          </button>
        </div>

        {/* Zone 2: Search Input */}
        <div className="flex-1 max-w-md min-w-0">
          <div className="flex items-center bg-[#181818] border border-white/12 focus-within:border-sky-500/70 rounded-full px-3 h-9">
            <Search className="w-4 h-4 text-slate-400 shrink-0 mr-2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (activeVideoId) setActiveVideoId(null);
              }}
              placeholder="Search ForgeTube..."
              className="flex-1 min-w-0 bg-transparent text-xs text-white placeholder:text-slate-400 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Zone 3: Add Video Primary Action */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              resetAddForm();
              setAddModalOpen(true);
            }}
            className="h-9 px-3.5 rounded-full bg-[#272727] hover:bg-[#383838] border border-white/10 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
          >
            <Plus className="w-4 h-4 text-rose-400" />
            <span className="hidden @sm:inline">Add Video</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      {!activeVideo ? (
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          {/* Interactive Category Filter Tabs */}
          <div className="px-3.5 py-2 border-b border-white/8 flex items-center gap-1.5 overflow-x-auto rig-scroll shrink-0 bg-[#0f0f0f]">
            <button
              type="button"
              onClick={() => setCategory('All')}
              className={`h-8 px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                category === 'All'
                  ? 'bg-[#f1f1f1] text-[#0f0f0f]'
                  : 'bg-[#222222] hover:bg-[#303030] text-slate-200'
              }`}
            >
              <Home className="w-3.5 h-3.5" />
              <span>All</span>
            </button>
            {categories
              .filter((c) => c !== 'All')
              .map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`h-8 px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    category === cat
                      ? 'bg-[#f1f1f1] text-[#0f0f0f]'
                      : 'bg-[#222222] hover:bg-[#303030] text-slate-200'
                  }`}
                >
                  {cat}
                </button>
              ))}
          </div>

          {/* Video Grid */}
          <div className="flex-1 min-h-0 overflow-y-auto rig-scroll p-4">
            {filteredVideos.length === 0 ? (
              <div className="h-full min-h-[200px] flex flex-col items-center justify-center text-center gap-3 px-4">
                <Film className="w-10 h-10 text-slate-500" />
                <div className="space-y-1">
                  <div className="text-sm font-semibold text-white">
                    No videos in {category === 'All' ? 'your feed' : category}
                  </div>
                  <p className="text-xs text-slate-400 max-w-sm">
                    {category === 'My Uploads'
                      ? 'Upload an MP4 or WebM video from your device or paste a direct video URL.'
                      : 'Try clearing your search or adding your own video to ForgeTube.'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {category !== 'All' && (
                    <button
                      type="button"
                      onClick={() => {
                        setCategory('All');
                        setSearchQuery('');
                      }}
                      className="px-3.5 py-2 rounded-lg bg-[#272727] hover:bg-[#383838] text-xs font-semibold text-white cursor-pointer"
                    >
                      Show All Videos
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      resetAddForm();
                      setAddModalOpen(true);
                    }}
                    className="px-3.5 py-2 rounded-lg bg-[#ff0033] hover:bg-rose-500 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Add Video</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 @md:grid-cols-2 @2xl:grid-cols-3 gap-4 max-w-6xl mx-auto">
                {filteredVideos.map((vid) => {
                  const dur = durations[vid.id] ?? vid.durationSec;
                  return (
                    <article
                      key={vid.id}
                      className="group flex flex-col gap-2.5 text-left"
                    >
                      <button
                        type="button"
                        onClick={() => openVideo(vid.id)}
                        className="relative w-full text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-400 rounded-xl"
                      >
                        <VideoPreviewThumb
                          video={vid}
                          durationSec={dur}
                          onDetectedDuration={handleDetectedDuration}
                        />
                        <div className="mt-2.5 flex items-start gap-2.5">
                          <ChannelAvatar name={vid.channel} />
                          <div className="flex-1 min-w-0 space-y-1">
                            <h3 className="text-sm font-semibold text-white leading-snug line-clamp-2 group-hover:text-rose-200 transition-colors">
                              {vid.title}
                            </h3>
                            <div className="text-xs text-slate-400 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                              <span className="text-slate-300 font-medium">
                                {vid.channel}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono-tabular">
                                {vid.views} views
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{vid.uploadedAt}</span>
                            </div>
                          </div>
                        </div>
                      </button>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Watch View */
        <div className="flex-1 min-h-0 overflow-y-auto rig-scroll p-3.5">
          <div
            className={`max-w-6xl mx-auto grid gap-4 ${
              theaterMode
                ? 'grid-cols-1'
                : 'grid-cols-1 @lg:grid-cols-[minmax(0,1fr)_270px]'
            }`}
          >
            {/* Primary Player & Details Column */}
            <div className="min-w-0 space-y-3">
              {/* Video Player Frame */}
              <div className="w-full aspect-video bg-black rounded-xl overflow-hidden border border-white/10">
                <video
                  ref={videoRef}
                  key={activeVideo.id}
                  src={activeVideo.src}
                  controls
                  autoPlay
                  playsInline
                  loop={loopVideo}
                  onLoadedMetadata={(e) => {
                    const el = e.currentTarget;
                    el.playbackRate = playbackRate;
                    if (Number.isFinite(el.duration) && el.duration > 0) {
                      handleDetectedDuration(activeVideo.id, el.duration);
                    }
                  }}
                  onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                  onEnded={() => {
                    if (!loopVideo && persisted.autoplayNext && upNextVideos.length > 0) {
                      openVideo(upNextVideos[0].id);
                    }
                  }}
                  className="w-full h-full object-contain bg-black"
                />
              </div>

              {/* Quick Player Controls Row */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-white/10 text-xs">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => seekRelative(-10)}
                    className="h-8 px-2.5 rounded-lg bg-[#1c1c1c] hover:bg-[#2a2a2a] text-slate-200 flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span className="font-mono-tabular">-10s</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => seekRelative(10)}
                    className="h-8 px-2.5 rounded-lg bg-[#1c1c1c] hover:bg-[#2a2a2a] text-slate-200 flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                    <span className="font-mono-tabular">+10s</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLoopVideo((l) => !l)}
                    className={`h-8 px-2.5 rounded-lg flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                      loopVideo
                        ? 'bg-rose-600/30 text-rose-200 border border-rose-500/50'
                        : 'bg-[#1c1c1c] hover:bg-[#2a2a2a] text-slate-300'
                    }`}
                  >
                    <Repeat className="w-3.5 h-3.5" />
                    <span>Loop</span>
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-slate-400 hidden @sm:inline">Speed</span>
                  {[0.75, 1, 1.25, 1.5, 2].map((rate) => (
                    <button
                      key={rate}
                      type="button"
                      onClick={() => setPlaybackRate(rate)}
                      className={`h-8 px-2 rounded-lg font-mono-tabular cursor-pointer ${
                        playbackRate === rate
                          ? 'bg-[#f1f1f1] text-[#0f0f0f] font-bold'
                          : 'bg-[#1c1c1c] hover:bg-[#2a2a2a] text-slate-300'
                      }`}
                    >
                      {rate}x
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setTheaterMode((t) => !t)}
                    className={`hidden @lg:inline-flex h-8 px-2.5 rounded-lg items-center cursor-pointer whitespace-nowrap ${
                      theaterMode
                        ? 'bg-sky-500/25 text-sky-200 border border-sky-400/40'
                        : 'bg-[#1c1c1c] hover:bg-[#2a2a2a] text-slate-300'
                    }`}
                  >
                    {theaterMode ? 'Default View' : 'Theater'}
                  </button>
                </div>
              </div>

              {/* Title & Channel Engagement Row */}
              <div className="space-y-2.5">
                <h2 className="text-base @md:text-lg font-bold text-white leading-snug">
                  {activeVideo.title}
                </h2>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  {/* Channel & Subscribe */}
                  <div className="flex items-center gap-2.5">
                    <ChannelAvatar name={activeVideo.channel} />
                    <div>
                      <div className="text-sm font-semibold text-white">
                        {activeVideo.channel}
                      </div>
                      <div className="text-xs text-slate-400 font-mono-tabular">
                        {activeVideo.subscribers} subscribers ·{' '}
                        {activeVideo.channelHandle}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleSubscribe(activeVideo.channel)}
                      className={`ml-1 h-9 px-3.5 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                        persisted.subscribedChannels.includes(activeVideo.channel)
                          ? 'bg-[#272727] hover:bg-[#353535] text-slate-200'
                          : 'bg-[#f1f1f1] hover:bg-white text-[#0f0f0f]'
                      }`}
                    >
                      {persisted.subscribedChannels.includes(
                        activeVideo.channel,
                      ) ? (
                        <>
                          <UserCheck className="w-3.5 h-3.5" />
                          <span>Subscribed</span>
                        </>
                      ) : (
                        <>
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>Subscribe</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Like / Dislike / Save / Share / Delete */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <div className="flex items-center bg-[#222222] rounded-full overflow-hidden">
                      <button
                        type="button"
                        onClick={() => toggleLike(activeVideo.id)}
                        className={`h-9 px-3 flex items-center gap-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                          persisted.likedIds.includes(activeVideo.id)
                            ? 'bg-white/15 text-rose-400'
                            : 'hover:bg-white/10 text-slate-200'
                        }`}
                      >
                        <ThumbsUp className="w-3.5 h-3.5" />
                        <span className="font-mono-tabular">
                          {formatCompactCount(
                            activeVideo.likes +
                              (persisted.likedIds.includes(activeVideo.id)
                                ? 1
                                : 0),
                          )}
                        </span>
                      </button>
                      <div className="w-px h-5 bg-white/12" />
                      <button
                        type="button"
                        onClick={() => toggleDislike(activeVideo.id)}
                        aria-label="Dislike"
                        className={`h-9 px-3 flex items-center cursor-pointer transition-colors ${
                          persisted.dislikedIds.includes(activeVideo.id)
                            ? 'bg-white/15 text-sky-400'
                            : 'hover:bg-white/10 text-slate-300'
                        }`}
                      >
                        <ThumbsDown className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleSave(activeVideo.id)}
                      className={`h-9 px-3 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                        persisted.savedIds.includes(activeVideo.id)
                          ? 'bg-sky-500/20 text-sky-300 border border-sky-400/40'
                          : 'bg-[#222222] hover:bg-[#303030] text-slate-200'
                      }`}
                    >
                      <Bookmark className="w-3.5 h-3.5" />
                      <span>
                        {persisted.savedIds.includes(activeVideo.id)
                          ? 'Saved'
                          : 'Save'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShareCopied(true);
                        navigator.clipboard?.writeText(
                          `forgetube://watch?v=${activeVideo.id}`,
                        ).catch(() => {});
                        window.setTimeout(() => setShareCopied(false), 1800);
                      }}
                      className="h-9 px-3 rounded-full bg-[#222222] hover:bg-[#303030] text-xs font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      {shareCopied ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Link Copied</span>
                        </>
                      ) : (
                        <>
                          <Share2 className="w-3.5 h-3.5" />
                          <span>Share</span>
                        </>
                      )}
                    </button>

                    {activeVideo.isCustom && (
                      <button
                        type="button"
                        onClick={() => handleDeleteCustomVideo(activeVideo)}
                        className="h-9 px-3 rounded-full bg-rose-500/20 hover:bg-rose-500/35 text-xs font-semibold text-rose-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Description & Interactive Chapters */}
              <div className="p-3 bg-[#1a1a1a] border border-white/8 rounded-xl space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center gap-2 font-semibold text-slate-200">
                  <span className="font-mono-tabular">
                    {activeVideo.views} views
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{activeVideo.uploadedAt}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-slate-400">{activeVideo.category}</span>
                </div>

                <p
                  className={`text-slate-300 leading-relaxed ${
                    descriptionExpanded ? '' : 'line-clamp-2'
                  }`}
                >
                  {activeVideo.description}
                </p>

                {activeVideo.chapters.length > 0 && (
                  <div className="pt-1 space-y-1.5">
                    <div className="text-[11px] font-semibold text-slate-400">
                      Chapters
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {activeVideo.chapters.map((ch, idx) => (
                        <button
                          key={ch.time}
                          type="button"
                          onClick={() => seekTo(ch.time)}
                          className={`px-2.5 py-1.5 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer transition-colors ${
                            idx === activeChapterIndex
                              ? 'bg-rose-600/30 border border-rose-400/50 text-white font-semibold'
                              : 'bg-[#262626] hover:bg-[#333333] text-slate-300'
                          }`}
                        >
                          <span className="font-mono-tabular text-sky-400 font-semibold">
                            {formatDuration(ch.time)}
                          </span>
                          <span>{ch.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setDescriptionExpanded((e) => !e)}
                  className="text-xs font-semibold text-white hover:text-slate-300 cursor-pointer"
                >
                  {descriptionExpanded ? 'Show less' : 'Show more'}
                </button>
              </div>

              {/* Comments Section */}
              <div className="space-y-3 pt-1">
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <MessageSquare className="w-4 h-4 text-slate-400" />
                  <span className="font-mono-tabular">
                    {(persisted.commentsByVideo[activeVideo.id] ?? []).length}{' '}
                    Comments
                  </span>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handlePostComment(activeVideo.id);
                  }}
                  className="flex items-center gap-2"
                >
                  <ChannelAvatar name="Builder" size="sm" />
                  <input
                    type="text"
                    value={commentDraft}
                    onChange={(e) => setCommentDraft(e.target.value)}
                    placeholder="Add a comment..."
                    className="flex-1 min-w-0 bg-transparent border-b border-white/20 focus:border-white py-1.5 text-xs text-white placeholder:text-slate-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!commentDraft.trim()}
                    className="h-8 px-3 rounded-full bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-slate-950 font-semibold text-xs cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Comment
                  </button>
                </form>

                <div className="space-y-3">
                  {(persisted.commentsByVideo[activeVideo.id] ?? []).map(
                    (cmt) => (
                      <div key={cmt.id} className="flex items-start gap-2.5 text-xs">
                        <ChannelAvatar name={cmt.author} size="sm" />
                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="flex items-center gap-2 text-[11px]">
                            <span className="font-semibold text-white">
                              @{cmt.author}
                            </span>
                            <span className="text-slate-400">
                              {cmt.timestamp}
                            </span>
                          </div>
                          <p className="text-slate-200 leading-relaxed">
                            {cmt.text}
                          </p>
                          <div className="flex items-center gap-1 text-[11px] text-slate-400 font-mono-tabular">
                            <Heart className="w-3 h-3" />
                            <span>{cmt.likes}</span>
                          </div>
                        </div>
                      </div>
                    ),
                  )}
                </div>
              </div>
            </div>

            {/* Up Next Sidebar */}
            <aside className="space-y-3">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
                <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                  <ListVideo className="w-4 h-4 text-rose-400" />
                  <span>Up Next</span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setPersisted((p) => ({
                      ...p,
                      autoplayNext: !p.autoplayNext,
                    }))
                  }
                  className={`px-2 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                    persisted.autoplayNext
                      ? 'bg-sky-500/20 text-sky-300 border border-sky-400/40'
                      : 'bg-[#222222] text-slate-400'
                  }`}
                >
                  Autoplay {persisted.autoplayNext ? 'On' : 'Off'}
                </button>
              </div>

              {upNextVideos.length === 0 ? (
                <div className="p-3 bg-[#181818] border border-white/8 rounded-xl text-xs text-slate-400 space-y-2">
                  <p>No other videos in queue yet.</p>
                  <button
                    type="button"
                    onClick={() => {
                      resetAddForm();
                      setAddModalOpen(true);
                    }}
                    className="w-full py-2 rounded-lg bg-[#272727] hover:bg-[#343434] text-white font-semibold cursor-pointer"
                  >
                    + Add Another Video
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {upNextVideos.map((vid) => (
                    <button
                      key={vid.id}
                      type="button"
                      onClick={() => openVideo(vid.id)}
                      className="w-full flex items-start gap-2.5 p-1.5 rounded-xl hover:bg-white/8 text-left cursor-pointer transition-colors"
                    >
                      <VideoPreviewThumb
                        video={vid}
                        durationSec={durations[vid.id] ?? vid.durationSec}
                        onDetectedDuration={handleDetectedDuration}
                        compact
                      />
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="text-xs font-semibold text-white line-clamp-2 leading-snug">
                          {vid.title}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {vid.channel}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono-tabular">
                          {vid.views} views · {vid.uploadedAt}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </aside>
          </div>
        </div>
      )}

      {/* Add Video Modal */}
      {addModalOpen && (
        <div className="absolute inset-0 z-50 bg-black/75 flex items-center justify-center p-3">
          <div className="w-full max-w-md bg-[#181818] border border-white/15 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-full">
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-sm text-white">
                <Upload className="w-4 h-4 text-rose-400" />
                <span>Add Video to ForgeTube</span>
              </div>
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                aria-label="Close"
                className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleSubmitAddVideo}
              className="p-4 space-y-3 overflow-y-auto rig-scroll text-xs"
            >
              {/* Source Switcher */}
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#101010] rounded-xl border border-white/8">
                <button
                  type="button"
                  onClick={() => {
                    setAddMode('file');
                    setAddError(null);
                  }}
                  className={`py-2 rounded-lg font-semibold cursor-pointer transition-colors ${
                    addMode === 'file'
                      ? 'bg-[#2a2a2a] text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Upload Video File
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAddMode('url');
                    setAddError(null);
                  }}
                  className={`py-2 rounded-lg font-semibold cursor-pointer transition-colors ${
                    addMode === 'url'
                      ? 'bg-[#2a2a2a] text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Direct Video URL
                </button>
              </div>

              {addMode === 'file' ? (
                <label className="block p-4 border border-dashed border-white/25 hover:border-rose-400/70 rounded-xl bg-[#111111] text-center cursor-pointer space-y-1.5">
                  <Upload className="w-5 h-5 text-rose-400 mx-auto" />
                  <div className="font-semibold text-white">
                    {draftFile
                      ? draftFile.name
                      : 'Click to select MP4, WebM, or MOV'}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Plays locally in Pane OS during this session
                  </div>
                  <input
                    type="file"
                    accept="video/mp4,video/webm,video/ogg,video/quicktime,video/*"
                    onChange={(e) => {
                      const f = e.target.files?.[0] ?? null;
                      setDraftFile(f);
                      if (f && !draftTitle.trim()) {
                        setDraftTitle(
                          f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '),
                        );
                      }
                    }}
                    className="sr-only"
                  />
                </label>
              ) : (
                <div className="space-y-1">
                  <label className="font-semibold text-slate-300 block">
                    Video URL (.mp4 / .webm)
                  </label>
                  <input
                    type="url"
                    value={draftUrl}
                    onChange={(e) => setDraftUrl(e.target.value)}
                    placeholder="https://example.com/video.mp4"
                    className="w-full px-3 py-2 rounded-lg bg-[#101010] border border-white/15 text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                  />
                </div>
              )}

              <div className="space-y-1">
                <label className="font-semibold text-slate-300 block">
                  Video Title
                </label>
                <input
                  type="text"
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  placeholder="My Custom PC Build Timelapse"
                  className="w-full px-3 py-2 rounded-lg bg-[#101010] border border-white/15 text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="font-semibold text-slate-300 block">
                    Channel Name
                  </label>
                  <input
                    type="text"
                    value={draftChannel}
                    onChange={(e) => setDraftChannel(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#101010] border border-white/15 text-white focus:outline-none focus:border-sky-400"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-slate-300 block">
                    Category
                  </label>
                  <select
                    value={draftCategory}
                    onChange={(e) =>
                      setDraftCategory(
                        e.target.value as
                          | 'Custom'
                          | 'Hardware Guides'
                          | 'Overclocking',
                      )
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#101010] border border-white/15 text-white focus:outline-none focus:border-sky-400"
                  >
                    <option value="Custom">Custom</option>
                    <option value="Hardware Guides">Hardware Guides</option>
                    <option value="Overclocking">Overclocking</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-300 block">
                  Description (Optional)
                </label>
                <textarea
                  rows={2}
                  value={draftDescription}
                  onChange={(e) => setDraftDescription(e.target.value)}
                  placeholder="Tell viewers what this video covers..."
                  className="w-full px-3 py-2 rounded-lg bg-[#101010] border border-white/15 text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400 resize-none"
                />
              </div>

              {addError && (
                <div className="p-2.5 rounded-lg bg-rose-500/20 border border-rose-400/40 text-rose-200">
                  {addError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setAddModalOpen(false)}
                  className="px-4 py-2 rounded-lg bg-[#272727] hover:bg-[#353535] text-slate-200 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#ff0033] hover:bg-rose-500 text-white font-semibold cursor-pointer"
                >
                  Publish to ForgeTube
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
