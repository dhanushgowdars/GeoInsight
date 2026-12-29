import { MagnifyingGlass } from '@phosphor-icons/react';
import { compact } from '../../v4-measure/shared/geo';
import { Outline } from '../shared/parts';

export function Listing({ work, colourOf, onPick }) {
  const { layers, rows, query, setQuery, hoveredId, hover } = work;
  return <div className="listing">
    <label className="find"><MagnifyingGlass weight="bold" /><input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Filter by name" aria-label="Filter by name" /></label>
    {layers.map(layer => { const list = rows.filter(item => item.layer === layer.name); if (!list.length) return null;
      return <section key={layer.name}><h2>{layer.name}{list.length > 1 && <small>{list.length}</small>}</h2><ul>{list.map(item => <li key={item.id}><button type="button" className="entry" data-over={hoveredId === item.id || undefined} style={{ '--c': colourOf(item) }} onClick={() => onPick(item.id)} onPointerEnter={event => event.pointerType === 'mouse' && hover(item.id)} onPointerLeave={() => hover(null)}><Outline item={item} width={46} height={46} pad={3} /><span className="entry-name">{item.name}</span><span className="entry-size">{item.planar != null ? compact(item.planar, item.unit) : item.status === 'FAILED' ? 'Needs repair' : ''}</span></button></li>)}</ul></section>; })}
    {!rows.length && <div className="none"><p>{query ? `Nothing here is called “${query}”.` : 'Every layer is hidden.'}</p><button type="button" className="link" onClick={() => { setQuery(''); work.showAll(); }}>Show all features</button></div>}
  </div>;
}
