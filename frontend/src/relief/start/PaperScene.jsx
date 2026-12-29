import { useEffect, useMemo, useRef, useState } from 'react';
import { Sketch } from '../map/Sketch';
import { loadScene, roomFor } from './room';

const NONE = new Set(),
  nothing = () => {};

/** The same picture without WebGL: only the shapes, in the colours and patterns of `scene.paper`. */
export function PaperScene({ scene }) {
  const holder = useRef(null),
    [data, setData] = useState(null),
    [room, setRoom] = useState(null);
  useEffect(() => {
    let alive = true,
      watch;
    Promise.all([loadScene(scene), document.fonts.ready]).then(([loaded]) => {
      if (!alive || !holder.current) return;
      const app = holder.current.closest('.app'),
        measure = () => setRoom(roomFor(app));
      watch = new ResizeObserver(measure);
      watch.observe(app);
      setData(loaded);
    }, nothing);
    return () => {
      alive = false;
      watch?.disconnect();
    };
  }, [scene]);
  const items = useMemo(
    () =>
      (data?.features || [])
        .filter(({ properties }) => scene.paper[properties.layer])
        .map(({ geometry, properties }, index) => ({
          index,
          layer: properties.layer,
          shape: geometry,
          kind: /Polygon/.test(geometry.type) ? 'polygon' : /Line/.test(geometry.type) ? 'line' : 'point',
          sign: scene.paper[properties.layer].sign,
          state: 'ok',
        })),
    [data, scene],
  );
  const pick = key => Object.fromEntries(Object.entries(scene.paper).map(([layer, look]) => [layer, look[key]])),
    [w, s, e, n] = room && !room.beside && scene.view.phone?.box ? scene.view.phone.box : scene.view.box;
  const focus = [
    {
      index: 'view',
      shape: {
        type: 'LineString',
        coordinates: [
          [w, s],
          [e, n],
        ],
      },
    },
  ];
  return (
    <div ref={holder} className="paper-scene">
      {room && (
        <Sketch
          items={items}
          all={items}
          focus={focus}
          exactly
          label={scene.about}
          hidden={NONE}
          colours={pick('colour')}
          marks={pick('mark')}
          padding={room}
          plan
          onSelect={nothing}
          onHover={nothing}
        />
      )}
    </div>
  );
}
