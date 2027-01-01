import { useCallback, useEffect, useRef, useState } from 'react';
import { byDate, listLooks, putLook, removeLook, type Look } from '../lib/looks';

export interface ShownLook extends Look {
  /** Only works in this tab */
  url: string;
}

/** The progress photos kept on this device. Null while they load. */
export function useLooks(user: string) {
  const [looks, setLooks] = useState<ShownLook[] | null>(null);
  const [failed, setFailed] = useState(false);
  const urls = useRef(new Map<string, string>());

  const show = useCallback((l: Look): ShownLook => {
    const url = urls.current.get(l.id) ?? URL.createObjectURL(l.blob);
    urls.current.set(l.id, url);
    return { ...l, url };
  }, []);

  useEffect(() => {
    let live = true;
    const made = urls.current;
    listLooks(user).then((l) => live && setLooks(l.map(show)), () => live && setFailed(true));
    return () => {
      live = false;
      made.forEach((u) => URL.revokeObjectURL(u));
      made.clear();
    };
  }, [user, show]);

  /** Adds a photo, or saves a changed date. */
  const save = useCallback(async (l: Look) => {
    const { id, date, added, blob } = l;
    await putLook({ id, user, date, added, blob });
    setLooks((all) => [...(all ?? []).filter((x) => x.id !== id), show(l)].sort(byDate));
  }, [user, show]);

  const remove = useCallback(async (id: string) => {
    await removeLook(id);
    setLooks((all) => (all ?? []).filter((x) => x.id !== id));
  }, []);

  return { looks, failed, save, remove };
}
