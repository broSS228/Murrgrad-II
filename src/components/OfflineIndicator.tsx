import React, {useEffect, useState} from 'react';
import {WifiOff} from 'lucide-react';
import {Ps1Screws} from './ui/Ps1Hardware';

export const OfflineIndicator: React.FC = () => {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="ps1-module pointer-events-none absolute top-[calc(10px+var(--safe-top))] left-1/2 z-50 flex -translate-x-1/2 items-center gap-1.5 border-[#fbbf24] px-3 py-1 font-pixel-body text-[11px] font-bold whitespace-nowrap text-[#fde047]"
    >
      <Ps1Screws inset="tight" />
      <WifiOff className="h-3.5 w-3.5 text-[#fbbf24]" aria-hidden="true" />
      <span>ОФЛАЙН · ПРОГРЕСС СОХРАНЯЕТСЯ</span>
    </div>
  );
};
