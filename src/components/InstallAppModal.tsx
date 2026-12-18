import React from 'react';
import { Download, Smartphone, Share, CheckCircle2 } from 'lucide-react';
import { Modal } from './Modal';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface InstallAppModalProps {
  open: boolean;
  onClose: () => void;
}

export const InstallAppModal: React.FC<InstallAppModalProps> = ({ open, onClose }) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();

  const handleInstall = async () => {
    const ok = await install();
    if (ok) onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Install TimeMaster"
      description="Add TimeMaster to your phone or desktop home screen for instant, offline-ready access."
      maxWidthClass="max-w-md"
    >
      <div className="space-y-5 text-sm text-slate-700 dark:text-slate-300">
        {isInstalled ? (
          <div className="flex items-start gap-3 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 p-4">
            <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <p className="text-emerald-900 dark:text-emerald-100">
              TimeMaster is already installed and running as a standalone app on this device.
            </p>
          </div>
        ) : (
          <>
            {isInstallable && (
              <button
                type="button"
                onClick={handleInstall}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-800 transition-colors"
              >
                <Download className="h-4 w-4" />
                Install App Now
              </button>
            )}

            <div className="space-y-4">
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-4">
                <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-slate-100">
                  <Smartphone className="h-4 w-4 text-teal-700 dark:text-teal-400" />
                  Android (Chrome)
                </div>
                <ol className="mt-2 list-decimal list-inside space-y-1.5 text-slate-600 dark:text-slate-400">
                  <li>Open TimeMaster in Chrome on your phone.</li>
                  <li>Tap the three-dot menu in the top-right corner.</li>
                  <li>
                    Select <strong className="text-slate-900 dark:text-slate-100">Install app</strong> or{' '}
                    <strong className="text-slate-900 dark:text-slate-100">Add to Home screen</strong>.
                  </li>
                </ol>
              </div>

              <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-4">
                <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-slate-100">
                  <Share className="h-4 w-4 text-teal-700 dark:text-teal-400" />
                  iPhone &amp; iPad (Safari)
                </div>
                <ol className="mt-2 list-decimal list-inside space-y-1.5 text-slate-600 dark:text-slate-400">
                  <li>Tap the <strong className="text-slate-900 dark:text-slate-100">Share</strong> button in Safari.</li>
                  <li>Scroll down and tap <strong className="text-slate-900 dark:text-slate-100">Add to Home Screen</strong>.</li>
                  <li>Tap <strong className="text-slate-900 dark:text-slate-100">Add</strong> to launch full screen.</li>
                </ol>
              </div>
            </div>

            <div className="rounded-lg bg-slate-100 dark:bg-slate-800/70 p-3.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              <strong className="text-slate-900 dark:text-slate-100">About APK downloads:</strong>{' '}
              This platform builds web applications rather than compiled Android <code className="font-mono">.apk</code> binaries.
              Installing TimeMaster as a Progressive Web App gives you a full-screen home-screen icon, offline caching, and instant updates without needing an APK file.
              {isIOS || isAndroid ? ' Your mobile browser can add it directly from the steps above.' : ''}
            </div>
          </>
        )}

        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </Modal>
  );
};
