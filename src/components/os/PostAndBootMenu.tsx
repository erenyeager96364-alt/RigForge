import { useEffect, useRef, useState } from 'react';
import { HardDrive, Settings, ShieldAlert, Usb } from 'lucide-react';
import { OsId } from '../../types/hardware';
import { PostDiagnosticResult } from '../../utils/simulation';

interface PostScreenProps {
  diagnostic: PostDiagnosticResult;
  keyboardConnected?: boolean;
  onEnterBios: () => void;
  onEnterBootMenu: () => void;
  onContinueBoot: () => void;
  onPowerOff: () => void;
}

export function PostScreen({
  diagnostic,
  keyboardConnected = true,
  onEnterBios,
  onEnterBootMenu,
  onContinueBoot,
  onPowerOff,
}: PostScreenProps) {
  useEffect(() => {
    if (!keyboardConnected) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        onEnterBios();
      } else if (e.key === 'F12') {
        e.preventDefault();
        onEnterBootMenu();
      } else if (e.key === 'Enter' && diagnostic.postPassed) {
        e.preventDefault();
        onContinueBoot();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    keyboardConnected,
    diagnostic.postPassed,
    onEnterBios,
    onEnterBootMenu,
    onContinueBoot,
  ]);

  const noBootMedia =
    diagnostic.postPassed &&
    diagnostic.firstBootDevice === 'network';
  const noOsOnNvme =
    diagnostic.postPassed &&
    diagnostic.firstBootDevice === 'nvme' &&
    diagnostic.availableOses.length === 0;

  return (
    <div className="w-full h-full bg-[#06090f] text-slate-200 p-4 flex flex-col justify-between gap-3 font-mono-tabular select-none overflow-y-auto rig-scroll">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
          <div>
            <div className="text-amber-400 font-bold text-lg tracking-wide">
              RIGFORGE UEFI POST
            </div>
            <div className="text-xs text-slate-400">
              Hardware Initialization &amp; Diagnostics
            </div>
          </div>
          <div className="text-xs text-right">
            <div className="text-slate-400">POST Beep Status</div>
            <div
              className={`font-semibold text-sm ${
                diagnostic.postPassed ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {diagnostic.beepCode === 'ok'
                ? '1 Short Beep · OK'
                : diagnostic.beepCode === 'no-cpu'
                ? '5 Beeps · CPU Fault'
                : diagnostic.beepCode === 'no-ram'
                ? '3 Beeps · DRAM Fault'
                : diagnostic.beepCode === 'no-gpu'
                ? '1 Long 3 Short · VGA Fault'
                : diagnostic.beepCode === 'psu-trip'
                ? 'PSU OCP Trip'
                : '2 Beeps · Boot Error'}
            </div>
          </div>
        </div>

        <div className="space-y-1.5 text-sm">
          {diagnostic.logs.map((line, i) => (
            <div
              key={i}
              className={
                line.startsWith('[FAIL]')
                  ? 'text-rose-400 font-semibold'
                  : line.startsWith('[WARN]')
                  ? 'text-amber-300'
                  : 'text-slate-300'
              }
            >
              {line}
            </div>
          ))}
        </div>

        {!diagnostic.postPassed && (
          <div className="p-3.5 rounded-lg border border-rose-500/40 bg-rose-500/10 text-sm text-rose-200 space-y-1">
            <div className="font-semibold flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0" />
              <span>{diagnostic.headline}</span>
            </div>
            <div className="text-xs text-rose-300/90">
              EZ-Debug LED: {diagnostic.ledFault} · Install or fix the missing
              component on the workbench, then power on again.
            </div>
          </div>
        )}

        {(noBootMedia || noOsOnNvme) && (
          <div className="p-3.5 rounded-lg border border-amber-500/40 bg-amber-500/10 text-sm text-amber-200 space-y-1">
            <div className="font-semibold">
              {noBootMedia
                ? 'PXE-E61: Media test failure — Network Boot is set #1 in Boot Order.'
                : 'BOOTMGR MISSING: No operating system found on NVMe0.'}
            </div>
            <div className="text-xs text-amber-300/90">
              {noBootMedia
                ? 'Tap Enter BIOS Setup and move NVMe0 (or USB) to Boot Option #1, or tap Boot Menu.'
                : 'Tap Boot Menu to boot from RigForge Live USB Installer, or enter BIOS Setup.'}
            </div>
          </div>
        )}
        {!keyboardConnected && (
          <div className="p-3 rounded-lg border border-amber-500/40 bg-amber-500/10 text-xs text-amber-200">
            USB Keyboard unplugged — DEL / F12 / Enter keys disabled until Keyboard USB cable is plugged in.
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2.5 pt-3 border-t border-white/10 text-sm shrink-0">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onEnterBios}
            className="min-h-[46px] px-4 py-2 bg-[#162035] hover:bg-[#1e2c48] border border-sky-400/40 rounded-lg text-sky-200 font-semibold cursor-pointer"
          >
            [DEL] BIOS Setup
          </button>
          <button
            type="button"
            onClick={onEnterBootMenu}
            className="min-h-[46px] px-4 py-2 bg-[#162035] hover:bg-[#1e2c48] border border-white/20 rounded-lg text-slate-200 font-semibold cursor-pointer"
          >
            [F12] Boot Menu
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onPowerOff}
            className="min-h-[46px] px-4 py-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-200 font-medium cursor-pointer"
          >
            Power Off
          </button>
          {diagnostic.postPassed && (
            <button
              type="button"
              onClick={onContinueBoot}
              className="min-h-[46px] px-5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-lg cursor-pointer"
            >
              Continue Boot →
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

interface BootMenuScreenProps {
  availableOses: OsId[];
  defaultBootOs: OsId;
  hasSsd: boolean;
  keyboardConnected?: boolean;
  onBootOs: (os: OsId) => void;
  onBootUsb: () => void;
  onEnterBios: () => void;
}

export function BootMenuScreen({
  availableOses,
  defaultBootOs,
  hasSsd,
  keyboardConnected = true,
  onBootOs,
  onBootUsb,
  onEnterBios,
}: BootMenuScreenProps) {
  const options: {
    id: string;
    label: string;
    detail: string;
    action: () => void;
    kind: 'os' | 'usb' | 'bios';
  }[] = [];

  const orderedOses = [...availableOses].sort((a, b) =>
    a === defaultBootOs ? -1 : b === defaultBootOs ? 1 : 0,
  );

  for (const os of orderedOses) {
    options.push({
      id: os,
      label: os === 'pane-os' ? 'Pane OS 12 Pro (NVMe0)' : 'Tux Lab 24.04 LTS (NVMe0)',
      detail:
        os === defaultBootOs
          ? 'Default RigBoot UEFI Partition'
          : 'Secondary Dual-Boot Partition',
      action: () => onBootOs(os),
      kind: 'os',
    });
  }

  options.push({
    id: 'usb',
    label: 'RigForge Live USB Installer (32GB)',
    detail: hasSsd
      ? 'Install Pane OS, Tux Lab, or configure Dual Boot'
      : 'Inspect installer (NVMe SSD required to install)',
    action: onBootUsb,
    kind: 'usb',
  });

  options.push({
    id: 'bios',
    label: 'Enter RigForge UEFI BIOS Setup',
    detail: 'Configure Boot Order, Overclock, XMP & Fan Curves',
    action: onEnterBios,
    kind: 'bios',
  });

  const [selected, setSelected] = useState(0);
  const optionsRef = useRef(options);
  optionsRef.current = options;
  const selectedRef = useRef(selected);
  selectedRef.current = selected;

  useEffect(() => {
    if (!keyboardConnected) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const opts = optionsRef.current;
      if (opts.length === 0) return;
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelected((s) => (s - 1 + opts.length) % opts.length);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelected((s) => (s + 1) % opts.length);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        opts[selectedRef.current]?.action();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [keyboardConnected]);

  return (
    <div className="w-full h-full bg-[#080d18] text-slate-100 flex items-center justify-center p-4 font-mono-tabular overflow-y-auto rig-scroll">
      <div className="w-full max-w-xl bg-[#0d1629] border border-sky-400/35 rounded-xl p-5 space-y-4 shadow-2xl">
        <div className="border-b border-white/10 pb-2.5">
          <div className="text-amber-400 font-bold text-lg">
            RigForge Boot Manager (RigBoot)
          </div>
          <div className="text-xs text-slate-400 mt-0.5">
            Tap an operating system or bootable device
          </div>
        </div>

        <div className="space-y-2.5">
          {options.map((opt, idx) => (
            <button
              key={opt.id}
              type="button"
              onMouseEnter={() => setSelected(idx)}
              onClick={opt.action}
              className={`w-full min-h-[54px] text-left px-4 py-2.5 rounded-lg border transition-colors flex items-center gap-3 cursor-pointer ${
                selected === idx
                  ? 'bg-amber-500 text-slate-950 border-amber-400'
                  : 'bg-[#09101f] text-slate-200 border-white/15 hover:border-white/30'
              }`}
            >
              {opt.kind === 'os' ? (
                <HardDrive className="w-5 h-5 shrink-0" />
              ) : opt.kind === 'usb' ? (
                <Usb className="w-5 h-5 shrink-0" />
              ) : (
                <Settings className="w-5 h-5 shrink-0" />
              )}
              <div className="min-w-0">
                <div className="text-sm font-bold">{opt.label}</div>
                <div
                  className={`text-xs ${
                    selected === idx ? 'text-slate-900 font-medium' : 'text-slate-400'
                  }`}
                >
                  {opt.detail}
                </div>
              </div>
            </button>
          ))}
        </div>

        <div className="text-xs text-slate-400 flex justify-between pt-2 border-t border-white/10">
          <span>
            {keyboardConnected
              ? 'Arrows: Highlight · Enter / Tap: Boot'
              : 'USB Keyboard unplugged · Tap option'}
          </span>
          <span>RigBoot v2.4</span>
        </div>
      </div>
    </div>
  );
}

