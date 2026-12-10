import {
  Bell,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Coins,
  CreditCard,
  Image as ImageIcon,
  Layers,
  MessageSquare,
  Minimize2,
  Package,
  PenTool,
  RotateCcw,
  Send,
  Settings,
  ShoppingBag,
  Smartphone,
  Star,
  TrendingUp,
  Volume2,
  VolumeX,
  Wifi,
  X,
  Trophy,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { soundEngine } from '../../audio/synth';
import { HARDWARE_CATALOG, ISP_PLANS } from '../../data/catalog';
import { AchievementsModal } from './AchievementsModal';
import {
  PHONE_FINISHES,
  PhoneFinishId,
} from '../../three/phoneModel';
import {
  PhoneCameraPreset,
  PhoneStageEngine,
} from '../../three/phoneStageEngine';
import {
  AnyHardwarePart,
  ClientContract,
  InstalledBuild,
  IspPlanId,
  SystemSoftwareState,
} from '../../types/hardware';

export type PhoneAppId =
  | 'messages'
  | 'shop'
  | 'bank'
  | 'btc'
  | 'camera'
  | 'gallery'
  | 'clock'
  | 'settings'
  | 'achievements';

export type PhoneWallpaperId =
  | 's26-violet'
  | 's26-obsidian'
  | 'obsidian'
  | 'cyber-grid'
  | 'sunset'
  | 'emerald';

export interface PhonePhoto {
  id: string;
  dataUrl: string;
  caption: string;
  timestamp: string;
}

export interface SmartphoneState {
  wallpaper: PhoneWallpaperId;
  finish?: PhoneFinishId;
  ringtone: 'classic' | 'synth' | 'marimba';
  joystickSize: number; // 80, 112, 140
  soundEnabled: boolean;
  cash: number;
  btcBalance: number;
  btcPrice: number;
  btcHistory: number[];
  billsDue: number;
  miningActive: boolean;
  photos: PhonePhoto[];
  messages: {
    id: string;
    sender: string;
    preview: string;
    timestamp: string;
    unread: boolean;
    contractId?: string;
  }[];
  deliveries: {
    id: string;
    partName: string;
    etaSec: number;
    delivered: boolean;
  }[];
  paymentHistory: {
    id: string;
    label: string;
    amount: number;
    type: 'income' | 'expense';
    date: string;
  }[];
}

interface SmartphoneModalProps {
  isOpen: boolean;
  onClose: () => void;
  phoneState: SmartphoneState;
  onUpdatePhoneState: (
    updater: (prev: SmartphoneState) => SmartphoneState,
  ) => void;
  build: InstalledBuild;
  software: SystemSoftwareState;
  activeContract: ClientContract | null;
  careerEarnings: number;
  onOrderDelivery: (parts: AnyHardwarePart[]) => void;
  onTakeSnapshot?: () => string;
  onSendPhotoToCustomer?: (photoId: string, contractId: string) => void;
  onSkipDay?: () => void;
  currentDay: number;
  currentTimeStr: string;
  ispPlan?: IspPlanId;
  unlockedAchievements: string[];
  achievementProgress?: Record<string, { current: number; target: number }>;
  onUnlockAchievement?: (id: string) => void;
}

const USED_PARTS_MARKET: {
  id: string;
  catalogId: string;
  name: string;
  condition: string;
  healthPct: number;
  originalPrice: number;
  usedPrice: number;
  faultChance: number;
}[] = [
  {
    id: 'used-gpu-4060',
    catalogId: 'gpu-4060',
    name: 'RTX 4060 Dual (Open Box)',
    condition: 'Refurbished · 84% Health',
    healthPct: 84,
    originalPrice: 299,
    usedPrice: 179,
    faultChance: 0.05,
  },
  {
    id: 'used-cpu-7600x',
    catalogId: 'cpu-7600x',
    name: 'Ryzen 5 7600X (Lightly Used)',
    condition: 'Open Box · 94% Health',
    healthPct: 94,
    originalPrice: 219,
    usedPrice: 145,
    faultChance: 0,
  },
  {
    id: 'used-mobo-b650',
    catalogId: 'mobo-b650',
    name: 'B650 Pro Studio (Tested)',
    condition: 'Used · 88% Health',
    healthPct: 88,
    originalPrice: 195,
    usedPrice: 125,
    faultChance: 0.08,
  },
  {
    id: 'used-ram-32',
    catalogId: 'ram-32',
    name: 'Trident Z5 32GB RGB (Used)',
    condition: 'Like New · 96% Health',
    healthPct: 96,
    originalPrice: 118,
    usedPrice: 79,
    faultChance: 0,
  },
  {
    id: 'used-ssd-2tb',
    catalogId: 'ssd-2tb',
    name: 'Samsung 990 Pro 2TB (Used)',
    condition: 'Tested · 82% Health',
    healthPct: 82,
    originalPrice: 179,
    usedPrice: 109,
    faultChance: 0.12,
  },
  {
    id: 'used-psu-850',
    catalogId: 'psu-850',
    name: 'Focus GX-850 Gold (Used)',
    condition: 'Working Pull · 79% Health',
    healthPct: 79,
    originalPrice: 139,
    usedPrice: 85,
    faultChance: 0.04,
  },
];

const CUSTOMER_REVIEWS = [
  {
    id: 'rev-1',
    author: 'Maya Chen',
    rating: 5,
    job: 'Competitive Esports Rig',
    comment:
      'RigForge built me an absolute monster. Rock solid 144 FPS in every tournament match with zero drops!',
    reward: '$250',
  },
  {
    id: 'rev-2',
    author: 'Studio Kestrel',
    rating: 5,
    job: '3D & Video Edit Workstation',
    comment:
      'Render times were cut in half. The 32GB dual-channel memory and Gen4 storage setup is flawless.',
    reward: '$450',
  },
  {
    id: 'rev-3',
    author: 'Elena Vance',
    rating: 5,
    job: 'Fresh OS Workstation',
    comment:
      'Clean Pane OS installation with all drivers pre-configured. Very professional workshop service!',
    reward: '$320',
  },
];

export function SmartphoneModal({
  isOpen,
  onClose,
  phoneState,
  onUpdatePhoneState,
  build,
  activeContract,
  careerEarnings,
  onOrderDelivery,
  onTakeSnapshot,
  onSendPhotoToCustomer,
  onSkipDay,
  currentDay,
  currentTimeStr,
  ispPlan = 'fast',
  unlockedAchievements,
  achievementProgress,
  onUnlockAchievement,
}: SmartphoneModalProps) {
  const [activeApp, setActiveApp] = useState<PhoneAppId | null>(null);
  const [messagesTab, setMessagesTab] = useState<'orders' | 'reviews'>('orders');
  const [msgReply, setMsgReply] = useState('');
  const [replyStatus, setReplyStatus] = useState<string | null>(null);
  const [shopTab, setShopTab] = useState<'new' | 'used' | 'tracking'>('new');
  const [shopCategory, setShopCategory] = useState<
    'all' | 'router' | 'core' | 'peripherals'
  >('all');
  const [selectedPhoto, setSelectedPhoto] = useState<PhonePhoto | null>(null);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [snapshotFlash, setSnapshotFlash] = useState(false);

  // 3D Stage State
  const stageMountRef = useRef<HTMLDivElement | null>(null);
  const stageEngineRef = useRef<PhoneStageEngine | null>(null);
  const [portalEl, setPortalEl] = useState<HTMLDivElement | null>(null);
  const [cameraPreset, setCameraPreset] = useState<PhoneCameraPreset>('front');
  const [sPenEjected, setSPenEjected] = useState(false);
  const [liveScreen, setLiveScreen] = useState(true);
  const [flat2dMode, setFlat2dMode] = useState(false);
  const [controlsCollapsed, setControlsCollapsed] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  const activeFinish: PhoneFinishId = phoneState.finish ?? 'violet';

  // Initialize dedicated Three.js + CSS3D S26 Ultra studio stage when open & in 3D mode
  useEffect(() => {
    if (!isOpen || flat2dMode) {
      setPortalEl(null);
      return;
    }
    const mountEl = stageMountRef.current;
    if (!mountEl) return;

    const engine = new PhoneStageEngine(mountEl, activeFinish, setContextLost);
    stageEngineRef.current = engine;
    setPortalEl(engine.getPortalElement());
    engine.setSPenEjected(sPenEjected);
    engine.setLiveScreenEnabled(liveScreen);

    return () => {
      setPortalEl(null);
      engine.dispose();
      stageEngineRef.current = null;
    };
    // Mount lifecycle intentionally keyed only by isOpen and flat2dMode
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, flat2dMode]);

  useEffect(() => {
    stageEngineRef.current?.setFinish(activeFinish);
  }, [activeFinish]);

  useEffect(() => {
    stageEngineRef.current?.setSPenEjected(sPenEjected);
  }, [sPenEjected]);

  useEffect(() => {
    stageEngineRef.current?.setLiveScreenEnabled(liveScreen);
  }, [liveScreen]);

  // Compute current mining telemetry
  const gpu = build.gpu?.slot === 'gpu' ? build.gpu : undefined;
  const hashRateMh = gpu
    ? gpu.id.includes('5090')
      ? 135
      : gpu.id.includes('4090')
      ? 110
      : gpu.id.includes('7800xt')
      ? 68
      : 32
    : 3.5;

  const notifications = useMemo(() => {
    const list = [
      {
        id: 'n1',
        title: 'New Client Job Order',
        body: activeContract
          ? `${activeContract.clientName}: "${activeContract.title}" — Reward $${activeContract.reward}`
          : 'Check job board for new contracts.',
        time: '5m ago',
        unread: Boolean(activeContract),
      },
      {
        id: 'n2',
        title: 'Weekly Electricity Bill',
        body:
          phoneState.billsDue > 0
            ? `Power utility charge: $${phoneState.billsDue} due this cycle.`
            : 'All utility invoices are settled.',
        time: '1h ago',
        unread: phoneState.billsDue > 0,
      },
    ];
    if (phoneState.deliveries.length > 0) {
      list.push({
        id: 'n3',
        title: 'Parts Shop Delivery',
        body: `${phoneState.deliveries[0].partName} delivered to workshop door!`,
        time: 'Just now',
        unread: true,
      });
    }
    return list;
  }, [activeContract, phoneState.billsDue, phoneState.deliveries]);

  if (!isOpen) return null;

  const takePhoto = () => {
    soundEngine.playClick();
    setSnapshotFlash(true);
    setTimeout(() => setSnapshotFlash(false), 300);

    const dataUrl = onTakeSnapshot ? onTakeSnapshot() : '';
    const newPhoto: PhonePhoto = {
      id: `photo-${Date.now()}`,
      dataUrl:
        dataUrl ||
        'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" fill="%23111"><rect width="400" height="300" fill="%231e293b"/><text x="200" y="150" fill="%2338bdf8" font-size="20" text-anchor="middle">RigForge Build Snapshot</text></svg>',
      caption: `Workshop Build #${currentDay} (${build.gpu?.name ?? 'Desk'})`,
      timestamp: `${currentTimeStr} · Day ${currentDay}`,
    };
    onUpdatePhoneState((prev) => ({
      ...prev,
      photos: [newPhoto, ...prev.photos],
    }));
  };

  const handleSendPhoto = (photo: PhonePhoto) => {
    if (!activeContract) return;
    soundEngine.playSell();
    onSendPhotoToCustomer?.(photo.id, activeContract.id);
    setSelectedPhoto(null);
  };

  const handleOrderUsedPart = (usedItem: (typeof USED_PARTS_MARKET)[0]) => {
    if (phoneState.cash < usedItem.usedPrice) {
      soundEngine.playError();
      return;
    }
    soundEngine.playDoorbell();
    onUnlockAchievement?.('shopaholic');
    const catalogPart = HARDWARE_CATALOG.find((p) => p.id === usedItem.catalogId);
    if (catalogPart) {
      onOrderDelivery([catalogPart]);
    }
    onUpdatePhoneState((prev) => ({
      ...prev,
      cash: prev.cash - usedItem.usedPrice,
      deliveries: [
        {
          id: `del-${Date.now()}`,
          partName: usedItem.name,
          etaSec: 4,
          delivered: false,
        },
        ...prev.deliveries,
      ],
      paymentHistory: [
        {
          id: `tx-${Date.now()}`,
          label: `Parts Shop (Used: ${usedItem.name})`,
          amount: usedItem.usedPrice,
          type: 'expense',
          date: `Day ${currentDay}`,
        },
        ...prev.paymentHistory,
      ],
    }));
  };

  const handleOrderNewPart = (part: AnyHardwarePart) => {
    if (phoneState.cash < part.price) {
      soundEngine.playError();
      return;
    }
    soundEngine.playDoorbell();
    onUnlockAchievement?.('shopaholic');
    onOrderDelivery([part]);
    onUpdatePhoneState((prev) => ({
      ...prev,
      cash: prev.cash - part.price,
      deliveries: [
        {
          id: `del-${Date.now()}`,
          partName: part.name,
          etaSec: 4,
          delivered: false,
        },
        ...prev.deliveries,
      ],
      paymentHistory: [
        {
          id: `tx-${Date.now()}`,
          label: `Parts Shop: ${part.name}`,
          amount: part.price,
          type: 'expense',
          date: `Day ${currentDay}`,
        },
        ...prev.paymentHistory,
      ],
    }));
  };

  const handlePayBill = () => {
    if (phoneState.cash < phoneState.billsDue || phoneState.billsDue <= 0) {
      soundEngine.playError();
      return;
    }
    const billAmt = phoneState.billsDue;
    soundEngine.playSell();
    onUnlockAchievement?.('utility_payer');
    onUpdatePhoneState((prev) => ({
      ...prev,
      cash: prev.cash - billAmt,
      billsDue: 0,
      paymentHistory: [
        {
          id: `tx-${Date.now()}`,
          label: `Weekly Power & Internet Bill (Paid)`,
          amount: billAmt,
          type: 'expense',
          date: `Day ${currentDay}`,
        },
        ...prev.paymentHistory,
      ],
    }));
  };

  const handleSellBtc = () => {
    if (phoneState.btcBalance < 0.0005) {
      soundEngine.playError();
      return;
    }
    const amountCash = Math.round(phoneState.btcBalance * phoneState.btcPrice);
    const btcSold = phoneState.btcBalance;
    soundEngine.playSell();
    onUpdatePhoneState((prev) => ({
      ...prev,
      cash: prev.cash + amountCash,
      btcBalance: 0,
      paymentHistory: [
        {
          id: `tx-${Date.now()}`,
          label: `Exchanged ${btcSold.toFixed(4)} BTC for Cash`,
          amount: amountCash,
          type: 'income',
          date: `Day ${currentDay}`,
        },
        ...prev.paymentHistory,
      ],
    }));
  };

  const handleSelectCameraPreset = (preset: PhoneCameraPreset) => {
    soundEngine.playClick();
    setCameraPreset(preset);
    if (preset === 'spen') {
      setSPenEjected(true);
    }
    if (preset === 'front') {
      setLiveScreen(true);
    }
    stageEngineRef.current?.setCameraPreset(preset);
  };

  const handleSelectFinish = (finishId: PhoneFinishId) => {
    soundEngine.playClick();
    onUpdatePhoneState((prev) => ({
      ...prev,
      finish: finishId,
      wallpaper:
        finishId === 'black' || finishId === 'amber'
          ? 's26-obsidian'
          : 's26-violet',
    }));
  };

  const wallpaperBgStyle =
    phoneState.wallpaper === 's26-violet'
      ? {
          backgroundImage:
            'url("/assets/aistudio/Display_ActiveArea_diffuse_ed98089d.jpeg"), linear-gradient(180deg, #7478cf 0%, #9b9ce6 50%, #6d70ca 100%)',
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }
      : phoneState.wallpaper === 's26-obsidian'
      ? {
          backgroundImage:
            'url("/assets/aistudio/Display_ActiveArea_emissive_2cf9e9fa.png"), linear-gradient(180deg, #5d583a 0%, #1d2028 48%, #775a3a 100%)',
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }
      : undefined;

  const wallpaperBgClass =
    phoneState.wallpaper === 'cyber-grid'
      ? 'bg-gradient-to-b from-[#06101e] via-[#09182d] to-[#040810]'
      : phoneState.wallpaper === 'sunset'
      ? 'bg-gradient-to-b from-[#2d1226] via-[#1a0f24] to-[#0a0612]'
      : phoneState.wallpaper === 'emerald'
      ? 'bg-gradient-to-b from-[#062016] via-[#091c12] to-[#040c08]'
      : 'bg-gradient-to-b from-[#0f172a] via-[#0b101d] to-[#050810]';

  const phoneScreenContent = (
    <div
      className={`relative w-full h-full ${wallpaperBgClass} flex flex-col overflow-hidden text-slate-100 select-none`}
      style={wallpaperBgStyle}
    >
      {/* Subtle dark legibility scrim over textured wallpapers */}
      {(phoneState.wallpaper === 's26-violet' ||
        phoneState.wallpaper === 's26-obsidian') && (
        <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-black/15 to-black/45 pointer-events-none" />
      )}

      {/* Camera Flash effect */}
      {snapshotFlash && (
        <div className="absolute inset-0 z-50 bg-white pointer-events-none" />
      )}

      {/* S26 Ultra Punch-Hole Front Camera Cutout */}
      <div className="absolute top-2.5 inset-x-0 flex items-center justify-center z-30 pointer-events-none">
        <div
          className="w-4 h-4 rounded-full bg-[#05070c] border border-white/15 shadow-inner flex items-center justify-center"
          style={{
            backgroundImage: 'url("/assets/aistudio/Front_Cam_emissive_2fa3606d.png")',
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          }}
        >
          <div className="w-1.5 h-1.5 rounded-full bg-indigo-400/35" />
        </div>
      </div>

      {/* One UI Status Bar */}
      <div className="relative z-20 pt-2.5 px-5 pb-2 flex items-center justify-between text-xs text-white/95 font-mono-tabular shrink-0">
        <span className="font-semibold drop-shadow-sm">{currentTimeStr}</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setNotificationsOpen((p) => !p);
            }}
            className="relative p-1 hover:bg-white/15 rounded-full cursor-pointer"
            aria-label="Notifications"
          >
            <Bell className="w-3.5 h-3.5 text-amber-300" />
            {notifications.some((n) => n.unread) && (
              <span className="absolute top-0.5 right-0.5 w-2 h-2 rounded-full bg-rose-500" />
            )}
          </button>
          <Wifi className="w-3.5 h-3.5" />
          <span className="font-bold">5G</span>
        </div>
      </div>

      {/* Notifications Dropdown Tray */}
      {notificationsOpen && (
        <div className="absolute top-11 inset-x-3 bg-[#0f1523]/95 border border-white/15 rounded-2xl p-3 z-30 shadow-2xl space-y-2 text-xs">
          <div className="flex items-center justify-between font-bold text-white border-b border-white/10 pb-1.5">
            <span className="flex items-center gap-1.5">
              <Bell className="w-3.5 h-3.5 text-amber-300" />
              <span>Notifications</span>
            </span>
            <button
              type="button"
              onClick={() => setNotificationsOpen(false)}
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="space-y-1.5 max-h-48 overflow-y-auto rig-scroll">
            {notifications.map((n) => (
              <div
                key={n.id}
                className="p-2 bg-white/5 rounded-xl border border-white/8 space-y-0.5"
              >
                <div className="flex justify-between font-bold text-amber-300">
                  <span>{n.title}</span>
                  <span className="text-[10px] text-slate-400 font-mono-tabular">
                    {n.time}
                  </span>
                </div>
                <div className="text-slate-200 text-[11px]">{n.body}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Smartphone Content Body */}
      <div className="relative z-10 flex-1 min-h-0 overflow-hidden flex flex-col">
        {activeApp === null ? (
          /* Home Screen Grid */
          <div className="flex-1 p-5 overflow-y-auto space-y-5 rig-scroll">
            {/* Home Widget: Time & Workshop Weather */}
            <div className="bg-[#0e1422]/75 border border-white/15 rounded-3xl p-4 flex items-center justify-between shadow-lg">
              <div>
                <div className="text-3xl font-bold tracking-tight text-white font-mono-tabular">
                  {currentTimeStr}
                </div>
                <div className="text-xs text-sky-200 mt-0.5">
                  Workshop Day {currentDay} · Galaxy S26 Ultra
                </div>
              </div>
              <Clock className="w-9 h-9 text-amber-400 opacity-90" />
            </div>

            {/* 8 Touch-Friendly Smartphone Apps Grid */}
            <div className="grid grid-cols-4 gap-3.5 pt-1">
              {[
                {
                  id: 'messages' as PhoneAppId,
                  label: 'Messages',
                  icon: <MessageSquare className="w-6 h-6 text-sky-300" />,
                  bg: 'bg-[#0f1b2e]/90 border-sky-400/40',
                  badge: activeContract ? 1 : 0,
                },
                {
                  id: 'shop' as PhoneAppId,
                  label: 'Shop',
                  icon: <ShoppingBag className="w-6 h-6 text-amber-300" />,
                  bg: 'bg-[#221a0f]/90 border-amber-400/40',
                  badge: phoneState.deliveries.length,
                },
                {
                  id: 'bank' as PhoneAppId,
                  label: 'Bank',
                  icon: <CreditCard className="w-6 h-6 text-emerald-300" />,
                  bg: 'bg-[#0f221b]/90 border-emerald-400/40',
                  badge: phoneState.billsDue > 0 ? 1 : 0,
                },
                {
                  id: 'btc' as PhoneAppId,
                  label: 'Crypto BTC',
                  icon: <Coins className="w-6 h-6 text-yellow-300" />,
                  bg: 'bg-[#221f0f]/90 border-yellow-400/40',
                },
                {
                  id: 'camera' as PhoneAppId,
                  label: 'Camera',
                  icon: <Camera className="w-6 h-6 text-purple-300" />,
                  bg: 'bg-[#1c132b]/90 border-purple-400/40',
                },
                {
                  id: 'gallery' as PhoneAppId,
                  label: 'Gallery',
                  icon: <ImageIcon className="w-6 h-6 text-pink-300" />,
                  bg: 'bg-[#281221]/90 border-pink-400/40',
                  count: phoneState.photos.length,
                },
                {
                  id: 'clock' as PhoneAppId,
                  label: 'Clock',
                  icon: <Clock className="w-6 h-6 text-cyan-300" />,
                  bg: 'bg-[#0e2028]/90 border-cyan-400/40',
                },
                {
                  id: 'settings' as PhoneAppId,
                  label: 'Settings',
                  icon: <Settings className="w-6 h-6 text-slate-200" />,
                  bg: 'bg-[#171c29]/90 border-slate-400/40',
                },
                {
                  id: 'achievements' as PhoneAppId,
                  label: 'Awards',
                  icon: <Trophy className="w-6 h-6 text-amber-400" />,
                  bg: 'bg-[#28200f]/90 border-amber-400/40',
                  badge: unlockedAchievements.length,
                },
              ].map((app) => (
                <button
                  key={app.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onUnlockAchievement?.('phone_user');
                    setActiveApp(app.id);
                  }}
                  className="flex flex-col items-center gap-1.5 group cursor-pointer relative"
                >
                  <div
                    className={`w-14 h-14 rounded-2xl border ${app.bg} flex items-center justify-center shadow-lg transition-transform group-active:scale-95`}
                  >
                    {app.icon}
                    {Boolean(app.badge && app.badge > 0) && (
                      <span className="absolute -top-1 -right-1 w-5 h-5 bg-rose-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center shadow">
                        {app.badge}
                      </span>
                    )}
                    {Boolean(app.count && app.count > 0) && (
                      <span className="absolute -top-1 -right-1 w-5 h-5 bg-pink-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center shadow">
                        {app.count}
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] font-medium text-white drop-shadow truncate max-w-full">
                    {app.label}
                  </span>
                </button>
              ))}
            </div>

            {/* Quick Financial Overview Card */}
            <div className="bg-[#0e1422]/78 border border-white/15 rounded-3xl p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="flex items-center gap-1.5 text-yellow-300">
                  <TrendingUp className="w-4 h-4" />
                  <span>Live BTC Rate</span>
                </span>
                <span className="font-mono-tabular">
                  ${phoneState.btcPrice.toLocaleString()} USD
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-200">
                <span>Cash: ${phoneState.cash.toLocaleString()}</span>
                <span className="text-emerald-400 font-mono-tabular">
                  BTC: {phoneState.btcBalance.toFixed(4)}
                </span>
              </div>
            </div>
          </div>
        ) : (
          /* Active App View Container */
          <div className="flex-1 flex flex-col bg-[#0b101d] text-slate-100 overflow-hidden">
            {/* App Navigation Bar */}
            <div className="px-4 py-3 bg-[#151c2e] border-b border-white/10 flex items-center justify-between shrink-0">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setActiveApp(null);
                }}
                className="px-3 py-1 bg-white/10 hover:bg-white/20 rounded-xl text-xs font-semibold cursor-pointer active:scale-95 transition-transform"
              >
                ← Home
              </button>
              <span className="font-bold capitalize text-sm">{activeApp}</span>
              <div className="w-12" />
            </div>

            {/* Individual App Pages */}
            <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3.5 rig-scroll">
              {/* 1. MESSAGES APP */}
              {activeApp === 'messages' && (
                <div className="space-y-3">
                  <div className="flex bg-black/40 p-1 rounded-xl text-xs font-semibold">
                    {(['orders', 'reviews'] as const).map((tab) => (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setMessagesTab(tab)}
                        className={`flex-1 py-1.5 rounded-lg uppercase text-[10px] cursor-pointer ${
                          messagesTab === tab
                            ? 'bg-sky-500 text-slate-950 font-bold'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {tab}
                      </button>
                    ))}
                  </div>

                  {messagesTab === 'orders' ? (
                    activeContract ? (
                      <div className="bg-[#151c2e] border border-white/10 rounded-2xl p-3.5 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-white text-sm">
                            {activeContract.clientName}
                          </span>
                          <span className="text-xs text-amber-300 font-bold font-mono-tabular">
                            Reward: ${activeContract.reward}
                          </span>
                        </div>
                        <div className="text-xs font-semibold text-sky-300">
                          {activeContract.title}
                        </div>
                        <div className="text-xs text-slate-300 leading-relaxed">
                          {activeContract.brief}
                        </div>

                        {phoneState.photos.length > 0 && (
                          <div className="pt-2 border-t border-white/8 space-y-2">
                            <div className="text-[11px] font-semibold text-slate-300">
                              Attach Build Photo to Verify Job:
                            </div>
                            <div className="flex gap-2 overflow-x-auto pb-1 rig-scroll">
                              {phoneState.photos.map((photo) => (
                                <button
                                  key={photo.id}
                                  type="button"
                                  onClick={() => handleSendPhoto(photo)}
                                  className="shrink-0 w-20 h-16 rounded-xl overflow-hidden border border-white/20 hover:border-amber-400 relative cursor-pointer group"
                                >
                                  <img
                                    src={photo.dataUrl}
                                    alt="snapshot"
                                    className="w-full h-full object-cover"
                                  />
                                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center text-[10px] font-bold text-white">
                                    Send
                                  </div>
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        <div className="pt-2 border-t border-white/8 flex gap-2">
                          <input
                            type="text"
                            placeholder="Reply to client..."
                            value={msgReply}
                            onChange={(e) => setMsgReply(e.target.value)}
                            className="flex-1 bg-black/40 border border-white/15 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              if (!msgReply.trim()) return;
                              soundEngine.playClick();
                              setReplyStatus('Message sent!');
                              setMsgReply('');
                              setTimeout(() => setReplyStatus(null), 3000);
                            }}
                            className="px-3 bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold rounded-xl text-xs flex items-center gap-1 cursor-pointer active:scale-95"
                          >
                            <Send className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        {replyStatus && (
                          <div className="text-[11px] text-emerald-300 font-semibold">
                            ✓ {replyStatus}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="text-center py-12 text-slate-400 text-xs">
                        No active client messages. Check contracts on title/career board!
                      </div>
                    )
                  ) : (
                    <div className="space-y-2.5">
                      {CUSTOMER_REVIEWS.map((rev) => (
                        <div
                          key={rev.id}
                          className="p-3 bg-[#151c2e] border border-white/10 rounded-2xl space-y-1.5"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-white text-xs">
                              {rev.author}
                            </span>
                            <div className="flex text-amber-400">
                              {[...Array(rev.rating)].map((_, i) => (
                                <Star
                                  key={i}
                                  className="w-3 h-3 fill-current"
                                />
                              ))}
                            </div>
                          </div>
                          <div className="text-[11px] text-slate-400">{rev.job}</div>
                          <div className="text-xs text-slate-200">
                            "{rev.comment}"
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* 2. SHOP APP */}
              {activeApp === 'shop' && (
                <div className="space-y-3">
                  <div className="flex bg-black/40 p-1 rounded-xl text-xs font-semibold">
                    {(['new', 'used', 'tracking'] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setShopTab(t)}
                        className={`flex-1 py-1.5 rounded-lg uppercase text-[10px] cursor-pointer ${
                          shopTab === t
                            ? 'bg-amber-500 text-slate-950 font-bold'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>

                  {shopTab === 'new' && (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2 text-[11px] px-2.5 py-1.5 bg-sky-500/15 border border-sky-400/30 rounded-lg text-sky-200">
                        <span className="font-semibold">5G Mobile Data Active</span>
                        <span className="text-[10px] text-sky-300">Always Online</span>
                      </div>

                      <div className="grid grid-cols-4 gap-1 bg-black/40 p-1 rounded-lg text-[10px] font-semibold">
                        {(
                          [
                            { id: 'all', label: 'All' },
                            { id: 'router', label: 'Router' },
                            { id: 'core', label: 'Core' },
                            { id: 'peripherals', label: 'Gear' },
                          ] as const
                        ).map((cat) => (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => setShopCategory(cat.id)}
                            className={`py-1 rounded cursor-pointer ${
                              shopCategory === cat.id
                                ? 'bg-sky-500 text-slate-950 font-bold'
                                : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            {cat.label}
                          </button>
                        ))}
                      </div>

                      {HARDWARE_CATALOG.filter((part) => {
                        if (shopCategory === 'all') return true;
                        if (shopCategory === 'router') return part.slot === 'router';
                        if (shopCategory === 'core') {
                          return (
                            part.slot === 'cpu' ||
                            part.slot === 'gpu' ||
                            part.slot === 'motherboard' ||
                            part.slot === 'ram' ||
                            part.slot === 'ssd' ||
                            part.slot === 'psu' ||
                            part.slot === 'cooler'
                          );
                        }
                        return (
                          part.slot === 'monitor' ||
                          part.slot === 'keyboard' ||
                          part.slot === 'mouse' ||
                          part.slot === 'headset'
                        );
                      }).map((part) => (
                        <div
                          key={part.id}
                          className="p-2.5 bg-[#151c2e] border border-white/10 rounded-xl flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-bold text-white truncate">
                              {part.name}
                            </div>
                            <div className="text-[10px] text-slate-400 truncate">
                              ${part.price} · {part.description}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleOrderNewPart(part)}
                            className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-lg cursor-pointer active:scale-95 shrink-0"
                          >
                            Order
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {shopTab === 'used' && (
                    <div className="space-y-2">
                      <div className="text-xs font-bold text-slate-300">
                        Used &amp; Refurbished Marketplace (Discounted)
                      </div>
                      {USED_PARTS_MARKET.map((item) => (
                        <div
                          key={item.id}
                          className="p-2.5 bg-[#151c2e] border border-white/10 rounded-xl flex items-center justify-between text-xs"
                        >
                          <div className="space-y-0.5">
                            <div className="font-bold text-white">{item.name}</div>
                            <div className="text-[10px] text-amber-300">
                              {item.condition}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              <span className="line-through mr-1">
                                ${item.originalPrice}
                              </span>
                              <span className="text-emerald-400 font-bold">
                                ${item.usedPrice}
                              </span>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleOrderUsedPart(item)}
                            className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-lg cursor-pointer active:scale-95"
                          >
                            Buy Used
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {shopTab === 'tracking' && (
                    <div className="space-y-2">
                      <div className="text-xs font-bold text-slate-300">
                        Delivery Status
                      </div>
                      {phoneState.deliveries.length === 0 ? (
                        <div className="text-center py-8 text-slate-500 text-xs">
                          No active deliveries. Orders spawn at workshop door!
                        </div>
                      ) : (
                        phoneState.deliveries.map((del) => (
                          <div
                            key={del.id}
                            className="p-3 bg-[#151c2e] border border-white/10 rounded-xl flex items-center justify-between text-xs"
                          >
                            <div>
                              <div className="font-bold text-white">
                                {del.partName}
                              </div>
                              <div className="text-[10px] text-emerald-400 flex items-center gap-1 mt-0.5">
                                <Check className="w-3 h-3" />
                                <span>Box dropped at workshop door!</span>
                              </div>
                            </div>
                            <Package className="w-6 h-6 text-amber-400" />
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* 3. BANK APP */}
              {activeApp === 'bank' && (
                <div className="space-y-3">
                  <div className="bg-gradient-to-r from-emerald-600/30 to-teal-600/20 border border-emerald-500/40 rounded-2xl p-4 space-y-2 shadow-lg">
                    <div className="text-[11px] text-emerald-300 font-semibold uppercase">
                      Current Cash Balance
                    </div>
                    <div className="text-3xl font-bold font-mono-tabular text-white">
                      ${phoneState.cash.toLocaleString()}
                    </div>
                    <div className="text-xs text-slate-300">
                      Career Earnings: ${careerEarnings.toLocaleString()}
                    </div>
                  </div>

                  <div className="bg-[#151c2e] border border-white/10 rounded-2xl p-3.5 space-y-2">
                    <div className="flex justify-between items-center text-xs font-bold">
                      <span>Weekly Power &amp; ISP Bill</span>
                      <span className="text-rose-400 font-mono-tabular text-sm">
                        ${phoneState.billsDue}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 space-y-0.5">
                      <div>
                        Internet Plan: <span className="text-sky-300 font-semibold">{ISP_PLANS[ispPlan].label}</span> (${ISP_PLANS[ispPlan].weeklyCost}/wk)
                      </div>
                      <div>
                        Includes workshop power usage + broadband plan. Unpaid bills cut power!
                      </div>
                    </div>
                    {phoneState.billsDue > 0 && (
                      <button
                        type="button"
                        onClick={handlePayBill}
                        className="w-full py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-xl text-xs cursor-pointer shadow active:scale-95"
                      >
                        Pay Utility &amp; ISP Bill (${phoneState.billsDue})
                      </button>
                    )}
                  </div>

                  <div className="bg-[#151c2e] border border-white/10 rounded-2xl p-3.5 space-y-2">
                    <div className="text-xs font-bold text-white">
                      Payment &amp; Transaction History
                    </div>
                    {phoneState.paymentHistory.length === 0 ? (
                      <div className="text-center py-4 text-slate-500 text-[11px]">
                        No transaction records yet.
                      </div>
                    ) : (
                      <div className="space-y-1.5 max-h-44 overflow-y-auto rig-scroll">
                        {phoneState.paymentHistory.map((tx) => (
                          <div
                            key={tx.id}
                            className="p-2 bg-black/40 rounded-xl flex items-center justify-between text-xs"
                          >
                            <div>
                              <div className="text-white font-medium">
                                {tx.label}
                              </div>
                              <div className="text-[10px] text-slate-400">
                                {tx.date}
                              </div>
                            </div>
                            <span
                              className={`font-bold font-mono-tabular ${
                                tx.type === 'income'
                                  ? 'text-emerald-400'
                                  : 'text-rose-400'
                              }`}
                            >
                              {tx.type === 'income' ? '+' : '-'}${tx.amount}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* 4. CRYPTO BTC APP */}
              {activeApp === 'btc' && (
                <div className="space-y-3">
                  <div className="bg-[#151c2e] border border-white/10 rounded-2xl p-3.5 space-y-2">
                    <div className="flex justify-between items-center text-xs">
                      <span className="font-bold text-yellow-300">
                        BTC Live Market
                      </span>
                      <span className="font-mono-tabular text-emerald-400 font-bold text-sm">
                        ${phoneState.btcPrice.toLocaleString()} USD
                      </span>
                    </div>

                    <div className="h-24 w-full bg-black/40 rounded-xl p-2 flex items-end relative overflow-hidden">
                      <svg
                        viewBox="0 0 100 40"
                        className="w-full h-full preserve-3d"
                      >
                        <defs>
                          <linearGradient
                            id="btcGrad"
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="1"
                          >
                            <stop
                              offset="0%"
                              stopColor="#eab308"
                              stopOpacity="0.5"
                            />
                            <stop
                              offset="100%"
                              stopColor="#eab308"
                              stopOpacity="0.0"
                            />
                          </linearGradient>
                        </defs>
                        <path
                          d="M0,35 Q25,25 50,30 T100,10 L100,40 L0,40 Z"
                          fill="url(#btcGrad)"
                        />
                        <path
                          d="M0,35 Q25,25 50,30 T100,10"
                          fill="none"
                          stroke="#eab308"
                          strokeWidth="2"
                        />
                      </svg>
                      <span className="absolute top-2 right-2 text-[10px] text-emerald-400 font-mono-tabular">
                        +6.4% 24h
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs pt-1">
                      <span className="text-slate-300">Wallet Balance:</span>
                      <span className="font-mono-tabular font-bold text-white">
                        {phoneState.btcBalance.toFixed(6)} BTC (≈ $
                        {(
                          phoneState.btcBalance * phoneState.btcPrice
                        ).toFixed(2)}
                        )
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleSellBtc}
                      className="w-full py-2 bg-yellow-500 hover:bg-yellow-400 text-slate-950 font-bold rounded-xl text-xs cursor-pointer shadow active:scale-95"
                    >
                      Sell All BTC for Cash
                    </button>
                  </div>

                  <div className="bg-[#151c2e] border border-white/10 rounded-2xl p-3.5 space-y-2">
                    <div className="text-xs font-bold text-white flex items-center gap-1.5">
                      <Coins className="w-4 h-4 text-yellow-400" />
                      <span>Workshop PC Mining Node</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs font-mono-tabular">
                      <div className="p-2 bg-black/40 rounded-xl">
                        <div className="text-[10px] text-slate-400">Node GPU</div>
                        <div className="font-bold text-white truncate">
                          {gpu ? gpu.name : 'Integrated'}
                        </div>
                      </div>
                      <div className="p-2 bg-black/40 rounded-xl">
                        <div className="text-[10px] text-slate-400">Hash Rate</div>
                        <div className="font-bold text-yellow-400">
                          {hashRateMh} MH/s
                        </div>
                      </div>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Mining produces in-game BTC continuously. Active mining
                      raises temperatures and power consumption.
                    </div>
                  </div>
                </div>
              )}

              {/* 5. CAMERA APP */}
              {activeApp === 'camera' && (
                <div className="flex flex-col items-center justify-center h-full space-y-5 py-6">
                  <div className="w-60 h-44 bg-black/60 border border-white/20 rounded-2xl flex flex-col items-center justify-center p-4 relative overflow-hidden shadow-inner">
                    <Camera className="w-12 h-12 text-purple-300" />
                    <div className="text-xs text-sky-200 mt-2 font-semibold">
                      200MP Pro Camera Ready
                    </div>
                    <div className="text-[10px] text-slate-400 text-center mt-1">
                      Captures live 3D workshop view
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={takePhoto}
                    className="px-8 py-3 bg-purple-600 hover:bg-purple-500 text-white font-bold rounded-2xl text-xs shadow-xl cursor-pointer active:scale-95 transition-transform flex items-center gap-2"
                  >
                    <Camera className="w-4 h-4" />
                    <span>Take 3D Photo</span>
                  </button>
                </div>
              )}

              {/* 6. GALLERY APP */}
              {activeApp === 'gallery' && (
                <div className="space-y-3">
                  <div className="text-xs font-bold text-slate-300">
                    Build Snapshots ({phoneState.photos.length})
                  </div>
                  {phoneState.photos.length === 0 ? (
                    <div className="text-center py-12 text-slate-500 text-xs">
                      No photos captured yet. Open Camera app to photograph builds!
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2.5">
                      {phoneState.photos.map((p) => (
                        <div
                          key={p.id}
                          onClick={() => setSelectedPhoto(p)}
                          className="bg-[#151c2e] border border-white/10 rounded-xl overflow-hidden cursor-pointer hover:border-amber-400 transition-colors"
                        >
                          <img
                            src={p.dataUrl}
                            alt={p.caption}
                            className="w-full h-24 object-cover"
                          />
                          <div className="p-1.5 text-[10px] text-slate-200 truncate">
                            {p.caption}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {selectedPhoto && (
                    <div className="absolute inset-0 z-50 bg-black/88 flex flex-col items-center justify-center p-4">
                      <div className="w-full max-w-xs bg-[#151c2e] rounded-2xl overflow-hidden border border-white/20 p-3 space-y-3">
                        <img
                          src={selectedPhoto.dataUrl}
                          alt="preview"
                          className="w-full h-44 object-cover rounded-xl"
                        />
                        <div className="text-xs text-white font-semibold">
                          {selectedPhoto.caption}
                        </div>
                        <div className="flex gap-2">
                          {activeContract && (
                            <button
                              type="button"
                              onClick={() => handleSendPhoto(selectedPhoto)}
                              className="flex-1 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-xl text-xs cursor-pointer active:scale-95"
                            >
                              Send to Customer
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setSelectedPhoto(null)}
                            className="px-4 py-2 bg-white/15 hover:bg-white/25 text-white rounded-xl text-xs cursor-pointer"
                          >
                            Close
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* 7. CLOCK APP */}
              {activeApp === 'clock' && (
                <div className="flex flex-col items-center justify-center h-full space-y-6 py-8">
                  <div className="text-5xl font-bold font-mono-tabular text-white tracking-wider">
                    {currentTimeStr}
                  </div>
                  <div className="text-base text-amber-400 font-semibold">
                    Workshop Day #{currentDay}
                  </div>
                  <div className="text-xs text-slate-400 text-center max-w-[240px]">
                    Sleeping skips time to the next day, advances deliveries,
                    fluctuates BTC rates, and generates weekly bills.
                  </div>
                  <button
                    type="button"
                    onClick={onSkipDay}
                    className="px-8 py-3 bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold rounded-2xl text-xs cursor-pointer shadow-xl active:scale-95 transition-transform"
                  >
                    Sleep / Skip to Next Day
                  </button>
                </div>
              )}

              {/* 8. SETTINGS APP */}
              {activeApp === 'achievements' && (
                <div className="h-full relative overflow-hidden">
                  <AchievementsModal
                    isOpen={true}
                    onClose={() => setActiveApp(null)}
                    unlockedIds={unlockedAchievements}
                    progressMap={achievementProgress}
                    embedded
                  />
                </div>
              )}

              {activeApp === 'settings' && (
                <div className="space-y-4 text-xs">
                  {/* Titanium Finish */}
                  <div className="space-y-1.5">
                    <label className="text-slate-300 font-semibold">
                      Galaxy S26 Ultra Titanium Finish
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {(Object.keys(PHONE_FINISHES) as PhoneFinishId[]).map(
                        (fId) => {
                          const spec = PHONE_FINISHES[fId];
                          return (
                            <button
                              key={fId}
                              type="button"
                              onClick={() => handleSelectFinish(fId)}
                              className={`p-2 rounded-xl border flex items-center gap-2 text-xs cursor-pointer ${
                                activeFinish === fId
                                  ? 'bg-amber-500 text-slate-950 font-bold border-amber-400 shadow'
                                  : 'bg-[#151c2e] text-slate-300 border-white/10 hover:border-white/20'
                              }`}
                            >
                              <span
                                className="w-3.5 h-3.5 rounded-full border border-white/30 shrink-0"
                                style={{ backgroundColor: spec.swatchHex }}
                              />
                              <span className="truncate capitalize">{fId}</span>
                            </button>
                          );
                        },
                      )}
                    </div>
                  </div>

                  {/* Wallpaper picker */}
                  <div className="space-y-1.5">
                    <label className="text-slate-300 font-semibold">
                      Smartphone Wallpaper
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          { id: 's26-violet', label: 'S26 Violet' },
                          { id: 's26-obsidian', label: 'S26 Obsidian' },
                          { id: 'obsidian', label: 'Slate Dark' },
                          { id: 'cyber-grid', label: 'Cyber Grid' },
                          { id: 'sunset', label: 'Sunset' },
                          { id: 'emerald', label: 'Emerald' },
                        ] as const
                      ).map((w) => (
                        <button
                          key={w.id}
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            onUpdatePhoneState((prev) => ({
                              ...prev,
                              wallpaper: w.id,
                            }));
                          }}
                          className={`p-2.5 rounded-xl border text-xs cursor-pointer ${
                            phoneState.wallpaper === w.id
                              ? 'bg-amber-500 text-slate-950 font-bold border-amber-400 shadow'
                              : 'bg-[#151c2e] text-slate-300 border-white/10 hover:border-white/20'
                          }`}
                        >
                          {w.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Ringtone picker */}
                  <div className="space-y-1.5">
                    <label className="text-slate-300 font-semibold">
                      Ringtone Preview
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {(['classic', 'synth', 'marimba'] as const).map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => {
                            soundEngine.playRingtone(r);
                            onUpdatePhoneState((prev) => ({
                              ...prev,
                              ringtone: r,
                            }));
                          }}
                          className={`p-2 rounded-xl border capitalize text-xs cursor-pointer flex items-center justify-center gap-1 ${
                            phoneState.ringtone === r
                              ? 'bg-purple-600 text-white font-bold border-purple-400 shadow'
                              : 'bg-[#151c2e] text-slate-300 border-white/10 hover:border-white/20'
                          }`}
                        >
                          <Volume2 className="w-3 h-3 shrink-0" />
                          <span>{r}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Free Roam Virtual Joystick Size selector */}
                  <div className="space-y-1.5">
                    <label className="text-slate-300 font-semibold">
                      Free Roam Touch Joystick Size
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { size: 80, label: 'Small (80px)' },
                        { size: 112, label: 'Medium (112px)' },
                        { size: 140, label: 'Large (140px)' },
                      ].map((opt) => (
                        <button
                          key={opt.size}
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            onUpdatePhoneState((prev) => ({
                              ...prev,
                              joystickSize: opt.size,
                            }));
                          }}
                          className={`p-2 rounded-xl border text-xs cursor-pointer ${
                            phoneState.joystickSize === opt.size
                              ? 'bg-sky-500 text-slate-950 font-bold border-sky-400'
                              : 'bg-[#151c2e] text-slate-300 border-white/10 hover:border-white/20'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Sound FX Toggle */}
                  <div className="space-y-1.5">
                    <label className="text-slate-300 font-semibold">
                      System Sound FX
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        const next = !phoneState.soundEnabled;
                        soundEngine.setMuted(!next);
                        onUpdatePhoneState((prev) => ({
                          ...prev,
                          soundEnabled: next,
                        }));
                      }}
                      className={`w-full py-2.5 rounded-xl border font-bold flex items-center justify-center gap-2 cursor-pointer ${
                        phoneState.soundEnabled
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                          : 'bg-slate-800 border-white/10 text-slate-400'
                      }`}
                    >
                      {phoneState.soundEnabled ? (
                        <>
                          <Volume2 className="w-4 h-4" />
                          <span>Sound FX Active</span>
                        </>
                      ) : (
                        <>
                          <VolumeX className="w-4 h-4" />
                          <span>Sound FX Muted</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Gesture Pill */}
      <div
        onClick={() => {
          if (activeApp !== null) {
            soundEngine.playClick();
            setActiveApp(null);
          } else {
            onClose();
          }
        }}
        className="relative z-20 h-6 flex items-center justify-center bg-transparent shrink-0 cursor-pointer hover:opacity-80"
        title={activeApp ? 'Return to Home Screen' : 'Close Phone'}
      >
        <div className="w-28 h-1 bg-white/45 rounded-full" />
      </div>
    </div>
  );

  // Accessibility 2D Flat Fallback Mode
  if (flat2dMode) {
    return (
      <div className="absolute inset-0 z-40 bg-[#070a12]/90 flex flex-col items-center justify-center p-3 select-none">
        <div className="relative w-full max-w-[390px] h-[760px] max-h-[86vh] rounded-[26px] border-[6px] border-[#3c3f4a] shadow-2xl overflow-hidden ring-1 ring-white/15">
          {phoneScreenContent}
        </div>
        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setFlat2dMode(false);
            }}
            className="px-3.5 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>3D Phone View</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg bg-[#161b26] hover:bg-[#1f2636] border border-white/15 text-slate-200 font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>Close</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="absolute inset-0 z-40 bg-[#090d16] select-none overflow-hidden">
      {/* Isolated WebGL + CSS3D Stage Container */}
      <div ref={stageMountRef} className="absolute inset-0 w-full h-full" />

      {/* Project Live Phone OS onto the 3D S26 Ultra Screen */}
      {portalEl && createPortal(phoneScreenContent, portalEl)}

      {contextLost && (
        <div className="absolute inset-0 z-30 flex items-center justify-center pointer-events-none">
          <div className="bg-[#121722] border border-white/15 rounded-xl px-5 py-3 text-xs text-slate-200">
            Restoring 3D GPU context…
          </div>
        </div>
      )}

      {/* Minimal Top-Left Title / Spec Readout & Top-Right Close */}
      <div className="absolute top-3 inset-x-4 z-20 pointer-events-none flex items-center justify-between gap-4">
        <div className="pointer-events-auto bg-[#0f1420]/92 border border-white/10 rounded-lg px-3 py-1.5 flex items-center gap-2 text-xs text-slate-200">
          <span className="font-semibold text-white whitespace-nowrap">
            Galaxy S26 Ultra
          </span>
          <span className="text-slate-600" aria-hidden="true">
            ·
          </span>
          <span className="text-slate-400 truncate hidden sm:inline">
            {PHONE_FINISHES[activeFinish].label}
          </span>
          <span className="text-slate-600 hidden md:inline" aria-hidden="true">
            ·
          </span>
          <span className="text-slate-400 hidden md:inline">
            Drag outside screen to orbit 360°
          </span>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setFlat2dMode(true);
            }}
            title="Switch to Flat 2D Screen"
            className="h-8 px-2.5 bg-[#0f1420]/92 hover:bg-[#192234] border border-white/12 rounded-lg text-xs font-medium text-slate-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Minimize2 className="w-3.5 h-3.5 text-sky-400" />
            <span className="hidden sm:inline">2D View</span>
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            title="Put Away Phone"
            className="h-8 px-3 bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/35 rounded-lg text-xs font-semibold text-rose-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <X className="w-3.5 h-3.5" />
            <span>Put Away</span>
          </button>
        </div>
      </div>

      {/* Collapsible Unified Bottom Control Dock */}
      <div
        className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center transition-transform duration-200"
        style={{
          maxWidth: 'min(920px, 95vw)',
          transform: controlsCollapsed
            ? 'translate(-50%, calc(100% - 30px))'
            : 'translate(-50%, 0)',
        }}
      >
        <button
          type="button"
          onClick={() => setControlsCollapsed((c) => !c)}
          className="px-3 py-1 bg-[#111724] hover:bg-[#1a2234] border border-b-0 border-white/12 rounded-t-lg text-[11px] font-medium text-slate-300 flex items-center gap-1 cursor-pointer whitespace-nowrap"
        >
          {controlsCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              <span>Show 3D Controls</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              <span>Hide Controls</span>
            </>
          )}
        </button>

        <div className="bg-[#0f1420]/96 border border-white/12 rounded-xl px-3 py-2 shadow-2xl flex flex-wrap items-center justify-center gap-2 text-xs">
          {/* Camera Angle Presets */}
          <div className="flex items-center gap-1 bg-black/35 p-1 rounded-lg">
            {(
              [
                { id: 'front', label: 'Front' },
                { id: 'hero', label: '3/4 Hero' },
                { id: 'rear', label: 'Cameras' },
                { id: 'spen', label: 'S Pen' },
              ] as const
            ).map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleSelectCameraPreset(preset.id)}
                className={`px-2.5 py-1.5 rounded-md font-medium cursor-pointer whitespace-nowrap transition-colors ${
                  cameraPreset === preset.id
                    ? 'bg-sky-500 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white hover:bg-white/10'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="w-px h-5 bg-white/10 hidden sm:block" />

          {/* S Pen Eject / Dock */}
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setSPenEjected((prev) => !prev);
            }}
            className={`px-2.5 py-1.5 rounded-lg border font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              sPenEjected
                ? 'bg-amber-500 text-slate-950 border-amber-400 font-semibold'
                : 'bg-[#171e2e] hover:bg-[#1f293d] border-white/12 text-slate-200'
            }`}
          >
            <PenTool className="w-3.5 h-3.5" />
            <span>{sPenEjected ? 'Dock S Pen' : 'Eject S Pen'}</span>
          </button>

          {/* Toggle Live OS vs Pure Wallpaper Texture */}
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setLiveScreen((v) => !v);
            }}
            className={`px-2.5 py-1.5 rounded-lg border font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              !liveScreen
                ? 'bg-purple-500 text-white border-purple-400 font-semibold'
                : 'bg-[#171e2e] hover:bg-[#1f293d] border-white/12 text-slate-200'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>{liveScreen ? 'Wallpaper View' : 'Live Apps'}</span>
          </button>

          <div className="w-px h-5 bg-white/10 hidden sm:block" />

          {/* Titanium Finish Swatches */}
          <div className="flex items-center gap-1.5">
            {(Object.keys(PHONE_FINISHES) as PhoneFinishId[]).map((fId) => {
              const spec = PHONE_FINISHES[fId];
              const selected = activeFinish === fId;
              return (
                <button
                  key={fId}
                  type="button"
                  onClick={() => handleSelectFinish(fId)}
                  title={spec.label}
                  className={`w-6 h-6 rounded-full border-2 cursor-pointer transition-transform ${
                    selected
                      ? 'border-white scale-110 shadow-md'
                      : 'border-white/25 hover:scale-105'
                  }`}
                  style={{ backgroundColor: spec.swatchHex }}
                  aria-label={spec.label}
                />
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => handleSelectCameraPreset('front')}
            title="Reset Camera"
            className="p-1.5 rounded-lg bg-[#171e2e] hover:bg-[#1f293d] border border-white/12 text-slate-300 cursor-pointer"
            aria-label="Reset Camera"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
