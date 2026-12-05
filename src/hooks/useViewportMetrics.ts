import { useEffect, useState } from 'react';

export interface ViewportMetrics {
  width: number;
  height: number;
  aspect: number;
  isLandscape: boolean;
  isCompactHeight: boolean;
  isCompactWidth: boolean;
  hudScale: number;
  aspectClass: '16:9' | '18:9' | '19.5:9' | '20:9' | 'portrait';
}

function measureViewport(): ViewportMetrics {
  const vv = window.visualViewport;
  const width = Math.max(320, Math.round(vv?.width ?? window.innerWidth));
  const height = Math.max(240, Math.round(vv?.height ?? window.innerHeight));
  const aspect = width / height;
  const isLandscape = aspect >= 1.1;
  const isCompactHeight = height < 470;
  const isCompactWidth = width < 700;

  // Dynamic proportional HUD scale supporting small 640x360 phones up to 20:9 (915x412) and desktops
  const refW = 880;
  const refH = 420;
  const rawScale = Math.min(width / refW, height / refH);
  const hudScale = Math.max(0.72, Math.min(1.12, isLandscape ? rawScale : Math.min(width / 420, 0.95)));

  let aspectClass: ViewportMetrics['aspectClass'] = '16:9';
  if (!isLandscape) {
    aspectClass = 'portrait';
  } else if (aspect >= 2.16) {
    aspectClass = '20:9';
  } else if (aspect >= 2.08) {
    aspectClass = '19.5:9';
  } else if (aspect >= 1.9) {
    aspectClass = '18:9';
  }

  return {
    width,
    height,
    aspect,
    isLandscape,
    isCompactHeight,
    isCompactWidth,
    hudScale,
    aspectClass,
  };
}

export function useViewportMetrics(): ViewportMetrics {
  const [metrics, setMetrics] = useState<ViewportMetrics>(measureViewport);

  useEffect(() => {
    const update = () => setMetrics(measureViewport());
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    window.visualViewport?.addEventListener('resize', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
      window.visualViewport?.removeEventListener('resize', update);
    };
  }, []);

  return metrics;
}
