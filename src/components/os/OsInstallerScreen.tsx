import {
  CheckCircle2,
  Cpu,
  HardDrive,
  Layers,
  Plus,
  RefreshCw,
  Trash2,
  Usb,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  BiosSettings,
  DiskPartition,
  OsId,
  StorageDrive,
} from '../../types/hardware';

interface OsInstallerScreenProps {
  hasSsd: boolean;
  drives: StorageDrive[];
  bios: BiosSettings;
  defaultBootOs: OsId;
  onUpdateDrives: (nextDrives: StorageDrive[], nextDefaultOs: OsId) => void;
  onFinishAndReboot: (targetOs: OsId | 'boot-menu', makeNvmeFirst: boolean) => void;
  onExitToBios: () => void;
}

export function OsInstallerScreen({
  hasSsd,
  drives,
  bios,
  defaultBootOs,
  onUpdateDrives,
  onFinishAndReboot,
  onExitToBios,
}: OsInstallerScreenProps) {
  const [step, setStep] = useState<'os' | 'disk' | 'installing' | 'done'>('os');
  const [targetOs, setTargetOs] = useState<OsId>('pane-os');
  const [installMode, setInstallMode] = useState<'alongside' | 'clean'>(
    'alongside',
  );
  const [selectedDriveId, setSelectedDriveId] = useState<'nvme0' | 'usb0'>(
    'nvme0',
  );
  const [selectedPartId, setSelectedPartId] = useState<string | null>(null);
  const [newPartSizeGb, setNewPartSizeGb] = useState<number>(250);
  const [newPartFs, setNewPartFs] = useState<'NTFS' | 'ext4' | 'FAT32'>('NTFS');
  const [progress, setProgress] = useState(0);
  const [logLines, setLogLines] = useState<string[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const nvme = drives.find((d) => d.id === 'nvme0') ?? drives[0];
  const selectedDrive =
    drives.find((d) => d.id === selectedDriveId) ?? nvme;
  const usedAllocatedGb = selectedDrive.partitions.reduce(
    (sum, p) => sum + p.sizeGb,
    0,
  );
  const unallocatedGb = Math.max(0, selectedDrive.totalGb - usedAllocatedGb);

  useEffect(() => {
    setNewPartFs(targetOs === 'pane-os' ? 'NTFS' : 'ext4');
  }, [targetOs]);

  const updateNvmePartitions = (nextParts: DiskPartition[], nextDefault?: OsId) => {
    const nextDrives = drives.map((d) =>
      d.id === 'nvme0' ? { ...d, partitions: nextParts } : d,
    );
    onUpdateDrives(nextDrives, nextDefault ?? defaultBootOs);
  };

  const handleCreatePartition = () => {
    setErrorMsg(null);
    if (selectedDriveId !== 'nvme0') {
      setErrorMsg('USB0 installer media is read-only.');
      return;
    }
    if (unallocatedGb < 40) {
      setErrorMsg(
        'Not enough unallocated space (minimum 40GB required). Delete or shrink a partition first.',
      );
      return;
    }
    const clampedSize = Math.max(40, Math.min(unallocatedGb, newPartSizeGb));
    const newId = `p-${Date.now().toString(36).slice(-4)}`;
    const nextParts: DiskPartition[] = [
      ...nvme.partitions,
      {
        id: newId,
        label: newPartFs === 'FAT32' ? 'EFI / Shared' : 'New Volume',
        sizeGb: clampedSize,
        usedGb: 0.1,
        fs: newPartFs,
        bootable: false,
      },
    ];
    updateNvmePartitions(nextParts);
    setSelectedPartId(newId);
  };

  const handleFormatPartition = (partId: string) => {
    setErrorMsg(null);
    if (selectedDriveId !== 'nvme0') return;
    const targetFs: DiskPartition['fs'] =
      targetOs === 'pane-os' ? 'NTFS' : 'ext4';
    const nextParts: DiskPartition[] = nvme.partitions.map((p) =>
      p.id === partId
        ? {
            ...p,
            fs: p.fs === 'FAT32' ? ('FAT32' as const) : targetFs,
            usedGb: 0.1,
            os: undefined,
            label: p.fs === 'FAT32' ? p.label : `Formatted (${targetFs})`,
          }
        : p,
    );
    updateNvmePartitions(nextParts);
  };

  const handleDeletePartition = (partId: string) => {
    setErrorMsg(null);
    if (selectedDriveId !== 'nvme0') return;
    const nextParts = nvme.partitions.filter((p) => p.id !== partId);
    updateNvmePartitions(nextParts);
    if (selectedPartId === partId) setSelectedPartId(null);
  };

  const handleShrinkForDualBoot = () => {
    setErrorMsg(null);
    if (!hasSsd) return;
    const total = nvme.totalGb;
    const half = Math.floor((total - 4) / 2);
    // Keep existing OS if present and split space cleanly for dual boot
    const existingOsPart = nvme.partitions.find((p) => p.os && p.os !== targetOs);
    if (existingOsPart) {
      const efi =
        nvme.partitions.find((p) => p.fs === 'FAT32') ?? {
          id: 'p1',
          label: 'EFI System',
          sizeGb: 2,
          usedGb: 0.4,
          fs: 'FAT32' as const,
          bootable: true,
        };
      const newPartId = `p-${targetOs}`;
      const nextParts: DiskPartition[] = [
        efi,
        {
          ...existingOsPart,
          sizeGb: half,
        },
        {
          id: newPartId,
          label: targetOs === 'pane-os' ? 'Pane OS System' : 'Tux Lab Root',
          sizeGb: total - efi.sizeGb - half,
          usedGb: 0.2,
          fs: targetOs === 'pane-os' ? 'NTFS' : 'ext4',
          bootable: true,
        },
      ];
      updateNvmePartitions(nextParts);
      setSelectedPartId(newPartId);
    } else {
      const nextParts: DiskPartition[] = [
        {
          id: 'p1',
          label: 'EFI System',
          sizeGb: 2,
          usedGb: 0.4,
          fs: 'FAT32',
          bootable: true,
        },
        {
          id: 'p-target',
          label: targetOs === 'pane-os' ? 'Pane OS System' : 'Tux Lab Root',
          sizeGb: total - 2,
          usedGb: 0.2,
          fs: targetOs === 'pane-os' ? 'NTFS' : 'ext4',
          bootable: true,
        },
      ];
      updateNvmePartitions(nextParts);
      setSelectedPartId('p-target');
    }
  };

  const handleStartInstall = () => {
    setErrorMsg(null);
    if (!hasSsd) {
      setErrorMsg('No NVMe SSD installed on the motherboard. Return to desk and install an SSD.');
      return;
    }
    if (selectedDriveId !== 'nvme0') {
      setErrorMsg('Cannot install onto USB installer media. Select NVMe0.');
      return;
    }

    let preparedParts = [...nvme.partitions];
    if (installMode === 'clean' || preparedParts.length === 0) {
      const targetId = `p-${targetOs}`;
      preparedParts = [
        {
          id: 'p1',
          label: 'EFI System',
          sizeGb: 2,
          usedGb: 0.4,
          fs: 'FAT32',
          bootable: true,
        },
        {
          id: targetId,
          label: targetOs === 'pane-os' ? 'Pane OS System' : 'Tux Lab Root',
          sizeGb: nvme.totalGb - 2,
          usedGb: targetOs === 'pane-os' ? 62 : 26,
          fs: targetOs === 'pane-os' ? 'NTFS' : 'ext4',
          os: targetOs,
          bootable: true,
        },
      ];
    } else {
      // Check if chosen partition exists or create from unallocated
      let targetPart = preparedParts.find(
        (p) => p.id === selectedPartId && p.fs !== 'FAT32',
      );
      if (!targetPart && unallocatedGb >= 40) {
        const created: DiskPartition = {
          id: `p-${targetOs}`,
          label: targetOs === 'pane-os' ? 'Pane OS System' : 'Tux Lab Root',
          sizeGb: unallocatedGb,
          usedGb: targetOs === 'pane-os' ? 62 : 26,
          fs: targetOs === 'pane-os' ? 'NTFS' : 'ext4',
          os: targetOs,
          bootable: true,
        };
        if (!preparedParts.some((p) => p.fs === 'FAT32')) {
          created.sizeGb = Math.max(38, created.sizeGb - 2);
          preparedParts.unshift({
            id: 'p1',
            label: 'EFI System',
            sizeGb: 2,
            usedGb: 0.4,
            fs: 'FAT32',
            bootable: true,
          });
        }
        preparedParts.push(created);
      } else if (targetPart) {
        preparedParts = preparedParts.map((p) =>
          p.id === targetPart!.id
            ? {
                ...p,
                label:
                  targetOs === 'pane-os' ? 'Pane OS System' : 'Tux Lab Root',
                fs: targetOs === 'pane-os' ? 'NTFS' : 'ext4',
                usedGb: Math.min(
                  p.sizeGb - 5,
                  targetOs === 'pane-os' ? 62 : 26,
                ),
                os: targetOs,
                bootable: true,
              }
            : p,
        );
      } else {
        setErrorMsg(
          'Select an empty/target partition, click "Auto-Prepare Dual Boot", or choose Clean Wipe Install.',
        );
        return;
      }
    }

    updateNvmePartitions(preparedParts, targetOs);
    setStep('installing');
    setProgress(0);
    setLogLines(['[USB0] Verified RigForge OS installation image integrity.']);
  };

  useEffect(() => {
    if (step !== 'installing') return;
    const osTitle = targetOs === 'pane-os' ? 'Pane OS 12 Pro' : 'Tux Lab 24.04 LTS';
    const milestones = [
      { pct: 18, text: '[DISK] Writing GPT partition table & EFI System partition...' },
      { pct: 40, text: `[FS] Formatting target volume (${targetOs === 'pane-os' ? 'NTFS' : 'ext4'})...` },
      { pct: 68, text: `[COPY] Expanding ${osTitle} kernel & system packages...` },
      { pct: 88, text: '[BOOT] Updating RigBoot UEFI dual-boot entries...' },
      { pct: 100, text: `[DONE] ${osTitle} installation complete.` },
    ];

    let current = 0;
    const timer = window.setInterval(() => {
      current = Math.min(100, current + 4);
      setProgress(current);
      const reached = milestones.filter((m) => m.pct <= current);
      setLogLines([
        '[USB0] Verified RigForge OS installation image integrity.',
        ...reached.map((m) => m.text),
      ]);
      if (current >= 100) {
        window.clearInterval(timer);
        setStep('done');
      }
    }, 85);

    return () => window.clearInterval(timer);
  }, [step, targetOs]);

  const installedOses = nvme.partitions
    .map((p) => p.os)
    .filter((x): x is OsId => Boolean(x));
  const isDualBootNow =
    installedOses.includes('pane-os') && installedOses.includes('tux-lab');

  return (
    <div className="w-full h-full bg-[#0c1322] text-slate-100 flex flex-col overflow-hidden">
      {/* Top Installer Header */}
      <div className="bg-[#111b30] border-b border-sky-400/20 px-4 py-2 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Usb className="w-4 h-4 text-sky-400" />
          <span className="font-bold text-sm text-white">
            RigForge Live USB Installer
          </span>
          <span className="text-xs text-slate-400 font-mono-tabular">
            v2.4 · USB0
          </span>
        </div>
        <button
          type="button"
          onClick={onExitToBios}
          className="px-3 py-1 bg-slate-800 hover:bg-slate-700 border border-white/10 rounded text-xs text-slate-200 cursor-pointer"
        >
          Open BIOS
        </button>
      </div>

      <div className="flex-1 overflow-y-auto rig-scroll p-4 space-y-3">
        {step === 'os' && (
          <div className="max-w-3xl mx-auto space-y-4">
            <div>
              <h2 className="text-lg font-bold text-white">
                1. Choose Operating System &amp; Install Mode
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Install Pane OS, Tux Lab Linux, or configure both side-by-side
                with RigBoot Dual Boot.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setTargetOs('pane-os')}
                className={`text-left p-4 rounded-xl border transition-colors cursor-pointer space-y-1.5 ${
                  targetOs === 'pane-os'
                    ? 'bg-sky-500/15 border-sky-400 text-white'
                    : 'bg-[#10192d] border-white/10 text-slate-300 hover:border-white/25'
                }`}
              >
                <div className="font-bold text-sm text-white">
                  Pane OS 12 Pro
                </div>
                <div className="text-xs text-slate-400">
                  Windowed desktop environment, File Explorer, Task &amp; Device
                  Manager, Driver Installer, RigWeb Shop, and all 7 RigForge apps.
                </div>
              </button>

              <button
                type="button"
                onClick={() => setTargetOs('tux-lab')}
                className={`text-left p-4 rounded-xl border transition-colors cursor-pointer space-y-1.5 ${
                  targetOs === 'tux-lab'
                    ? 'bg-amber-500/15 border-amber-400 text-white'
                    : 'bg-[#10192d] border-white/10 text-slate-300 hover:border-white/25'
                }`}
              >
                <div className="font-bold text-sm text-white">
                  Tux Lab 24.04 LTS
                </div>
                <div className="text-xs text-slate-400">
                  Developer Linux desktop with full virtual filesystem terminal
                  (ls, cd, apt, lscpu, lsblk, sensors, neofetch) and all 7 apps.
                </div>
              </button>
            </div>

            <div className="bg-[#10192d] border border-white/10 rounded-xl p-4 space-y-2.5">
              <div className="text-xs font-semibold text-slate-200">
                Installation Type
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setInstallMode('alongside')}
                  className={`p-3 rounded-lg border text-left text-xs cursor-pointer ${
                    installMode === 'alongside'
                      ? 'bg-emerald-500/15 border-emerald-400 text-white'
                      : 'bg-[#0b1220] border-white/10 text-slate-400'
                  }`}
                >
                  <div className="font-semibold text-white">
                    Custom / Dual-Boot Partition
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Keep existing partitions and install alongside for Dual Boot
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setInstallMode('clean')}
                  className={`p-3 rounded-lg border text-left text-xs cursor-pointer ${
                    installMode === 'clean'
                      ? 'bg-amber-500/15 border-amber-400 text-white'
                      : 'bg-[#0b1220] border-white/10 text-slate-400'
                  }`}
                >
                  <div className="font-semibold text-white">
                    Clean Wipe &amp; Format Drive
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Erase NVMe0 and dedicate full drive to chosen OS
                  </div>
                </button>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setStep('disk')}
                className="px-5 py-2 bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs rounded-lg cursor-pointer"
              >
                Continue to Drive Partitioning →
              </button>
            </div>
          </div>
        )}

        {step === 'disk' && (
          <div className="max-w-4xl mx-auto space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-white">
                  2. Select Drive, Partition &amp; Format
                </h2>
                <p className="text-xs text-slate-400">
                  Target OS:{' '}
                  <span className="text-sky-300 font-semibold">
                    {targetOs === 'pane-os'
                      ? 'Pane OS 12 Pro (NTFS)'
                      : 'Tux Lab 24.04 LTS (ext4)'}
                  </span>
                </p>
              </div>
              {hasSsd && installMode === 'alongside' && (
                <button
                  type="button"
                  onClick={handleShrinkForDualBoot}
                  className="px-3 py-1.5 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 rounded-lg text-xs font-semibold text-emerald-300 flex items-center gap-1.5 cursor-pointer"
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Auto-Prepare Dual Boot Partitions</span>
                </button>
              )}
            </div>

            {!hasSsd && (
              <div className="p-3 rounded-lg bg-rose-500/15 border border-rose-400/35 text-xs text-rose-200">
                No internal NVMe SSD detected. Minimize the display to Desk and
                install an SSD in slot 05 before installing an OS.
              </div>
            )}

            {errorMsg && (
              <div className="p-3 rounded-lg bg-rose-500/15 border border-rose-400/35 text-xs text-rose-200">
                {errorMsg}
              </div>
            )}

            {/* Physical Drive Selector */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {drives.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setSelectedDriveId(d.id)}
                  className={`p-3 rounded-lg border text-left flex items-center justify-between cursor-pointer ${
                    selectedDriveId === d.id
                      ? 'bg-sky-500/15 border-sky-400'
                      : 'bg-[#10192d] border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    {d.id === 'nvme0' ? (
                      <HardDrive className="w-4 h-4 text-amber-400" />
                    ) : (
                      <Usb className="w-4 h-4 text-sky-400" />
                    )}
                    <div>
                      <div className="text-xs font-semibold text-white">
                        {d.name}
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono-tabular">
                        {d.bus} · {d.totalGb} GB
                      </div>
                    </div>
                  </div>
                  <span className="text-[11px] font-mono-tabular text-slate-300">
                    {d.partitions.length} parts
                  </span>
                </button>
              ))}
            </div>

            {/* Partitions List + Create/Format Controls */}
            <div className="bg-[#10192d] border border-white/10 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-white">
                  Partitions on {selectedDrive.id.toUpperCase()}
                </span>
                <span className="font-mono-tabular text-slate-400">
                  Unallocated: {unallocatedGb} GB / {selectedDrive.totalGb} GB
                </span>
              </div>

              <div className="space-y-1.5">
                {selectedDrive.partitions.length === 0 ? (
                  <div className="p-4 text-center text-xs text-slate-400 bg-[#0b1220] rounded border border-dashed border-white/10">
                    Drive is completely unallocated ({selectedDrive.totalGb} GB free).
                    Create a partition below or click Install to auto-format.
                  </div>
                ) : (
                  selectedDrive.partitions.map((p) => (
                    <div
                      key={p.id}
                      onClick={() => setSelectedPartId(p.id)}
                      className={`p-2.5 rounded-lg border flex flex-wrap items-center justify-between gap-2 text-xs cursor-pointer ${
                        selectedPartId === p.id
                          ? 'bg-sky-500/15 border-amber-400'
                          : 'bg-[#0b1220] border-white/10 hover:border-white/25'
                      }`}
                    >
                      <div>
                        <span className="font-semibold text-white">
                          {p.label}
                        </span>
                        <span className="mx-2 text-slate-600">·</span>
                        <span className="font-mono-tabular text-slate-300">
                          {p.sizeGb} GB ({p.fs})
                        </span>
                        {p.os && (
                          <>
                            <span className="mx-2 text-slate-600">·</span>
                            <span className="text-emerald-300 font-medium">
                              {p.os === 'pane-os' ? 'Pane OS' : 'Tux Lab'}
                            </span>
                          </>
                        )}
                      </div>

                      {selectedDriveId === 'nvme0' && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleFormatPartition(p.id);
                            }}
                            className="px-2 py-1 bg-slate-800 hover:bg-slate-700 rounded text-[11px] text-slate-200 flex items-center gap-1 cursor-pointer"
                          >
                            <RefreshCw className="w-3 h-3" />
                            <span>Format</span>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeletePartition(p.id);
                            }}
                            className="px-2 py-1 bg-rose-500/15 hover:bg-rose-500/30 rounded text-[11px] text-rose-300 flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Delete</span>
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>

              {selectedDriveId === 'nvme0' && unallocatedGb >= 40 && (
                <div className="pt-2 border-t border-white/10 flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-slate-300 font-medium">
                    Create Partition:
                  </span>
                  <input
                    type="number"
                    min={40}
                    max={unallocatedGb}
                    value={newPartSizeGb}
                    onChange={(e) =>
                      setNewPartSizeGb(parseInt(e.target.value, 10) || 40)
                    }
                    className="w-24 px-2 py-1 bg-[#0b1220] border border-white/15 rounded font-mono-tabular text-white"
                  />
                  <span className="text-slate-400">GB</span>
                  <select
                    value={newPartFs}
                    onChange={(e) =>
                      setNewPartFs(
                        e.target.value as 'NTFS' | 'ext4' | 'FAT32',
                      )
                    }
                    className="px-2 py-1 bg-[#0b1220] border border-white/15 rounded text-white"
                  >
                    <option value="NTFS">NTFS</option>
                    <option value="ext4">ext4</option>
                    <option value="FAT32">FAT32</option>
                  </select>
                  <button
                    type="button"
                    onClick={handleCreatePartition}
                    className="px-3 py-1 bg-slate-800 hover:bg-slate-700 border border-white/15 rounded text-white flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Create</span>
                  </button>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setStep('os')}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-xs text-slate-200 cursor-pointer"
              >
                ← Back
              </button>
              <button
                type="button"
                disabled={!hasSsd}
                onClick={handleStartInstall}
                className="px-5 py-2 bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-semibold text-xs rounded-lg cursor-pointer"
              >
                Install {targetOs === 'pane-os' ? 'Pane OS' : 'Tux Lab'} Now →
              </button>
            </div>
          </div>
        )}

        {step === 'installing' && (
          <div className="max-w-2xl mx-auto py-8 space-y-5">
            <div className="flex items-center gap-3">
              <Cpu className="w-6 h-6 text-sky-400" />
              <div>
                <h2 className="text-lg font-bold text-white">
                  Installing{' '}
                  {targetOs === 'pane-os'
                    ? 'Pane OS 12 Pro'
                    : 'Tux Lab 24.04 LTS'}
                </h2>
                <p className="text-xs text-slate-400">
                  Do not power off your workbench during disk imaging.
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="h-2.5 w-full bg-[#070b14] rounded-full overflow-hidden border border-white/10">
                <div
                  className="h-full bg-sky-400 transition-all duration-100"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <div className="text-right font-mono-tabular text-xs text-sky-300">
                {progress}%
              </div>
            </div>

            <div className="bg-[#070b14] border border-white/10 rounded-lg p-3.5 font-mono-tabular text-xs space-y-1.5 text-slate-300">
              {logLines.map((line, i) => (
                <div key={i}>{line}</div>
              ))}
            </div>
          </div>
        )}

        {step === 'done' && (
          <div className="max-w-xl mx-auto py-8 text-center space-y-5">
            <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto" />
            <div className="space-y-1">
              <h2 className="text-xl font-bold text-white">
                Installation Complete
              </h2>
              <p className="text-xs text-slate-300">
                {targetOs === 'pane-os'
                  ? 'Pane OS 12 Pro'
                  : 'Tux Lab 24.04 LTS'}{' '}
                is ready on NVMe0.
                {isDualBootNow
                  ? ' RigBoot Dual-Boot menu is configured with both Pane OS and Tux Lab!'
                  : ''}
              </p>
              {bios.bootOrder[0] === 'usb' && (
                <p className="text-[11px] text-amber-300 pt-1">
                  Note: USB is currently #1 in BIOS Boot Order. Rebooting will
                  auto-switch NVMe0 to #1 unless you stay in Boot Menu.
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => onFinishAndReboot(targetOs, true)}
                className="px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs rounded-lg cursor-pointer"
              >
                Reboot into{' '}
                {targetOs === 'pane-os' ? 'Pane OS' : 'Tux Lab'}
              </button>
              {isDualBootNow && (
                <button
                  type="button"
                  onClick={() => onFinishAndReboot('boot-menu', true)}
                  className="px-4 py-2.5 bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs rounded-lg cursor-pointer"
                >
                  Reboot to Dual-Boot Menu
                </button>
              )}
              <button
                type="button"
                onClick={() => setStep('os')}
                className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs rounded-lg cursor-pointer"
              >
                Install Another OS (Dual Boot)
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
