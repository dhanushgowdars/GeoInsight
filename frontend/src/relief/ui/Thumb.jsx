import { memo } from 'react';
import { Warning } from '@phosphor-icons/react';
import { outline } from '../lib/outline';

/** Outline, point, or a plain warning sign when the API returned no geometry to draw. */
export const Thumb = memo(function Thumb({ item, mark, width = 52, height = 52, pad = 4 }) {
  const path = item.kind === 'point' ? null : outline(item.shape, width, height, pad);
  if (item.state === 'bad' && !item.geometry)
    return (
      <span className="thumb-none" style={{ width, height }}>
        <Warning />
      </span>
    );
  return (
    <svg className="outline" data-mark={mark} viewBox={`0 0 ${width} ${height}`} width={width} height={height} data-kind={item.kind} aria-hidden="true">
      {path ? (
        <>
          <path d={path} fillRule="evenodd" data-mark={item.kind === 'line' ? mark : undefined} />
          {item.kind === 'polygon' && ['hatch', 'dots', 'cross'].includes(mark) && (
            <path className="weave" d={path} fillRule="evenodd" mask={`url(#m-${mark})`} />
          )}
        </>
      ) : (
        <>
          <circle cx={width / 2} cy={height / 2} r="4" />
          <circle className="ring" cx={width / 2} cy={height / 2} r="9" />
        </>
      )}
    </svg>
  );
});
