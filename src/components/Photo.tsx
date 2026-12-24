import { useRef, useState, type ReactNode } from 'react';
import { usePhoto } from '../state/usePhoto';

/** A stored photo. Shows `fallback` if it can't load, e.g. with no internet. */
export function Photo({ path, alt, className = '', fallback = null }: { path: string; alt: string; className?: string; fallback?: ReactNode }) {
  const url = usePhoto(path);
  const [broken, setBroken] = useState<string>();
  if (url === null || (url && broken === url)) return fallback;
  return url ? <img src={url} alt={alt} onError={() => setBroken(url)} className={`object-cover ${className}`} /> : <span aria-hidden className={`block animate-pulse bg-track ${className}`} />;
}

export function Avatar({ path, name, size = 44 }: { path?: string; name: string; size?: number }) {
  const letter = (
    <span className="grid size-full place-items-center rounded-full bg-solid font-bold text-on-solid" style={{ fontSize: size * 0.4 }}>
      {name.slice(0, 1).toUpperCase() || '?'}
    </span>
  );
  return (
    <span className="block shrink-0 overflow-hidden rounded-full" style={{ width: size, height: size }}>
      {path ? <Photo path={path} alt="" className="size-full" fallback={letter} /> : letter}
    </span>
  );
}

/** Opens the phone's own picker, which offers the camera and the photo library. */
export function usePicker(onPick: (file: File) => void) {
  const input = useRef<HTMLInputElement>(null);
  return {
    open: () => input.current?.click(),
    field: (
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = ''; // so the same photo can be picked twice
          if (file) onPick(file);
        }}
      />
    ),
  };
}
