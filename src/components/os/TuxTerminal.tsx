import { useEffect, useRef, useState } from 'react';
import {
  BiosSettings,
  BuildMetrics,
  InstalledBuild,
  MonitorPart,
  SystemSoftwareState,
  VfsNode,
} from '../../types/hardware';

interface TuxTerminalProps {
  build: InstalledBuild;
  metrics: BuildMetrics;
  bios: BiosSettings;
  software: SystemSoftwareState;
  keyboardConnected?: boolean;
  onUpdateSoftware: (
    updater: (prev: SystemSoftwareState) => SystemSoftwareState,
  ) => void;
}

interface TermLine {
  id: number;
  kind: 'cmd' | 'out' | 'err' | 'accent';
  text: string;
}

function resolvePathSegments(cwd: string[], input?: string): string[] {
  if (!input || input === '~') return ['home', 'builder'];
  let base = input.startsWith('/') ? [] : [...cwd];
  if (input.startsWith('~/')) {
    base = ['home', 'builder'];
    input = input.slice(2);
  }
  const parts = input.split('/').filter(Boolean);
  for (const part of parts) {
    if (part === '.') continue;
    if (part === '..') {
      base.pop();
    } else {
      base.push(part);
    }
  }
  return base;
}

function getNodeAt(root: VfsNode, segments: string[]): VfsNode | null {
  let cur: VfsNode | undefined = root;
  for (const seg of segments) {
    if (!cur || cur.type !== 'dir') return null;
    cur = cur.children?.[seg];
  }
  return cur ?? null;
}

function tokenizeArgs(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let quote: '"' | "'" | null = null;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quote) {
      if (ch === quote) quote = null;
      else cur += ch;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (/\s/.test(ch)) {
      if (cur.length > 0) {
        out.push(cur);
        cur = '';
      }
    } else {
      cur += ch;
    }
  }
  if (cur.length > 0) out.push(cur);
  return out;
}

