import { useEffect, useState } from 'react';
import { Check, WarningCircle, X } from '@phosphor-icons/react';
import { REMOTE, useServer } from '../../services/server';

const SERVER = {
  starting: 'The free server is starting. This takes about a minute.',
  queue: 'The server is busy with another file. Waiting for a turn.',
};
/** True once the component has been on the page this long. */
function useAfter(ms) {
  const [passed, setPassed] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setPassed(true), ms);
    return () => clearTimeout(timer);
  }, [ms]);
  return passed;
}
/** The current step. On a small server a long one says that it is still going. */
function Stage({ text }) {
  const slow = useAfter(10_000);
  return slow && REMOTE ? `${text}. Large files can take two minutes.` : text;
}

/** What the application is doing now, with a way to stop it. */
export function Working({ name, stage, onCancel, className = '' }) {
  const state = SERVER[useServer()];
  return (
    <div className={`${className} working`.trim()} role="status">
      <span className="bar" />
      <b>{name}</b>
      <span>{state || <Stage key={stage} text={stage} />}</span>
      <button type="button" className="text" onClick={onCancel}>
        Cancel
      </button>
    </div>
  );
}

/** A download that takes longer than a moment, for example because the server has to start. */
export const Saving = ({ onCancel }) =>
  useAfter(900) && <Working className="toast" name="Download" stage="Preparing the document" onCancel={onCancel} />;

/** A problem that stays until it is dismissed. `action` is an optional way to put it right. */
export function Problem({ children, action, onDismiss }) {
  return (
    <div className="toast bad" role="alert">
      <WarningCircle weight="fill" />
      <p>{children}</p>
      {action && (
        <button type="button" className="text" onClick={action.run}>
          {action.label}
        </button>
      )}
      <button type="button" className="icon" aria-label="Dismiss" onClick={onDismiss}>
        <X />
      </button>
    </div>
  );
}

export const Notice = ({ children }) => (
  <div className="toast" role="status">
    <Check weight="bold" />
    <p>{children}</p>
  </div>
);

export const DropTarget = ({ children }) => (
  <div className="drop">
    <p>{children}</p>
  </div>
);
