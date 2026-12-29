import { Archive, CheckCircle } from '@phosphor-icons/react';
import { REMOTE } from '../../services/server';

/** Says whether an example's result was saved earlier or calculated for this visitor. */
export function SavedNote({ saved, busy, onLive }) {
  if (!REMOTE) return null;
  return (
    <p className="saved-note">
      {saved ? <Archive weight="fill" /> : <CheckCircle weight="fill" />}
      <span>
        {saved ? `Saved result, calculated earlier with GeoInsight\u00a0${saved}.` : 'Calculated live on the server.'}{' '}
        {saved && (
          <button type="button" className="text" disabled={busy} onClick={onLive}>
            Calculate live
          </button>
        )}
      </span>
    </p>
  );
}

/** Stays in the header while a saved result is open, whatever is selected. */
export const SavedTag = ({ saved }) => (saved ? <span className="saved-tag">Saved result</span> : null);

/** On a public server, what happens to a visitor's file. */
export const PublicNote = () =>
  REMOTE && <p className="public-note">Public demo: results are deleted within 6 hours. Do not open confidential files.</p>;
