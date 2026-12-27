import { useState } from 'react';

const key = (id: string) => `gaintrack:fold:${id}`;

/** Whether a section is open. Remembered on this phone. */
export function useFold(id: string, start: boolean): [open: boolean, toggle: () => void] {
  const [open, setOpen] = useState(() => {
    try {
      const saved = localStorage.getItem(key(id));
      return saved === null ? start : saved === '1';
    } catch {
      return start;
    }
  });
  const toggle = () => {
    setOpen(!open);
    try {
      localStorage.setItem(key(id), open ? '0' : '1');
    } catch {
      /* only means it isn't remembered */
    }
  };
  return [open, toggle];
}
