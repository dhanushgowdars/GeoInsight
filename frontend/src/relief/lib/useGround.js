import { useCallback, useState } from 'react';
import { useBase } from '../map/base';
import { GRAPHICS } from './graphics';
import { recall, remember } from './storage';

/** The visitor's choices for the map: which background, how heavy, how tall, with or without names. A `flat` page opens in 2D. */
export function useGround(items, start, flat = false) {
  const [wanted, setWanted] = useState(() => recall('ground')),
    [light, setLight] = useState(GRAPHICS === 'light'),
    [slow, setSlow] = useState(false),
    [look, setLook] = useState({ ground: 'natural', solid: GRAPHICS === 'full' && !flat, names: true }),
    [bearing, setBearing] = useState(0);
  const ground = useBase(items, wanted, start);
  const choose = useCallback(key => {
    setWanted(key);
    remember('ground', key);
  }, []);
  const ready = useCallback(instance => {
    instance.on('rotate', () => setBearing(instance.getBearing()));
    setBearing(instance.getBearing());
  }, []);
  // Steep country is drawn with less added height.
  const height = ground.base === 'relief' && ground.range && ground.range[1] - ground.range[0] > 700 ? 1.15 : 1.7;
  return {
    ground,
    flat,
    choose,
    light,
    setLight,
    slow,
    look,
    setLook,
    bearing,
    ready,
    height,
    sketch: GRAPHICS === 'none',
    raised: ['satellite', 'relief'].includes(ground.base),
    lighten: () => {
      setLight(true);
      setLook(now => ({ ...now, solid: false }));
      setSlow(false);
    },
    keepFull: () => {
      setSlow(false);
      remember('slow-seen', '1');
    },
    reportSlow: () => {
      if (!light && !recall('slow-seen')) setSlow(true);
    },
  };
}
