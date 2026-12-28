// Areas with imagery, heights and streets saved in the application. They cover the samples and the
// start screen. An area is matched by position alone, never by file name, and nothing outside this
// folder knows which areas exist. Sources and build steps: ground/README.md.
import nuguWide from './ground/nugu-wide.webp';
import nuguCore from './ground/nugu-core.webp';
import nuguHeights from './ground/nugu-heights.png';
import nuguStreets from './ground/nugu-streets.json?url';
import squareImage from './ground/square.webp';
import squareHeights from './ground/square-heights.png';
import squareStreets from './ground/square-streets.json?url';

/** Boxes are west, south, east, north. `range` is the usual lowest and highest ground in metres. */
export const AREAS = {
  nugu: {
    box: [76.05, 11.62, 76.92, 12.3],
    range: [640, 1000],
    images: [
      [nuguWide, [76.05, 11.62, 76.92, 12.3]],
      [nuguCore, [76.37, 11.86, 76.75, 12.12]],
    ],
    heights: { url: nuguHeights, z: 11, x: 1456, y: 953 },
    streets: nuguStreets,
    limits: {
      maxBounds: [
        [75.9, 11.4],
        [77.05, 12.5],
      ],
      minZoom: 9.6,
    },
    phoneZoom: 9.2,
  },
  square: {
    box: [74.93, 12.6, 75.07, 12.72],
    range: [0, 110],
    images: [[squareImage, [74.93, 12.6, 75.07, 12.72]]],
    heights: { url: squareHeights, z: 12, x: 2900, y: 1902 },
    streets: squareStreets,
  },
};

/** The landscape behind the start screen. */
export const HOME = {
  area: 'nugu',
  desktop: { center: [76.428, 11.936], zoom: 12.6, pitch: 62, bearing: -14, maxZoom: 18 },
  phone: { center: [76.44, 11.915], zoom: 11.75, pitch: 34, bearing: -10, maxZoom: 18 },
};

export const areaFor = box =>
  (box &&
    Object.keys(AREAS).find(key => {
      const [w, s, e, n] = AREAS[key].box;
      return box[0] >= w && box[1] >= s && box[2] <= e && box[3] <= n;
    })) ||
  null;
