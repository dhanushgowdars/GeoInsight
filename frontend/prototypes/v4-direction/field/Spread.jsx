import { signed } from '../../v4-measure/shared/geo';

/** Map colouring and its key. Each mark in the key is one feature. */
export function Spread({ items, worst, colourBy, setColourBy, selected, hoveredId, onHover, onPick, colourOf }) {
  const list = items.filter(item => item.percent != null), on = colourBy === 'difference', shown = list.find(item => item.id === hoveredId) || list.find(item => item.id === selected?.id);
  return <section className="spread" data-on={on || undefined}>
    <div className="spread-choice" role="radiogroup" aria-label="Colour the map by">{[['layer', 'Layers'], ['difference', 'Difference']].map(([key, text]) => <button key={key} type="button" role="radio" aria-checked={colourBy === key} onClick={() => setColourBy(key)}>{text}</button>)}</div>
    {on && <div className="spread-key"><div className="spread-marks">{list.map(item => <button key={item.id} type="button" tabIndex={-1} aria-label={item.name} data-shown={item === shown || undefined} style={{ left: `${Math.abs(item.percent) / worst * 100}%`, '--c': colourOf(item) }} onPointerEnter={() => onHover(item.id)} onPointerLeave={() => onHover(null)} onClick={() => onPick(item.id)} />)}</div>
      <p><span>0%</span><b>{shown ? `${shown.name}, ${signed(shown.percent, 4)}%` : 'Share missed by the flat map'}</b><span>{signed(-worst, 3)}%</span></p></div>}
  </section>;
}
