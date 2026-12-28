import { useEffect, useState } from 'react';
import { Check, Copy as CopyIcon } from '@phosphor-icons/react';
import { Tip } from './Tip';

/** Copies the API's raw number, without separators, ready for a spreadsheet. */
export function Copy({ value, label }) {
  const [done, setDone] = useState('');
  useEffect(() => {
    if (!done) return undefined;
    const timer = setTimeout(() => setDone(''), 1600);
    return () => clearTimeout(timer);
  }, [done]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(String(value));
      setDone('Copied');
    } catch {
      setDone('Copying is blocked here');
    }
  };
  return (
    <Tip label={done || label} side="top">
      <button type="button" className="copy" aria-label={label} onClick={copy}>
        {done === 'Copied' ? <Check weight="bold" /> : <CopyIcon />}
        <span className="visually-hidden" role="status">
          {done}
        </span>
      </button>
    </Tip>
  );
}
