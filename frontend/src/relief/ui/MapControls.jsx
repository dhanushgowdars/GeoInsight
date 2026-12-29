import { Popover } from '@base-ui/react/popover';
import { ArrowsOutSimple, Compass, Minus, Mountains, Plus, StackSimple } from '@phosphor-icons/react';
import { SwitchRow } from './controls';
import { Tip } from './Tip';

/** One slim bar beside the map. Every button has a name on hover and focus. `children` are the page's own layer choices. `view` comes from useGround. */
export function MapControls({ view, map, phone, calm, onFit, fitTip = 'Bring every feature into view', dimmable = true, children }) {
  const { ground, look, setLook, light, setLight, sketch, raised, height, bearing } = view;
  return (
    <nav className="controls" aria-label="Map controls">
      <Popover.Root>
        <Tip label="Map layers" side="left">
          <Popover.Trigger className="tool-button">
            <StackSimple />
          </Popover.Trigger>
        </Tip>
        <Popover.Portal>
          <Popover.Positioner side={phone ? 'bottom' : 'left'} align={phone ? 'end' : 'start'} sideOffset={10} collisionPadding={12} className="over">
            <Popover.Popup className="pop layers">
              {!sketch && (
                <>
                  <p className="pop-head">Background map</p>
                  <div className="grounds" role="radiogroup" aria-label="Map">
                    {ground.options.map(item => (
                      <button key={item.key} type="button" role="radio" aria-checked={ground.base === item.key} onClick={() => view.choose(item.key)}>
                        <b>{item.label}</b>
                        <small>{ground.lost === item.key ? (ground.drawn ? 'Saved copy of this area' : 'Not available here') : item.detail}</small>
                      </button>
                    ))}
                  </div>
                </>
              )}
              {children}
              {!sketch && ground.base !== 'streets' && <hr className="rule" />}
              {!sketch && raised && (
                <SwitchRow on={look.solid} onClick={() => setLook({ ...look, solid: !look.solid })}>
                  <span>Raised terrain, {height} times height</span>
                </SwitchRow>
              )}
              {dimmable && ground.base === 'satellite' && !sketch && (
                <SwitchRow on={look.ground === 'quiet'} onClick={() => setLook({ ...look, ground: look.ground === 'quiet' ? 'natural' : 'quiet' })}>
                  <span>Dim the imagery</span>
                </SwitchRow>
              )}
              {!sketch && ['satellite', 'plain'].includes(ground.base) && (
                <SwitchRow on={look.names} onClick={() => setLook({ ...look, names: !look.names })}>
                  <span>{ground.base === 'plain' ? 'Degree labels' : 'Place names'}</span>
                </SwitchRow>
              )}
              {!sketch && (
                <SwitchRow
                  on={light}
                  onClick={() => {
                    setLight(!light);
                    setLook({ ...look, solid: light && !view.flat });
                  }}
                >
                  <span>Lighter map for slow devices</span>
                </SwitchRow>
              )}
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
      {!sketch && !phone && raised && (
        <Tip label={look.solid ? 'Lay the terrain flat' : 'Raise the terrain in 3D'} side="left">
          <button
            type="button"
            className="tool-button"
            aria-label="3D terrain"
            aria-pressed={look.solid}
            onClick={() => setLook({ ...look, solid: !look.solid })}
          >
            <Mountains weight={look.solid ? 'fill' : 'regular'} />
          </button>
        </Tip>
      )}
      {!sketch && !phone && (
        <Tip label="Turn the map so north is at the top" side="left">
          <button type="button" className="tool-button" aria-label="North up" onClick={() => map.current?.easeTo({ bearing: 0, duration: calm ? 0 : 500 })}>
            <Compass style={{ rotate: `${-bearing}deg` }} />
          </button>
        </Tip>
      )}
      <Tip label={fitTip} side="left">
        <button type="button" className="tool-button" aria-label="Fit features" onClick={onFit}>
          <ArrowsOutSimple />
        </button>
      </Tip>
      {!sketch && !phone && (
        <>
          <Tip label="Zoom in" side="left">
            <button type="button" className="tool-button" data-apart onClick={event => map.current?.zoomIn({}, { originalEvent: event.nativeEvent })}>
              <Plus />
            </button>
          </Tip>
          <Tip label="Zoom out" side="left">
            <button type="button" className="tool-button" onClick={event => map.current?.zoomOut({}, { originalEvent: event.nativeEvent })}>
              <Minus />
            </button>
          </Tip>
        </>
      )}
    </nav>
  );
}
