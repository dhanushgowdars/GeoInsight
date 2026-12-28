import { Check, WarningCircle, X } from '@phosphor-icons/react';

/** What the application is doing now, with a way to stop it. */
export function Working({ name, stage, onCancel, className = '' }) {
  return (
    <div className={`${className} working`.trim()} role="status">
      <span className="bar" />
      <b>{name}</b>
      <span>{stage}</span>
      <button type="button" className="text" onClick={onCancel}>
        Cancel
      </button>
    </div>
  );
}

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
