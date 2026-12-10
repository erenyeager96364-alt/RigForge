import {
  Activity,
  CheckCircle2,
  Coins,
  Cpu,
  Download,
  Droplet,
  Fan,
  Flame,
  Folder,
  Footprints,
  Gamepad2,
  Gauge,
  Globe,
  HardDrive,
  Layers,
  Monitor,
  Package,
  Palette,
  Power,
  Settings,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Sliders,
  Smartphone,
  Star,
  TrendingUp,
  Trophy,
  Wifi,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { ACHIEVEMENTS } from '../../data/achievements';

interface AchievementsModalProps {
  isOpen: boolean;
  onClose: () => void;
  unlockedIds: string[];
  progressMap?: Record<string, { current: number; target: number }>;
  embedded?: boolean;
}

function AchievementIcon({
  iconName,
  className = 'w-5 h-5',
}: {
  iconName: string;
  className?: string;
}) {
  switch (iconName) {
    case 'Power':
      return <Power className={className} />;
    case 'ShieldAlert':
      return <ShieldAlert className={className} />;
    case 'Wrench':
      return <Wrench className={className} />;
    case 'CheckCircle2':
      return <CheckCircle2 className={className} />;
    case 'ShieldCheck':
      return <ShieldCheck className={className} />;
    case 'Cpu':
      return <Cpu className={className} />;
    case 'Flame':
      return <Flame className={className} />;
    case 'Coins':
      return <Coins className={className} />;
    case 'Wifi':
      return <Wifi className={className} />;
    case 'Gauge':
      return <Gauge className={className} />;
    case 'Gamepad2':
      return <Gamepad2 className={className} />;
    case 'ShoppingBag':
      return <ShoppingBag className={className} />;
    case 'Package':
      return <Package className={className} />;
    case 'Monitor':
      return <Monitor className={className} />;
    case 'Zap':
      return <Zap className={className} />;
    case 'Palette':
      return <Palette className={className} />;
    case 'Fan':
      return <Fan className={className} />;
    case 'Layers':
      return <Layers className={className} />;
    case 'HardDrive':
      return <HardDrive className={className} />;
    case 'Activity':
      return <Activity className={className} />;
    case 'Droplet':
      return <Droplet className={className} />;
    case 'Download':
      return <Download className={className} />;
    case 'Folder':
      return <Folder className={className} />;
    case 'Sliders':
      return <Sliders className={className} />;
    case 'Settings':
      return <Settings className={className} />;
    case 'TrendingUp':
      return <TrendingUp className={className} />;
    case 'Footprints':
      return <Footprints className={className} />;
    case 'Smartphone':
      return <Smartphone className={className} />;
    case 'CreditCard':
      return <Coins className={className} />;
    case 'Star':
      return <Star className={className} />;
    case 'Globe':
      return <Globe className={className} />;
    default:
      return <Trophy className={className} />;
  }
}

export function AchievementsModal({
  isOpen,
  onClose,
  unlockedIds,
  progressMap,
  embedded = false,
}: AchievementsModalProps) {
  const [filterCat, setFilterCat] = useState<string>('all');

  const filtered = useMemo(() => {
    if (filterCat === 'all') return ACHIEVEMENTS;
    return ACHIEVEMENTS.filter((a) => a.category === filterCat);
  }, [filterCat]);

  const unlockedSet = useMemo(() => new Set(unlockedIds), [unlockedIds]);
  const unlockedCount = unlockedSet.size;
  const totalCount = ACHIEVEMENTS.length;
  const pct = Math.round((unlockedCount / totalCount) * 100);

  if (!isOpen) return null;

  const content = (
    <div
      className={
        embedded
          ? 'w-full h-full bg-[#121622] overflow-hidden flex flex-col'
          : 'w-full max-w-2xl bg-[#121622] border border-amber-400/35 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]'
      }
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between bg-[#0e131d] shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-400 shrink-0">
            <Trophy className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="font-bold text-sm text-white truncate">
              RigForge Achievements
            </div>
            <div className="text-[11px] text-slate-400 font-mono-tabular">
              {unlockedCount} / {totalCount} Unlocked ({pct}%)
            </div>
          </div>
        </div>
        {!embedded && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-2 rounded-xl hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Overall Progress Bar */}
      <div className="px-4 py-2.5 bg-[#0a0e17] border-b border-white/10 shrink-0 space-y-1.5">
        <div className="flex justify-between text-[11px] text-slate-300 font-mono-tabular">
          <span>Overall Completion</span>
          <span className="text-amber-300 font-bold">{pct}%</span>
        </div>
        <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-amber-500 to-yellow-400 transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Category Filters */}
      <div className="px-4 py-2 bg-[#121622] border-b border-white/8 flex items-center gap-1.5 overflow-x-auto rig-scroll shrink-0 text-xs">
        {[
          { id: 'all', label: 'All' },
          { id: 'building', label: 'Building' },
          { id: 'unboxing', label: 'Unboxing' },
          { id: 'internet', label: 'Internet' },
          { id: 'overclocking', label: 'OC' },
          { id: 'crashes', label: 'Crashes' },
          { id: 'jobs', label: 'Jobs' },
          { id: 'mining', label: 'Mining' },
          { id: 'games', label: 'Games' },
        ].map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setFilterCat(cat.id)}
            className={`px-2.5 py-1.5 rounded-lg font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              filterCat === cat.id
                ? 'bg-amber-500 text-slate-950 font-bold shadow-sm'
                : 'bg-[#1b2230] text-slate-300 hover:bg-[#252f44]'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Achievements List with Progress Bars */}
      <div className="flex-1 min-h-0 overflow-y-auto rig-scroll p-3.5 space-y-2">
        {filtered.map((ach) => {
          const unlocked = unlockedSet.has(ach.id);
          const customProg = progressMap?.[ach.id];
          const target = customProg?.target ?? 1;
          const current = unlocked
            ? target
            : Math.min(target, Math.max(0, customProg?.current ?? 0));
          const itemPct = Math.round((current / Math.max(1, target)) * 100);

          return (
            <div
              key={ach.id}
              className={`p-3 rounded-xl border flex items-start gap-3 transition-colors ${
                unlocked
                  ? 'bg-[#182236] border-amber-400/35 text-white shadow-md'
                  : 'bg-[#0f1420]/70 border-white/8 text-slate-400'
              }`}
            >
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                  unlocked
                    ? 'bg-amber-500/25 text-amber-300 border border-amber-400/50'
                    : 'bg-slate-800 text-slate-500'
                }`}
              >
                <AchievementIcon iconName={ach.iconName} className="w-5 h-5" />
              </div>

              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`font-bold text-xs sm:text-sm truncate ${
                      unlocked ? 'text-white' : 'text-slate-300'
                    }`}
                  >
                    {ach.title}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[11px] font-mono-tabular text-amber-300">
                      +${ach.rewardCash} Career
                    </span>
                    {unlocked && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    )}
                  </div>
                </div>

                <div className="text-[11px] text-slate-400 leading-snug">
                  {ach.description}
                </div>

                <div className="pt-0.5 flex items-center gap-2">
                  <div className="flex-1 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${
                        unlocked ? 'bg-emerald-400' : 'bg-sky-400'
                      }`}
                      style={{ width: `${itemPct}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-mono-tabular text-slate-400 shrink-0">
                    {current}/{target}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  if (embedded) return content;

  return (
    <div className="absolute inset-0 z-50 bg-black/75 flex items-center justify-center p-3 select-none">
      {content}
    </div>
  );
}
