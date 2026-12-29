import { Component } from 'react';

const frame = {
  position: 'fixed',
  inset: 0,
  display: 'grid',
  placeContent: 'center',
  gap: 16,
  padding: 24,
  background: '#2c3127',
  color: '#f6f3ea',
  font: '450 16px/1.5 system-ui, sans-serif',
};

/** Shown while the code of a Relief page arrives. It has its own styles because the page's have not loaded yet. */
export const PageLoading = ({ children }) => (
  <div role="status" style={frame}>
    {children}
  </div>
);

/** Safari remembers a file that failed and does not ask for it again, even after a reload. So the files are fetched anew first. */
const again = async () => {
  const files = [...document.querySelectorAll('link[rel=modulepreload], link[rel=stylesheet]')].map(link => link.href);
  await Promise.allSettled(files.map(file => fetch(file, { cache: 'reload', signal: AbortSignal.timeout(4000) })));
  location.reload();
};

/** Page code is loaded on demand, so it can fail to arrive, for example after an update. */
export class PageGuard extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" style={frame}>
        <p style={{ margin: 0, maxWidth: '44ch' }}>This page did not load completely. Your files and saved analyses are not affected.</p>
        <button
          type="button"
          onClick={again}
          style={{
            justifySelf: 'start',
            minHeight: 44,
            padding: '0 18px',
            border: 0,
            borderRadius: 10,
            background: '#fff',
            color: '#121512',
            font: 'inherit',
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          Reload the page
        </button>
      </div>
    );
  }
}
