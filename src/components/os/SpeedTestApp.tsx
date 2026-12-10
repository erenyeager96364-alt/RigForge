import { Gauge, Play, RefreshCw, Wifi, WifiOff } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ISP_PLANS } from '../../data/catalog';
import { InternetStatus } from '../../types/hardware';

interface SpeedTestAppProps {
  internetStatus: InternetStatus;
  onUnlockAchievement: (id: string) => void;
}

export function SpeedTestApp({
  internetStatus,
  onUnlockAchievement,
}: SpeedTestAppProps) {
  const [testing, setTesting] = useState(false);
  const [stage, setStage] = useState<'idle' | 'ping' | 'download' | 'upload' | 'done'>('idle');
  const [pingMs, setPingMs] = useState(0);
  const [downMbps, setDownMbps] = useState(0);
  const [upMbps, setUpMbps] = useState(0);
  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    timersRef.current.forEach((id) => {
      window.clearTimeout(id);
      window.clearInterval(id);
    });
    timersRef.current = [];
  };

  useEffect(() => clearTimers, []);

  const planSpec = ISP_PLANS[internetStatus.ispPlan] ?? ISP_PLANS.none;
  const hasInternet = internetStatus.connected;

  const runTest = () => {
    if (testing || !hasInternet) return;
    clearTimers();
    setTesting(true);
    setStage('ping');
    setPingMs(0);
    setDownMbps(0);
    setUpMbps(0);

    const basePing =
      internetStatus.via === 'lan'
        ? internetStatus.ispPlan === 'fiber'
          ? 7
          : 14
        : 21;
    const randomPing = Math.floor(basePing + Math.random() * 8);

    const t1 = window.setTimeout(() => {
      setPingMs(randomPing);
      setStage('download');

      let currentDown = 0;
      const targetDown = internetStatus.speedMbps * (0.9 + Math.random() * 0.14);
      const downInterval = window.setInterval(() => {
        currentDown += targetDown / 12;
        if (currentDown >= targetDown) {
          currentDown = targetDown;
          window.clearInterval(downInterval);
          setDownMbps(Math.round(currentDown));
          setStage('upload');

          let currentUp = 0;
          const targetUp = targetDown * (internetStatus.ispPlan === 'fiber' ? 0.85 : 0.4);
          const upInterval = window.setInterval(() => {
            currentUp += targetUp / 10;
            if (currentUp >= targetUp) {
              currentUp = targetUp;
              window.clearInterval(upInterval);
              setUpMbps(Math.round(currentUp));
              setStage('done');
              setTesting(false);
              onUnlockAchievement('speed_tester');
            } else {
              setUpMbps(Math.round(currentUp));
            }
          }, 70);
          timersRef.current.push(upInterval);
        } else {
          setDownMbps(Math.round(currentDown));
        }
      }, 70);
      timersRef.current.push(downInterval);
    }, 550);
    timersRef.current.push(t1);
  };

  return (
    <div className="p-4 sm:p-5 space-y-4 text-sm bg-[#0d121c] text-white h-full overflow-y-auto rig-scroll">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
        <div className="flex items-center gap-2">
          <Gauge className="w-5 h-5 text-sky-400" />
          <span className="font-bold text-base">RigForge SpeedTest Pro</span>
        </div>
        <div className="text-xs text-slate-300 font-mono-tabular">
          Plan: <span className="text-amber-300 font-semibold">{planSpec.label}</span>
          {' · '}
          Link:{' '}
          <span className={hasInternet ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'}>
            {internetStatus.via === 'lan'
              ? 'LAN Ethernet'
              : internetStatus.via === 'wifi'
              ? 'Onboard Wi-Fi'
              : 'Disconnected'}
          </span>
        </div>
      </div>

      {!hasInternet && (
        <div className="p-3.5 bg-rose-500/15 border border-rose-400/35 rounded-xl text-rose-200 text-xs flex items-start gap-2">
          <WifiOff className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold">PC Internet Offline</div>
            <div className="text-rose-200/85 mt-0.5">{internetStatus.reason}</div>
          </div>
        </div>
      )}

      {hasInternet && (
        <div className="grid grid-cols-3 gap-2 text-xs font-mono-tabular">
          <div className="px-3 py-2 bg-[#141d30] border border-white/10 rounded-lg">
            <span className="text-slate-400">ISP Cap: </span>
            <span className="text-sky-300 font-bold">{internetStatus.ispSpeedMbps} Mbps</span>
          </div>
          <div className="px-3 py-2 bg-[#141d30] border border-white/10 rounded-lg">
            <span className="text-slate-400">Router Cap: </span>
            <span className="text-amber-300 font-bold">{internetStatus.routerSpeedMbps} Mbps</span>
          </div>
          <div className="px-3 py-2 bg-[#141d30] border border-white/10 rounded-lg">
            <span className="text-slate-400">Effective: </span>
            <span className="text-emerald-400 font-bold">{internetStatus.speedMbps} Mbps</span>
          </div>
        </div>
      )}

      <div className="grid grid-cols-3 gap-3">
        <div className="p-3.5 bg-[#141d30] border border-white/10 rounded-xl text-center space-y-1">
          <div className="text-xs text-slate-400">PING</div>
          <div className="text-2xl font-bold font-mono-tabular text-sky-300">
            {pingMs} <span className="text-xs text-slate-400">ms</span>
          </div>
        </div>
        <div className="p-3.5 bg-[#141d30] border border-white/10 rounded-xl text-center space-y-1">
          <div className="text-xs text-slate-400">DOWNLOAD</div>
          <div className="text-2xl font-bold font-mono-tabular text-emerald-400">
            {downMbps} <span className="text-xs text-slate-400">Mbps</span>
          </div>
        </div>
        <div className="p-3.5 bg-[#141d30] border border-white/10 rounded-xl text-center space-y-1">
          <div className="text-xs text-slate-400">UPLOAD</div>
          <div className="text-2xl font-bold font-mono-tabular text-purple-400">
            {upMbps} <span className="text-xs text-slate-400">Mbps</span>
          </div>
        </div>
      </div>

      <div className="p-5 bg-[#111726] border border-white/10 rounded-2xl flex flex-col items-center justify-center text-center space-y-4">
        <div className="w-20 h-20 rounded-full border-4 border-sky-500/30 flex items-center justify-center relative shadow-xl bg-slate-950">
          {hasInternet ? (
            <Wifi className="w-8 h-8 text-emerald-400" />
          ) : (
            <WifiOff className="w-8 h-8 text-rose-500" />
          )}
          {testing && (
            <div className="absolute inset-0 rounded-full border-4 border-sky-400 border-t-transparent animate-spin" />
          )}
        </div>

        <div className="space-y-1">
          <div className="font-semibold text-base">
            {!hasInternet
              ? 'No Internet Connection'
              : testing
              ? `Testing ${stage.toUpperCase()}...`
              : stage === 'done'
              ? 'Speed Test Complete'
              : 'Ready to Test Connection'}
          </div>
          <div className="text-xs text-slate-400">
            {!hasInternet
              ? 'Install a router, connect LAN or enable motherboard Wi-Fi, and pick a broadband plan.'
              : 'Measures round-trip latency and throughput via RigForge Simulated Gateway.'}
          </div>
        </div>

        <button
          type="button"
          disabled={testing || !hasInternet}
          onClick={runTest}
          className="min-h-[44px] px-6 py-2.5 bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-slate-950 font-bold rounded-xl flex items-center gap-2 cursor-pointer shadow-lg transition-colors"
        >
          {testing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4 fill-current" />}
          <span>{testing ? 'Testing...' : 'Start Speed Test'}</span>
        </button>
      </div>
    </div>
  );
}
