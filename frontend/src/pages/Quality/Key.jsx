import { SwitchRow } from '../../relief/ui/controls';
import { Sign } from '../../relief/ui/Sign';
import { LEVELS } from './findings';

/** The sign or the swatch of one level, as it looks on the map. */
export const LevelMark = ({ level, size = 16 }) =>
  level === 'CLEAR' ? <i className="swatch" data-mark={LEVELS.CLEAR.mark} style={{ '--c': LEVELS.CLEAR.colour }} /> : <Sign kind={level} size={size} />;

/** What the signs mean, with a switch for each, and one that leaves only the features with findings on the map. */
export function Key({ counts, hidden, onToggle }) {
  const present = Object.entries(LEVELS).filter(([key]) => counts[key]),
    clear = LEVELS.CLEAR.name,
    found = present.reduce((sum, [key]) => sum + (key === 'CLEAR' ? 0 : counts[key]), 0),
    mixed = counts.CLEAR > 0 && present.length > 1;
  return (
    <div className="key" role="group" aria-label="Map key" data-scroll-x>
      <span className="key-label">On the map</span>
      {present.map(([key, level]) => (
        <button
          key={key}
          type="button"
          aria-pressed={!hidden.has(level.name)}
          title={`${level.about} Select to ${hidden.has(level.name) ? 'show' : 'hide'} on the map.`}
          onClick={() => onToggle(level.name)}
        >
          <LevelMark level={key} />
          <span>{level.name}</span>
        </button>
      ))}
      {found > 1 && (
        <span className="key-group">
          <i aria-hidden="true">2</i> Several, select to open
        </span>
      )}
      {mixed && (
        <SwitchRow on={hidden.has(clear)} onClick={() => onToggle(clear)}>
          <span>Only features with findings</span>
        </SwitchRow>
      )}
    </div>
  );
}
