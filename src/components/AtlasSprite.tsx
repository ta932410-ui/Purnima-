import React, { useMemo } from 'react';
import { atlasManager } from '../game/assets/atlasManager';

interface AtlasSpriteProps {
  sliceKey: string;
  alt: string;
  className?: string;
  fallbackText?: string;
}

export const AtlasSprite: React.FC<AtlasSpriteProps> = ({
  sliceKey,
  alt,
  className = '',
  fallbackText,
}) => {
  const src = useMemo(() => atlasManager.getSliceDataUrl(sliceKey), [sliceKey]);

  if (!src) {
    return (
      <div
        className={`flex items-center justify-center bg-black/40 border border-[var(--purnima-border)] text-xs text-[var(--purnima-muted)] ${className}`}
      >
        {fallbackText ?? alt}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      draggable={false}
      className={className}
    />
  );
};
