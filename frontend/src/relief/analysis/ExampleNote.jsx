import { Info } from '@phosphor-icons/react';
import { SavedNote } from '../ui/SavedNote';

/** Says what is real and what is invented in the example, for as long as its files are open. */
export function ExampleNote({ work }) {
  if (!work.note) return null;
  return (
    <>
      <p className="example-note">
        <Info weight="fill" />
        {work.note}
      </p>
      <SavedNote saved={work.saved} busy={Boolean(work.busy)} onLive={work.retry} />
    </>
  );
}
