import { Info } from '@phosphor-icons/react';

/** Says what is real and what is invented in the example, for as long as its files are open. */
export function ExampleNote({ work }) {
  if (!work.note) return null;
  return (
    <p className="example-note">
      <Info weight="fill" />
      {work.note}
    </p>
  );
}
