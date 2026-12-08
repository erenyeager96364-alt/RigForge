import { memo } from 'react';
import { ArrowRight, Briefcase, CheckCircle2, Wrench } from 'lucide-react';
import { CLIENT_CONTRACTS } from '../data/catalog';
import { ClientContract, GameMode } from '../types/hardware';
import { PWAInstallButton } from './PWAInstallButton';

interface TitleScreenProps {
  mode: GameMode;
  onSelectMode: (mode: GameMode) => void;
  selectedContractId: string;
  onSelectContract: (id: string) => void;
  completedContracts: string[];
  careerEarnings: number;
  onStart: (chosenMode?: GameMode) => void;
}

export const TitleScreen = memo(function TitleScreen({
  mode,
  onSelectMode,
  selectedContractId,
  onSelectContract,
  completedContracts,
  careerEarnings,
  onStart,
}: TitleScreenProps) {
  const activeContract: ClientContract =
    CLIENT_CONTRACTS.find((c) => c.id === selectedContractId) ??
    CLIENT_CONTRACTS[0];

  return (
    <div className="absolute inset-0 z-20 flex flex-col justify-between pointer-events-none">
      {/* Subtle left-side contrast gradient scrim over live 3D showcase */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(11,14,20,0.94) 0%, rgba(11,14,20,0.78) 46%, rgba(11,14,20,0.14) 76%, rgba(11,14,20,0) 100%)',
        }}
      />

      <div className="relative z-10 flex-1 min-h-0 flex items-center px-4 sm:px-8 lg:px-14 overflow-y-auto rig-scroll py-3">
        <div className="max-w-2xl w-full pointer-events-auto space-y-3 my-auto">
          {/* Bespoke SVG Title Lockup */}
          <div className="space-y-2.5">
            <svg
              viewBox="0 0 380 68"
              className="w-64 sm:w-76 h-auto block"
              aria-label="RigForge"
            >
              <g transform="translate(2, 6)">
                <rect
                  x="2"
                  y="2"
                  width="52"
                  height="52"
                  rx="8"
                  fill="#151a23"
                  stroke="#f59e0b"
                  strokeWidth="2.5"
                />
                <rect
                  x="15"
                  y="15"
                  width="26"
                  height="26"
                  rx="3"
                  fill="#f59e0b"
                  fillOpacity="0.18"
                  stroke="#fbbf24"
                  strokeWidth="1.75"
                />
                <rect x="23" y="23" width="10" height="10" rx="1.5" fill="#f59e0b" />
                <path
                  d="M16 2V8 M28 2V8 M40 2V8 M16 48V54 M28 48V54 M40 48V54 M2 16H8 M2 28H8 M2 40H8 M48 16H54 M48 28H54 M48 40H54"
                  stroke="#94a3b8"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </g>
              <text
                x="72"
                y="43"
                fill="#f8fafc"
                fontFamily="Plus Jakarta Sans, sans-serif"
                fontWeight="700"
                fontSize="38"
                letterSpacing="-0.02em"
              >
                RIG
              </text>
              <text
                x="144"
                y="43"
                fill="#f59e0b"
                fontFamily="Plus Jakarta Sans, sans-serif"
                fontWeight="700"
                fontSize="38"
                letterSpacing="-0.02em"
              >
                FORGE
              </text>
              <text
                x="74"
                y="60"
                fill="#94a3b8"
                fontFamily="JetBrains Mono, monospace"
                fontWeight="500"
                fontSize="11"
                letterSpacing="0.14em"
              >
                3D PC BUILDING SIMULATOR
              </text>
            </svg>

            <p className="text-slate-300 text-xs sm:text-sm leading-relaxed max-w-xl">
              Assemble custom ATX rigs and desk peripherals in real-time 3D. Verify
              compatibility, configure BIOS &amp; dual-boot OSes, and benchmark live telemetry.
            </p>
          </div>

          {/* Two Primary Mode Options: Career & Sandbox (always side-by-side landscape) */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onSelectMode('career')}
              className={`text-left p-3 rounded-xl border transition-colors cursor-pointer space-y-1 ${
                mode === 'career'
                  ? 'bg-[#171d29] border-amber-400 text-white'
                  : 'bg-[#11151d]/90 border-white/10 text-slate-300 hover:border-white/25'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 font-semibold text-base text-white">
                  <Briefcase
                    className={`w-4 h-4 ${
                      mode === 'career' ? 'text-amber-400' : 'text-slate-400'
                    }`}
                  />
                  Career
                </span>
                <span className="font-mono-tabular text-xs text-amber-400">
                  ${careerEarnings.toLocaleString()} earned
                </span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Complete client build contracts under strict budgets and FPS
                targets to earn rewards.
              </p>
            </button>

            <button
              type="button"
              onClick={() => onSelectMode('sandbox')}
              className={`text-left p-3 rounded-xl border transition-colors cursor-pointer space-y-1 ${
                mode === 'sandbox'
                  ? 'bg-[#171d29] border-amber-400 text-white'
                  : 'bg-[#11151d]/90 border-white/10 text-slate-300 hover:border-white/25'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 font-semibold text-base text-white">
                  <Wrench
                    className={`w-4 h-4 ${
                      mode === 'sandbox' ? 'text-amber-400' : 'text-slate-400'
                    }`}
                  />
                  Sandbox
                </span>
                <span className="font-mono-tabular text-xs text-slate-400">
                  Unlimited
                </span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Free build with every tower part &amp; desk peripheral unlocked,
                full ARGB tuning, and stress tests.
              </p>
            </button>
          </div>

          {/* Career Contract Selector (horizontal 2-column landscape layout) */}
          {mode === 'career' && (
            <div className="bg-[#12161f]/95 border border-white/10 rounded-xl p-3 grid grid-cols-1 sm:grid-cols-[1.05fr_1fr] gap-3">
              <div className="grid grid-cols-2 gap-1 max-h-28 overflow-y-auto rig-scroll pr-1 content-start">
                {CLIENT_CONTRACTS.map((c, idx) => {
                  const isDone = completedContracts.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => onSelectContract(c.id)}
                      className={`inline-flex items-center justify-between gap-1 px-2 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        selectedContractId === c.id
                          ? 'bg-white/15 text-white border border-amber-400/70'
                          : 'bg-white/5 text-slate-400 hover:text-slate-200 border border-transparent'
                      }`}
                    >
                      <span className="truncate flex items-center gap-1">
                        {isDone && (
                          <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                        )}
                        <span className="truncate">
                          0{idx + 1}. {c.clientName}
                        </span>
                      </span>
                      <span className="text-[10px] font-mono-tabular text-amber-400/80 shrink-0">
                        {c.scenario === 'hardware-build' ? 'RIG' : 'FIX'}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="space-y-1 sm:border-l sm:border-white/8 sm:pl-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs sm:text-sm font-semibold text-white truncate">
                    {activeContract.title}
                  </div>
                  <span className="font-mono-tabular text-xs text-emerald-400 font-medium shrink-0">
                    Reward +${activeContract.reward}
                  </span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {activeContract.brief}
                </p>
                <div className="pt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400 font-mono-tabular">
                  {activeContract.scenario === 'hardware-build' ? (
                    <>
                      <span>Budget ${activeContract.maxBudget.toLocaleString()}</span>
                      <span aria-hidden="true">·</span>
                      <span>Target {activeContract.minFps1440p}+ FPS</span>
                      <span aria-hidden="true">·</span>
                      <span>Score {activeContract.minScore.toLocaleString()}+</span>
                      {activeContract.minRamGb && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{activeContract.minRamGb}GB+ RAM</span>
                        </>
                      )}
                      {activeContract.minStorageTb && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{activeContract.minStorageTb}TB+ SSD</span>
                        </>
                      )}
                      {activeContract.requiresPeripherals && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-sky-300">+ All 4 Peripherals</span>
                        </>
                      )}
                    </>
                  ) : (
                    <>
                      <span className="text-sky-300">Customer Rig Pre-Installed</span>
                      {activeContract.requiredOs && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>OS: {activeContract.requiredOs === 'pane-os' ? 'Pane OS' : 'Tux Lab'}</span>
                        </>
                      )}
                      {activeContract.requiresDualBoot && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Pane OS + Tux Lab Dual Boot</span>
                        </>
                      )}
                      {activeContract.requiresCleanDrivers && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Clean Drivers</span>
                        </>
                      )}
                      {activeContract.requiresZeroMalware && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Zero Threats</span>
                        </>
                      )}
                      {activeContract.requiresNvmeFirstBoot && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>NVMe Boot #1</span>
                        </>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Primary Start CTA + Android / App Install */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onStart(mode)}
              className="inline-flex items-center gap-2.5 px-6 py-2.5 bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-slate-950 font-semibold text-sm sm:text-base rounded-lg transition-colors cursor-pointer"
            >
              <span>
                {mode === 'career' ? 'Start Career Contract' : 'Start Sandbox'}
              </span>
              <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
            <PWAInstallButton />
          </div>
        </div>
      </div>

      {/* Single Flat Control Hint Line */}
      <div className="relative z-10 px-4 sm:px-8 lg:px-14 py-2.5 flex items-center justify-between text-[11px] sm:text-xs text-slate-400 font-mono-tabular">
        <span>
          Drag Orbit · Scroll Zoom · Click 3D Part · 1-7 Slots · H Toggle Dock
        </span>
      </div>
    </div>
  );
});
