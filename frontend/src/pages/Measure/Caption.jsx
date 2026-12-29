import { Menu } from '@base-ui/react/menu';
import { CaretDown, Check, Warning } from '@phosphor-icons/react';
import { fixed } from '../../relief/lib/geo';
import { Copy } from '../../relief/ui/Copy';
import { explain, gridOf } from '../../relief/lib/explain';
import { exact, gap, pairIn, symbol, unitsFor } from '../../relief/lib/units';

function Figure({ text, other }) {
  let at = 0;
  if (text.length === other.length) while (at < text.length && text[at] === other[at]) at += 1;
  return (
    <span className="digits">
      <span className="same">{text.slice(0, at)}</span>
      <span className="differs">{text.slice(at)}</span>
    </span>
  );
}

/** The chosen feature, large, over the map. */
export function Caption({ item, method, setMethod, units, setUnit, onDetails }) {
  if (item.planar == null) {
    const reason = item.status !== 'NOT_APPLICABLE' && explain(item),
      points = item.evidence?.point_count || 1;
    return (
      <section className="caption chosen" aria-live="polite">
        <h1 dir="auto" title={item.name}>
          {item.name}
        </h1>
        {reason ? (
          <>
            <p className="note bad">
              <Warning weight="fill" />
              <span>
                {reason.what} {reason.fix}
              </span>
            </p>
            {item.shape && !item.geometry && <p className="method">The mark on the map shows where the server found the fault.</p>}
          </>
        ) : (
          <p className="note">
            {points > 1
              ? `This is a set of ${points} points. It marks places and has no area or length.`
              : 'This is a point. It marks a place and has no area or length.'}
          </p>
        )}
        <button type="button" className="text more" onClick={onDetails}>
          Full details
        </button>
      </section>
    );
  }
  const pair = pairIn(item.planar, item.geodesic, item.unit, units[item.unit]),
    planar = method === 'planar' || item.geodesic == null,
    value = planar ? item.planar : item.geodesic,
    grid = gridOf(item.measurement_crs),
    smaller = planar ? item.difference < 0 : item.difference > 0;
  return (
    <section className="caption chosen" aria-live="polite">
      <h1 dir="auto" title={item.name}>
        {item.name}
      </h1>
      <p className="figure">
        <Figure text={planar ? pair.planar : pair.geodesic} other={planar ? pair.geodesic : pair.planar} />
        <Menu.Root>
          <Menu.Trigger className="unit" aria-label={`Unit: ${pair.label}. Change`}>
            {pair.label}
            <CaretDown weight="bold" />
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner side="top" align="start" sideOffset={6} className="over">
              <Menu.Popup className="pop">
                <Menu.RadioGroup value={units[item.unit] || 'auto'} onValueChange={key => setUnit(item.unit, key === 'auto' ? null : key)}>
                  {[['auto', 'Best fit'], ...unitsFor(item.unit)].map(([key, text]) => (
                    <Menu.RadioItem closeOnClick key={key} value={key} className="line">
                      <span>{text}</span>
                      <Menu.RadioItemIndicator>
                        <Check weight="bold" />
                      </Menu.RadioItemIndicator>
                    </Menu.RadioItem>
                  ))}
                </Menu.RadioGroup>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </p>
      <div className="compare">
        {item.geodesic != null ? (
          <>
            <div className="choice" role="radiogroup" aria-label="Method">
              {[
                ['planar', 'Planar'],
                ['geodesic', 'Geodesic'],
              ].map(([key, text]) => (
                <button key={key} type="button" role="radio" aria-checked={method === key} onClick={() => setMethod(key)}>
                  {text}
                </button>
              ))}
            </div>
            <p>
              {item.difference === 0 ? (
                'Both methods give the same value.'
              ) : (
                <>
                  <b>{gap(item.difference, item.unit)}</b> {smaller ? 'less' : 'more'} than {planar ? 'geodesic' : 'planar'}, or{' '}
                  {fixed(Math.abs(item.percent), Math.abs(item.percent) < 0.0001 ? 6 : 4)}%
                </>
              )}
            </p>
          </>
        ) : (
          <p>Planar only. The geodesic value is not available for this feature.</p>
        )}
      </div>
      <p className="method">
        {planar ? `Planar is measured on a flat map grid, here ${grid.name}.` : 'Geodesic is measured on the curved surface of the earth.'}{' '}
        <span className="exact">
          Exact result: {exact(value)} {symbol(item.unit)}
          <Copy value={value} label="Copy exact value" />
        </span>
      </p>
      {item.notes.length > 0 && (
        <p className="note warn">
          <Warning weight="fill" />
          <span>{item.notes[0]}</span>
        </p>
      )}
      <button type="button" className="text more" onClick={onDetails}>
        Measurement details
      </button>
    </section>
  );
}
