import { useEffect, useState } from 'react';
import { HardDrive, Settings, ShieldAlert, Usb } from 'lucide-react';
import { OsId } from '../../types/hardware';
import { PostDiagnosticResult } from '../../utils/simulation';

interface PostScreenProps {
  diagnostic: PostDiagnosticResult;
  onEnterBios: () => void;
  onEnterBootMenu: () => void;
  onContinueBoot: () => void;
  onPowerOff: () => void;
}

export function PostScreen({
  diagnostic,
  onEnterBios,
  onEnterBootMenu,
  onContinueBoot,
  onPowerOff,
}: PostScreenProps) {
  useEffect(() => {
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
  }, [diagnostic.postPassed, onEnterBios, onEnterBootMenu, onContinueBoot]);

  const noBootMedia =
    diagnostic.postPassed &&
    diagnostic.firstBootDevice === 'network';
  const noOsOnNvme =
    diagnostic.postPassed &&
    diagnostic.firstBootDevice === 'nvme' &&
    diagnostic.availableOses.length === 0;

  return (
    <div className="w-full h-full bg-[#06090f] text-slate-200 p-4 flex flex-col justify-between font-mono-tabular select-none overflow-y-auto rig-scroll">
      <div className="space-y-3">
        <div className="flex items-center justify-between border-b border-white/10 pb-2">
          <div>
            <div className="text-amber-400 font-bold text-base tracking-wide">
              RIGFORGE UEFI POST
            </div>
            <div className="text-xs text-slate-400">
              Hardware Initialization &amp; Diagnostics
            </div>
          </div>
          <div className="text-xs text-right">
            <div className="text-slate-400">POST Beep Status</div>
            <div
              className={
                diagnostic.postPassed ? 'text-emerald-400' : 'text-rose-400'
              }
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

        <div className="space-y-1.5 text-xs">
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
          <div className="p-3.5 rounded border border-rose-500/40 bg-rose-500/10 text-xs text-rose-200 space-y-1">
            <div className="font-semibold flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-400" />
              <span>{diagnostic.headline}</span>
            </div>
            <div className="text-rose-300/80">
              EZ-Debug LED: {diagnostic.ledFault} · Install or fix the missing
              component on the workbench, then power on again.
            </div>
          </div>
        )}

        {(noBootMedia || noOsOnNvme) && (
          <div className="p-3.5 rounded border border-amber-500/40 bg-amber-500/10 text-xs text-amber-200 space-y-1">
            <div className="font-semibold">
              {noBootMedia
                ? 'PXE-E61: Media test failure — Network Boot is set #1 in Boot Order.'
                : 'BOOTMGR MISSING: No operating system found on NVMe0.'}
            </div>
            <div className="text-amber-300/90">
              {noBootMedia
                ? 'Press DEL to enter BIOS Setup and move NVMe0 (or USB) to Boot Option #1, or press F12 to pick a boot device.'
                : 'Press F12 to boot from RigForge Live USB Installer, or enter BIOS Setup.'}
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-white/10 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onEnterBios}
            className="px-3.5 py-2 bg-[#162035] hover:bg-[#1e2c48] border border-sky-400/35 rounded text-sky-200 font-semibold cursor-pointer"
          >
            [DEL] Enter BIOS Setup
          </button>
          <button
            type="button"
            onClick={onEnterBootMenu}
            className="px-3.5 py-2 bg-[#162035] hover:bg-[#1e2c48] border border-white/15 rounded text-slate-200 font-semibold cursor-pointer"
          >
            [F12] Boot Menu
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onPowerOff}
            className="px-3 py-2 bg-slate-800 hover:bg-slate-700 rounded text-slate-300 cursor-pointer"
          >
            Power Off
          </button>
          {diagnostic.postPassed && (
            <button
              type="button"
              onClick={onContinueBoot}
              className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded cursor-pointer"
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
  onBootOs: (os: OsId) => void;
  onBootUsb: () => void;
  onEnterBios: () => void;
}

export function BootMenuScreen({
  availableOses,
  defaultBootOs,
  hasSsd,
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

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelected((s) => (s - 1 + options.length) % options.length);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelected((s) => (s + 1) % options.length);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        options[selected]?.action();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  return (
    <div className="w-full h-full bg-[#080d18] text-slate-100 flex items-center justify-center p-6 font-mono-tabular">
      <div className="w-full max-w-lg bg-[#0d1629] border border-sky-400/30 rounded-lg p-6 space-y-5 shadow-2xl">
        <div className="border-b border-white/10 pb-3">
          <div className="text-amber-400 font-bold text-base">
            RigForge Boot Manager (RigBoot)
          </div>
          <div className="text-xs text-slate-400 mt-1">
            Select an operating system or bootable device
          </div>
        </div>

        <div className="space-y-2">
          {options.map((opt, idx) => (
            <button
              key={opt.id}
              type="button"
              onMouseEnter={() => setSelected(idx)}
              onClick={opt.action}
              className={`w-full text-left p-3 rounded-md border transition-colors flex items-center gap-3 cursor-pointer ${
                selected === idx
                  ? 'bg-amber-500 text-slate-950 border-amber-400'
                  : 'bg-[#09101f] text-slate-200 border-white/10 hover:border-white/25'
              }`}
            >
              {opt.kind === 'os' ? (
                <HardDrive className="w-4 h-4 shrink-0" />
              ) : opt.kind === 'usb' ? (
                <Usb className="w-4 h-4 shrink-0" />
              ) : (
                <Settings className="w-4 h-4 shrink-0" />
              )}
              <div className="min-w-0">
                <div className="text-xs font-bold">{opt.label}</div>
                <div
                  className={`text-[11px] ${
                    selected === idx ? 'text-slate-900' : 'text-slate-400'
                  }`}
                >
                  {opt.detail}
                </div>
              </div>
            </button>
          ))}
        </div>

        <div className="text-[11px] text-slate-400 flex justify-between pt-2 border-t border-white/10">
          <span>Arrows: Highlight · Enter / Click: Boot</span>
          <span>RigBoot v2.4</span>
        </div>
      </div>
    </div>
  );
}
