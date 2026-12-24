import { useEffect, useState } from 'react';
import { photoUrl } from '../lib/cloud';

/** A link to a stored photo. Undefined while loading, null when it can't be shown. */
export function usePhoto(path: string | undefined): string | null | undefined {
  const [state, setState] = useState<{ path?: string; url?: string | null }>({});
  useEffect(() => {
    if (!path) return;
    let live = true;
    photoUrl(path).then(
      (url) => live && setState({ path, url }),
      () => live && setState({ path, url: null }),
    );
    return () => {
      live = false;
    };
  }, [path]);
  return path && state.path === path ? state.url : undefined;
}
