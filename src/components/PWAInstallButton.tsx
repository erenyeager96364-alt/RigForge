import { Download, Smartphone, X } from 'lucide-react';
import { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#171e2b] hover:bg-[#1f2839] border border-sky-400/40 text-sky-200 font-medium text-xs sm:text-sm rounded-lg transition-colors cursor-pointer whitespace-nowrap"
      >
        <Download className="w-4 h-4 text-sky-400" />
        <span>Install App</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className="inline-flex items-center gap-2 px-3.5 py-2.5 bg-[#151b26]/90 hover:bg-[#1d2433] border border-white/12 text-slate-200 font-medium text-xs sm:text-sm rounded-lg transition-colors cursor-pointer whitespace-nowrap"
      >
        <Smartphone className="w-4 h-4 text-sky-400" />
        <span>Android / Install</span>
      </button>

      {showGuide && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/70 p-4 pointer-events-auto">
          <div className="w-full max-w-md bg-[#12161f] border border-white/12 rounded-xl p-5 space-y-3 shadow-2xl text-slate-200">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">
                {isIOS ? 'Install RigForge on iPhone / iPad' : 'Install RigForge on Android / APK'}
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <p className="text-xs text-slate-300 leading-relaxed">
                1. Tap the <strong>Share</strong> button in Safari.
                <br />
                2. Tap <strong>Add to Home Screen</strong> to launch fullscreen.
              </p>
            ) : (
              <div className="text-xs text-slate-300 leading-relaxed space-y-2">
                <p>
                  <strong>Direct Android Install:</strong> Open this app in Chrome on Android (sign in if using the preview URL), open the <strong>⋮ Menu</strong>, and tap <strong>Install app</strong> / <strong>Add to Home screen</strong>.
                </p>
                <p>
                  <strong>Downloadable .APK File:</strong> First click <strong>Share / Deploy</strong> in the top toolbar so your public URL goes live, then paste that published URL into <strong>PWABuilder.com</strong> to package a signed Android APK.
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs cursor-pointer"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
}