export function TuxTerminal({
  build,
  metrics,
  bios,
  software,
  keyboardConnected = true,
  onUpdateSoftware,
}: TuxTerminalProps) {
  const [cwd, setCwd] = useState<string[]>(['home', 'builder']);
  const [input, setInput] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [histIdx, setHistIdx] = useState(-1);
  const [lines, setLines] = useState<TermLine[]>([
    {
      id: 1,
      kind: 'accent',
      text: 'Tux Lab 24.04 LTS · RigForge Virtual Kernel 6.8.0-rigforge',
    },
    {
      id: 2,
      kind: 'out',
      text: 'Type "help" for commands (ls, cd, mkdir, cat, rm, cp, mv, sudo, apt install, lscpu, lsblk, sensors, neofetch).',
    },
  ]);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const lineIdRef = useRef(3);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: 'auto',
    });
  }, [lines]);

  const append = (entries: Omit<TermLine, 'id'>[]) => {
    setLines((prev) => [
      ...prev.slice(-140),
      ...entries.map((e) => ({ ...e, id: lineIdRef.current++ })),
    ]);
  };

  const cwdDisplay =
    cwd.length === 2 && cwd[0] === 'home' && cwd[1] === 'builder'
      ? '~'
      : `/${cwd.join('/')}`;

  const runCommand = (raw: string) => {
    const trimmed = raw.trim();
    const promptLine: Omit<TermLine, 'id'> = {
      kind: 'accent',
      text: `builder@rigforge:${cwdDisplay}$ ${trimmed}`,
    };

    if (!trimmed) {
      append([promptLine]);
      return;
    }

    setHistory((h) => [trimmed, ...h.slice(0, 49)]);
    setHistIdx(-1);

    let tokens = tokenizeArgs(trimmed);
    let isSudo = false;
    if (tokens[0] === 'sudo') {
      isSudo = true;
      tokens = tokens.slice(1);
      if (tokens.length === 0) {
        append([
          promptLine,
          { kind: 'out', text: 'usage: sudo <command> [args...]' },
        ]);
        return;
      }
    }

    const cmd = tokens[0];
    const args = tokens.slice(1);

    if (cmd === 'clear') {
      setLines([]);
      return;
    }

    if (cmd === 'help') {
      append([
        promptLine,
        {
          kind: 'out',
          text: [
            'Filesystem: ls [-la], cd <dir>, pwd, mkdir <dir>, touch <file>, cat <file>, rm [-r] <target>, cp <src> <dst>, mv <src> <dst>',
            'System:     lscpu, lsblk, sensors, neofetch, ps, kill <pid|name>',
            'Packages:   sudo apt update | sudo apt install <pkg> | apt list',
            'Shell:      clear, help (Up/Down history · Tab autocomplete)',
          ].join('\n'),
        },
      ]);
      return;
    }

    if (cmd === 'pwd') {
      append([promptLine, { kind: 'out', text: `/${cwd.join('/')}` }]);
      return;
    }

    if (cmd === 'ls') {
      const longMode = args.some((a) => a.startsWith('-') && a.includes('l'));
      const showAll = args.some((a) => a.startsWith('-') && a.includes('a'));
      const pathArg = args.find((a) => !a.startsWith('-'));
      const targetSegs = resolvePathSegments(cwd, pathArg);
      const node = getNodeAt(software.vfs, targetSegs);
      if (!node) {
        append([
          promptLine,
          { kind: 'err', text: `ls: cannot access '${pathArg}': No such file or directory` },
        ]);
        return;
      }
      if (node.type === 'file') {
        append([promptLine, { kind: 'out', text: node.name }]);
        return;
      }
      const children = Object.values(node.children ?? {});
      if (longMode) {
        const rows: string[] = [];
        if (showAll) {
          rows.push('drwxr-xr-x  builder  rigforge      0 .');
          rows.push('drwxr-xr-x  builder  rigforge      0 ..');
        }
        for (const c of children) {
          const perm = c.type === 'dir' ? 'drwxr-xr-x' : '-rw-r--r--';
          const sz = String(c.sizeBytes ?? (c.type === 'dir' ? 4096 : 128)).padStart(6, ' ');
          rows.push(`${perm}  builder  rigforge ${sz} ${c.name}${c.type === 'dir' ? '/' : ''}`);
        }
        append([
          promptLine,
          { kind: 'out', text: rows.join('\n') || '(empty directory)' },
        ]);
      } else {
        const names = children.map((c) =>
          c.type === 'dir' ? `${c.name}/` : c.name,
        );
        if (showAll) names.unshift('.', '..');
        append([
          promptLine,
          { kind: 'out', text: names.join('   ') || '(empty)' },
        ]);
      }
      return;
    }

    if (cmd === 'cd') {
      const nextSegs = resolvePathSegments(cwd, args[0]);
      const node = getNodeAt(software.vfs, nextSegs);
      if (!node || node.type !== 'dir') {
        append([
          promptLine,
          { kind: 'err', text: `cd: ${args[0]}: Not a directory` },
        ]);
        return;
      }
      setCwd(nextSegs);
      append([promptLine]);
      return;
    }

    if (cmd === 'mkdir') {
      const target = args.find((a) => !a.startsWith('-'));
      if (!target) {
        append([promptLine, { kind: 'err', text: 'mkdir: missing operand' }]);
        return;
      }
      const segs = resolvePathSegments(cwd, target);
      const name = segs.pop();
      if (!name) return;
      const clone = structuredClone(software.vfs) as VfsNode;
      const parent = getNodeAt(clone, segs);
      if (!parent || parent.type !== 'dir') {
        append([
          promptLine,
          { kind: 'err', text: `mkdir: cannot create directory '${target}': No such path` },
        ]);
        return;
      }
      if (!parent.children) parent.children = {};
      if (parent.children[name]) {
        append([
          promptLine,
          { kind: 'err', text: `mkdir: cannot create directory '${target}': File exists` },
        ]);
        return;
      }
      parent.children[name] = { name, type: 'dir', children: {} };
      onUpdateSoftware((prev) => ({ ...prev, vfs: clone }));
      append([promptLine]);
      return;
    }

    if (cmd === 'touch') {
      const target = args[0];
      if (!target) {
        append([promptLine, { kind: 'err', text: 'touch: missing file operand' }]);
        return;
      }
      const segs = resolvePathSegments(cwd, target);
      const name = segs.pop();
      if (!name) return;
      const clone = structuredClone(software.vfs) as VfsNode;
      const parent = getNodeAt(clone, segs);
      if (!parent || parent.type !== 'dir') {
        append([promptLine, { kind: 'err', text: `touch: invalid path '${target}'` }]);
        return;
      }
      if (!parent.children) parent.children = {};
      if (!parent.children[name]) {
        parent.children[name] = {
          name,
          type: 'file',
          sizeBytes: 0,
          content: '',
        };
        onUpdateSoftware((prev) => ({ ...prev, vfs: clone }));
      }
      append([promptLine]);
      return;
    }

    if (cmd === 'cat') {
      const target = args[0];
      if (!target) {
        append([promptLine, { kind: 'err', text: 'cat: missing file operand' }]);
        return;
      }
      const segs = resolvePathSegments(cwd, target);
      const node = getNodeAt(software.vfs, segs);
      if (!node) {
        append([
          promptLine,
          { kind: 'err', text: `cat: ${target}: No such file or directory` },
        ]);
        return;
      }
      if (node.type === 'dir') {
        append([promptLine, { kind: 'err', text: `cat: ${target}: Is a directory` }]);
        return;
      }
      append([promptLine, { kind: 'out', text: node.content ?? '' }]);
      return;
    }

    if (cmd === 'echo') {
      const gtIdx = args.indexOf('>');
      if (gtIdx !== -1 && args[gtIdx + 1]) {
        const text = args.slice(0, gtIdx).join(' ');
        const segs = resolvePathSegments(cwd, args[gtIdx + 1]);
        const name = segs.pop();
        const clone = structuredClone(software.vfs) as VfsNode;
        const parent = name ? getNodeAt(clone, segs) : null;
        if (!parent || parent.type !== 'dir' || !name) {
          append([promptLine, { kind: 'err', text: 'echo: invalid output path' }]);
          return;
        }
        if (!parent.children) parent.children = {};
        parent.children[name] = {
          name,
          type: 'file',
          sizeBytes: text.length,
          content: text,
        };
        onUpdateSoftware((prev) => ({ ...prev, vfs: clone }));
        append([promptLine]);
      } else {
        append([promptLine, { kind: 'out', text: args.join(' ') }]);
      }
      return;
    }

    if (cmd === 'rm') {
      const recursive = args.some((a) => a.startsWith('-') && a.includes('r'));
      const target = args.find((a) => !a.startsWith('-'));
      if (!target) {
        append([promptLine, { kind: 'err', text: 'rm: missing operand' }]);
        return;
      }
      const segs = resolvePathSegments(cwd, target);
      const fullPath = `/${segs.join('/')}`;
      const name = segs.pop();
      if (!name) {
        append([promptLine, { kind: 'err', text: 'rm: cannot remove root directory' }]);
        return;
      }
      const clone = structuredClone(software.vfs) as VfsNode;
      const parent = getNodeAt(clone, segs);
      const node = parent?.children?.[name];
      if (!node || !parent?.children) {
        append([
          promptLine,
          { kind: 'err', text: `rm: cannot remove '${target}': No such file or directory` },
        ]);
        return;
      }
      if (node.type === 'dir' && !recursive) {
        append([
          promptLine,
          { kind: 'err', text: `rm: cannot remove '${target}': Is a directory (use -r)` },
        ]);
        return;
      }
      if ((segs[0] === 'etc' || segs[0] === 'var') && !isSudo) {
        append([
          promptLine,
          { kind: 'err', text: `rm: permission denied (try sudo rm ${target})` },
        ]);
        return;
      }
      delete parent.children[name];
      onUpdateSoftware((prev) => ({
        ...prev,
        vfs: clone,
        malware: prev.malware.filter(
          (m) => m.filePath !== fullPath && !m.filePath.endsWith(`/${name}`),
        ),
      }));
      append([promptLine]);
      return;
    }

    if (cmd === 'cp' || cmd === 'mv') {
      if (args.length < 2) {
        append([
          promptLine,
          { kind: 'err', text: `${cmd}: missing destination file operand` },
        ]);
        return;
      }
      const srcSegs = resolvePathSegments(cwd, args[0]);
      const srcFull = `/${srcSegs.join('/')}`;
      const srcName = srcSegs.pop();
      const dstSegs = resolvePathSegments(cwd, args[1]);
      const clone = structuredClone(software.vfs) as VfsNode;
      const srcParent = srcName ? getNodeAt(clone, srcSegs) : null;
      const srcNode = srcName ? srcParent?.children?.[srcName] : null;
      if (!srcNode || !srcParent?.children || !srcName) {
        append([
          promptLine,
          { kind: 'err', text: `${cmd}: cannot stat '${args[0]}': No such file` },
        ]);
        return;
      }

      const existingDst = getNodeAt(clone, dstSegs);
      let finalParent: VfsNode | null = null;
      let finalName = srcName;
      if (existingDst?.type === 'dir') {
        finalParent = existingDst;
      } else {
        finalName = dstSegs.pop() || srcName;
        finalParent = getNodeAt(clone, dstSegs);
      }

      if (!finalParent || finalParent.type !== 'dir') {
        append([
          promptLine,
          { kind: 'err', text: `${cmd}: invalid destination '${args[1]}'` },
        ]);
        return;
      }
      if (!finalParent.children) finalParent.children = {};
      const copied = structuredClone(srcNode) as VfsNode;
      copied.name = finalName;
      finalParent.children[finalName] = copied;
      if (cmd === 'mv') {
        delete srcParent.children[srcName];
      }
      onUpdateSoftware((prev) => ({
        ...prev,
        vfs: clone,
        ...(cmd === 'mv'
          ? {
              malware: prev.malware.filter((m) => m.filePath !== srcFull),
            }
          : {}),
      }));
      append([promptLine]);
      return;
    }

    if (cmd === 'apt' || cmd === 'apt-get') {
      const sub = args[0];
      if (sub === 'update') {
        if (!isSudo) {
          append([
            promptLine,
            { kind: 'err', text: 'E: Could not open lock file — Permission denied (try sudo apt update)' },
          ]);
          return;
        }
        append([
          promptLine,
          {
            kind: 'out',
            text: 'Hit:1 https://repo.rigforge.org/tuxlab noble InRelease\nReading package lists... Done\nAll packages are up to date.',
          },
        ]);
        return;
      }
      if (sub === 'list') {
        append([
          promptLine,
          {
            kind: 'out',
            text: `Installed packages: ${software.installedLinuxPackages.join(', ')}`,
          },
        ]);
        return;
      }
      if (sub === 'install') {
        if (!isSudo) {
          append([
            promptLine,
            { kind: 'err', text: 'E: Permission denied. Run with sudo apt install <package>' },
          ]);
          return;
        }
        const pkg = args[1];
        if (!pkg) {
          append([promptLine, { kind: 'err', text: 'Usage: sudo apt install <package>' }]);
          return;
        }
        onUpdateSoftware((prev) => ({
          ...prev,
          installedLinuxPackages: prev.installedLinuxPackages.includes(pkg)
            ? prev.installedLinuxPackages
            : [...prev.installedLinuxPackages, pkg],
          ...(pkg === 'rigforge-drivers' || pkg === 'mesa-vulkan'
            ? {
                drivers: {
                  ...prev.drivers,
                  gpu: true,
                  chipset: true,
                },
              }
            : {}),
        }));
        append([
          promptLine,
          {
            kind: 'out',
            text: `Reading package lists... Done\nUnpacking ${pkg} (24.04-rigforge) ...\nSetting up ${pkg} ... Done.`,
          },
        ]);
        return;
      }
      append([
        promptLine,
        { kind: 'err', text: 'Usage: apt update | apt install <pkg> | apt list' },
      ]);
      return;
    }

    if (cmd === 'lscpu') {
      const cpu = build.cpu?.slot === 'cpu' ? build.cpu : undefined;
      append([
        promptLine,
        {
          kind: 'out',
          text: [
            `Architecture:        x86_64`,
            `Model name:          ${cpu ? `${cpu.brand} ${cpu.name}` : 'Unknown Processor'}`,
            `Socket(s):           ${cpu?.socket ?? 'N/A'}`,
            `CPU(s):              ${cpu ? cpu.cores * 2 : 0} threads (${cpu?.cores ?? 0} cores)`,
            `Boost Clock:         ${metrics.effectiveCpuClockGhz} GHz (OC ${bios.cpuMultiplierOffset >= 0 ? '+' : ''}${bios.cpuMultiplierOffset * 100} MHz)`,
            `OC Stability:        ${metrics.ocStability.toUpperCase()}`,
          ].join('\n'),
        },
      ]);
      return;
    }

    if (cmd === 'lsblk') {
      const linesOut = ['NAME        MAJ:MIN   SIZE  TYPE  FSTYPE  MOUNTPOINT'];
      for (const d of software.drives) {
        linesOut.push(
          `${d.id.padEnd(11)} 259:0   ${String(d.totalGb + 'G').padEnd(6)} disk`,
        );
        d.partitions.forEach((p, i) => {
          const mnt = p.os === 'tux-lab' ? '/' : p.os === 'pane-os' ? '/mnt/pane' : p.fs === 'FAT32' ? '/boot/efi' : '';
          linesOut.push(
            `├─${(d.id + 'p' + (i + 1)).padEnd(9)} 259:${i + 1}   ${String(p.sizeGb + 'G').padEnd(6)} part  ${p.fs.padEnd(6)}  ${mnt}`,
          );
        });
      }
      append([promptLine, { kind: 'out', text: linesOut.join('\n') }]);
      return;
    }

    if (cmd === 'sensors') {
      append([
        promptLine,
        {
          kind: 'out',
          text: [
            `rigforge-acpi-0`,
            `CPU Package:  +${metrics.cpuTempIdleC}.0°C  (load est: +${metrics.cpuTempLoadC}.0°C)`,
            `GPU Core:     +${metrics.gpuTempIdleC}.0°C  (load est: +${metrics.gpuTempLoadC}.0°C)`,
            `NVMe0 Drive:  +${software.drives[0]?.tempC ?? 38}.0°C`,
            `System Fans:  ${metrics.fanRpm} RPM (${metrics.fanDutyPct}% duty · ${bios.fanCurveMode})`,
            `VCore Rail:   ${(1.22 + bios.cpuVoltageOffsetMv / 1000).toFixed(3)} V`,
          ].join('\n'),
        },
      ]);
      return;
    }

    if (cmd === 'neofetch') {
      const cpu = build.cpu?.slot === 'cpu' ? build.cpu : undefined;
      const gpu = build.gpu?.slot === 'gpu' ? build.gpu : undefined;
      const ram = build.ram?.slot === 'ram' ? build.ram : undefined;
      const mon = build.monitor as MonitorPart | undefined;
      append([
        promptLine,
        {
          kind: 'out',
          text: [
            `   .---.      builder@rigforge`,
            `  /     \\     ----------------`,
            `  \\.@-@./     OS: Tux Lab 24.04 LTS x86_64`,
            `  /\`\\_/\`\\     Host: ${build.motherboard ? `${build.motherboard.brand} ${build.motherboard.name}` : 'RigForge ATX'}`,
            ` //  _  \\\\    Kernel: 6.8.0-rigforge`,
            `| \\     )|_   Packages: ${software.installedLinuxPackages.length} (apt)`,
            `/\`\\_\`>  <_/ \\  CPU: ${cpu ? `${cpu.brand} ${cpu.name}` : 'None'} @ ${metrics.effectiveCpuClockGhz}GHz`,
            `\\__/'---'\\__/ GPU: ${gpu ? `${gpu.brand} ${gpu.name}` : 'None'}`,
            `              Memory: ${ram ? `${ram.capacityGb}GB DDR5-${metrics.effectiveRamSpeedMhz}` : 'None'}`,
            `              Display: ${mon ? `${mon.sizeInches}" ${mon.refreshHz}Hz` : '2560x1440'}`,
          ].join('\n'),
        },
      ]);
      return;
    }

    if (cmd === 'ps') {
      const rows = [
        '  PID  CPU%  COMMAND',
        '    1   0.1  systemd',
        '  412   1.2  rigforge-compositor',
        '  589   0.8  rigforge-sensorsd',
      ];
      software.malware.forEach((m, idx) => {
        rows.push(
          ` ${9100 + idx}  ${String(m.cpuPenaltyPct).padStart(4)}  ${m.processName} (SUSPICIOUS)`,
        );
      });
      append([promptLine, { kind: 'out', text: rows.join('\n') }]);
      return;
    }

    if (cmd === 'kill') {
      const target = args[0];
      if (!target) {
        append([promptLine, { kind: 'err', text: 'kill: usage: kill <pid|name>' }]);
        return;
      }
      const matchIdx = software.malware.findIndex(
        (m, idx) =>
          String(9100 + idx) === target ||
          m.processName.toLowerCase().includes(target.toLowerCase()),
      );
      if (matchIdx >= 0) {
        const victim = software.malware[matchIdx];
        onUpdateSoftware((prev) => ({
          ...prev,
          malware: prev.malware.filter((m) => m.id !== victim.id),
        }));
        append([
          promptLine,
          { kind: 'out', text: `Terminated process ${victim.processName} (PID ${9100 + matchIdx}).` },
        ]);
      } else {
        append([promptLine, { kind: 'err', text: `kill: (${target}) - No matching user process` }]);
      }
      return;
    }

    append([
      promptLine,
      { kind: 'err', text: `${cmd}: command not found. Type "help" for available commands.` },
    ]);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const val = input;
      setInput('');
      runCommand(val);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const nextIdx = Math.min(history.length - 1, histIdx + 1);
      if (history[nextIdx] !== undefined) {
        setHistIdx(nextIdx);
        setInput(history[nextIdx]);
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      const nextIdx = histIdx - 1;
      if (nextIdx < 0) {
        setHistIdx(-1);
        setInput('');
      } else if (history[nextIdx] !== undefined) {
        setHistIdx(nextIdx);
        setInput(history[nextIdx]);
      }
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const parts = input.split(/\s+/);
      const last = parts[parts.length - 1] ?? '';
      if (parts.length <= 1) {
        const cmds = [
          'ls',
          'cd',
          'mkdir',
          'cat',
          'rm',
          'cp',
          'mv',
          'sudo',
          'apt',
          'lscpu',
          'lsblk',
          'sensors',
          'neofetch',
          'help',
          'clear',
        ];
        const hit = cmds.find((c) => c.startsWith(last));
        if (hit) setInput(`${hit} `);
      } else {
        const dirNode = getNodeAt(software.vfs, cwd);
        const match = Object.keys(dirNode?.children ?? {}).find((k) =>
          k.startsWith(last),
        );
        if (match) {
          parts[parts.length - 1] = match;
          setInput(parts.join(' '));
        }
      }
    }
  };

  const quickCmds = [
    'help',
    'ls',
    'cd ..',
    'lscpu',
    'lsblk',
    'sensors',
    'neofetch',
    'ps',
    'sudo apt install rigforge-drivers',
    'clear',
  ];

  return (
    <div
      onClick={() => inputRef.current?.focus()}
      className="h-full bg-[#090c12] text-slate-200 p-2.5 font-mono-tabular text-sm flex flex-col cursor-text"
    >
      {/* Quick touch commands */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex items-center gap-1.5 pb-2 mb-2 border-b border-white/10 overflow-x-auto rig-scroll shrink-0"
      >
        {quickCmds.map((q) => (
          <button
            key={q}
            type="button"
            disabled={!keyboardConnected && q !== 'clear'}
            onClick={() => runCommand(q)}
            className="min-h-[38px] px-2.5 py-1 rounded-md bg-[#141a26] hover:bg-[#1e2738] border border-white/12 text-xs text-orange-300 font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40"
          >
            {q}
          </button>
        ))}
      </div>

      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto rig-scroll space-y-1.5 pr-1"
      >
        {lines.map((line) => (
          <pre
            key={line.id}
            className={`whitespace-pre-wrap break-words leading-relaxed ${
              line.kind === 'accent'
                ? 'text-orange-400 font-semibold'
                : line.kind === 'err'
                ? 'text-rose-400'
                : 'text-slate-200'
            }`}
          >
            {line.text}
          </pre>
        ))}
      </div>

      <div className="pt-2 border-t border-white/10 flex items-center gap-2 min-h-[44px] shrink-0">
        <span className="text-orange-400 font-semibold shrink-0 text-xs">
          {cwdDisplay}$
        </span>
        <input
          ref={inputRef}
          type="text"
          value={input}
          disabled={!keyboardConnected}
          placeholder={
            keyboardConnected ? 'Type command...' : 'Keyboard USB unplugged'
          }
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          autoFocus
          spellCheck={false}
          className="flex-1 min-w-0 min-h-[40px] bg-white/[0.03] px-2.5 rounded-md outline-none text-white text-sm placeholder:text-amber-400/70 disabled:opacity-60"
        />
        <button
          type="button"
          disabled={!keyboardConnected || !input.trim()}
          onClick={() => {
            const val = input;
            setInput('');
            runCommand(val);
          }}
          className="min-h-[40px] px-3.5 py-1.5 rounded-md bg-orange-500 hover:bg-orange-400 disabled:opacity-35 text-slate-950 font-bold text-xs shrink-0 cursor-pointer"
        >
          Run
        </button>
      </div>
    </div>
  );
}
