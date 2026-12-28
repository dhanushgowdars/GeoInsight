// The credit line each background asks for. OpenStreetMap also asks for a link.
const osm = name => (
  <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
    {name}
  </a>
);
const OSM = osm('© OpenStreetMap contributors');
const HEIGHTS = 'Heights: AWS Terrain Tiles, Mapzen (SRTM, GMTED2010, ETOPO1)';
const IMAGERY = <>Contains modified Copernicus Sentinel data 2025. Map data {OSM}, Overture Maps Foundation. Heights: AWS Terrain Tiles.</>;
// The same credit in fewer words, so that a phone can show all of it.
const IMAGERY_SHORT = <>{osm('© OpenStreetMap')}, Overture, AWS. Modified Copernicus Sentinel data 2025</>;

/** `ground` is null for the start screen, which always shows saved imagery. */
export function creditFor(ground, short) {
  if (!ground || ground.base === 'satellite') return short ? IMAGERY_SHORT : IMAGERY;
  if (ground.drawn) return <>{OSM}, Overture Maps Foundation</>;
  return { relief: HEIGHTS, streets: OSM }[ground.base] || null;
}
