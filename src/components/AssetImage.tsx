import React, {useEffect, useState} from 'react';
import {hasCustomAssetSync, isBundledAsset} from '../config/assets';
import {useGameStore} from '../store/useGameStore';

interface AssetImageProps {
  src: string;
  alt: string;
  className?: string;
  fallback: React.ReactNode;
}

function isDirectOrBundledSrc(src: string): boolean {
  return (
    isBundledAsset(src) ||
    src.startsWith('data:') ||
    src.startsWith('blob:') ||
    src.startsWith('http://') ||
    src.startsWith('https://') ||
    src.startsWith('/src/')
  );
}

/**
 * Умный рендерер графики:
 * - Статические ES-импорты и DataURL рендерит сразу
 * - Для путей из `public/assets/` проверяет манифест, чтобы избежать 404 и битых иконок
 */
export const AssetImage: React.FC<AssetImageProps> = ({src, alt, className, fallback}) => {
  const {assetsReady} = useGameStore();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src, assetsReady]);

  const exists = isDirectOrBundledSrc(src) || (assetsReady && hasCustomAssetSync(src));

  if (!exists || failed) {
    return <>{fallback}</>;
  }

  return (
    <img
      src={src}
      alt={alt}
      decoding="async"
      referrerPolicy="no-referrer"
      draggable={false}
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
