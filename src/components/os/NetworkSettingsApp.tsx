import { Cable, CheckCircle2, Globe, Router, Wifi, WifiOff } from 'lucide-react';
import { soundEngine } from '../../audio/synth';
import { ISP_PLANS } from '../../data/catalog';
import { InternetStatus, IspPlanId } from '../../types/hardware';

interface NetworkSettingsAppProps {
  internetStatus: InternetStatus;
  wifiEnabled: boolean;
  onToggleWifi: () => void;
  onChangeIspPlan: (plan: IspPlanId) => void;
  onUnlockAchievement: (id: string) => void;
}

export function NetworkSettingsApp({
  internetStatus,
  wifiEnabled,
  onToggleWifi,
  onChangeIspPlan,
  onUnlockAchievement,
}: NetworkSettingsAppProps) {
  return (
    <div className="p-4 sm:p-5 space-y-4 text-sm bg-[#0d121c] text-white h-full overflow-y-auto rig-scroll">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
        <div className="flex items-center gap-2">
          <Globe className="w-5 h-5 text-sky-400" />
          <span className="font-bold text-base">Network &amp; Internet Settings</span>
        </div>
        <div
          className={`flex items-center gap-1.5 text-xs font-mono-tabular font-semibold ${
            internetStatus.connected ? 'text-emerald-400' : 'text-rose-400'
          }`}
        >
          {internetStatus.connected ? (
            <Wifi className="w-4 h-4" />
          ) : (
            <WifiOff className="w-4 h-4" />
          )}
          <span>
            {internetStatus.connected
              ? `Online (${internetStatus.speedMbps} Mbps via ${internetStatus.via.toUpperCase()})`
              : 'Offline'}
          </span>
        </div>
      </div>

      {/* Hardware Link & Wi-Fi Adapter Box */}
      <div className="p-4 bg-[#141d30] border border-white/10 rounded-xl space-y-3">
        <div className="font-semibold text-white flex items-center gap-2">
          <Router className="w-4 h-4 text-sky-400" />
          <span>Router, Ethernet &amp; Wi-Fi Adapter</span>
        </div>

        <div className="grid grid-cols-1 @sm:grid-cols-2 gap-2 text-xs">
          <div className="p-2.5 bg-[#0c1220] border border-white/8 rounded-lg flex items-center justify-between">
            <span className="text-slate-400 flex items-center gap-1.5">
              <Router className="w-3.5 h-3.5 text-amber-400" />
              <span>Desk Router</span>
            </span>
            <span
              className={`font-semibold ${
                internetStatus.routerInstalled ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {internetStatus.routerInstalled
                ? `Up to ${internetStatus.routerSpeedMbps} Mbps`
                : 'Not Installed'}
            </span>
          </div>

          <div className="p-2.5 bg-[#0c1220] border border-white/8 rounded-lg flex items-center justify-between">
            <span className="text-slate-400 flex items-center gap-1.5">
              <Cable className="w-3.5 h-3.5 text-sky-400" />
              <span>LAN Cat6 Cable</span>
            </span>
            <span
              className={`font-semibold ${
                internetStatus.lanConnected ? 'text-emerald-400' : 'text-slate-400'
              }`}
            >
              {internetStatus.lanConnected ? 'Connected' : 'Unplugged'}
            </span>
          </div>
        </div>

        <div className="p-3 bg-[#0c1220] border border-white/8 rounded-lg flex flex-wrap items-center justify-between gap-2 text-xs">
          <div>
            <div className="font-semibold text-white">
              Motherboard Onboard Wi-Fi Radio
            </div>
            <div className="text-slate-400 mt-0.5">
              {internetStatus.moboWifiSupported
                ? 'Dual-band Wi-Fi 6E/7 radio detected on motherboard.'
                : 'This motherboard has no onboard Wi-Fi — plug in the Cat6 LAN Ethernet cable.'}
            </div>
          </div>

          {internetStatus.moboWifiSupported ? (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onToggleWifi();
              }}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-lg font-bold cursor-pointer transition-colors ${
                wifiEnabled
                  ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                  : 'bg-slate-700 text-slate-200 hover:bg-slate-600'
              }`}
            >
              {wifiEnabled ? 'Wi-Fi: ON' : 'Wi-Fi: OFF'}
            </button>
          ) : (
            <span className="px-2.5 py-1 rounded bg-slate-800 text-slate-400 font-mono-tabular">
              LAN Required
            </span>
          )}
        </div>

        {!internetStatus.connected && (
          <div className="px-3 py-2 bg-rose-500/15 border border-rose-400/35 rounded-lg text-rose-200 text-xs">
            {internetStatus.reason}
          </div>
        )}
      </div>

      {/* ISP Plans */}
      <div className="space-y-2.5">
        <div className="font-semibold text-white">
          Broadband ISP Plans (Added to Weekly Bills)
        </div>
        <div className="grid grid-cols-1 gap-2">
          {(['slow', 'fast', 'fiber', 'none'] as IspPlanId[]).map((pKey) => {
            const plan = ISP_PLANS[pKey];
            const active = internetStatus.ispPlan === pKey;
            return (
              <button
                key={pKey}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onChangeIspPlan(pKey);
                  if (pKey === 'fiber') {
                    onUnlockAchievement('fiber_optic');
                  }
                }}
                className={`min-h-[58px] p-3.5 rounded-xl border text-left flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                  active
                    ? 'bg-sky-500/20 border-sky-400 text-white shadow-md'
                    : 'bg-[#121928] border-white/10 text-slate-300 hover:border-white/25'
                }`}
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="font-bold text-white flex flex-wrap items-center gap-2">
                    <span>{plan.label}</span>
                    {pKey === 'fiber' && (
                      <span className="px-2 py-0.5 bg-purple-500/30 border border-purple-400/50 rounded text-[10px] text-purple-200">
                        Max Download Speed
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-400">
                    {pKey === 'none'
                      ? 'Disconnect broadband service (no weekly ISP fee).'
                      : pKey === 'slow'
                        ? `Up to ${plan.speedMbps} Mbps DSL throughput · Basic web & small patches.`
                        : pKey === 'fast'
                          ? `Up to ${plan.speedMbps} Mbps Cable broadband · Smooth downloads & mining.`
                          : `Up to ${plan.speedMbps} Mbps Gigabit Fiber · Instant game & driver downloads.`}
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="font-mono-tabular font-bold text-amber-300">
                    ${plan.weeklyCost}/wk
                  </div>
                  {active && (
                    <div className="text-xs text-emerald-400 flex items-center gap-1 justify-end mt-0.5">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Active</span>
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
