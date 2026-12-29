import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu } from '@base-ui/react/menu';
import {
  ArrowRight,
  ArrowSquareOut,
  ArrowsOutSimple,
  CaretDown,
  Compass,
  HandGrabbing,
  List,
  MagnifyingGlass,
  Minus,
  Mountains,
  Plus,
  StackSimple,
} from '@phosphor-icons/react';
import '../../relief/relief.css';
import './guide.css';
import { API_DOCS_URL } from '../../services/server';
import { creditFor } from '../../relief/map/credits';
import { useReliefPage } from '../../relief/lib/useReliefPage';
import { ToolMenu } from '../../relief/ui/ToolMenu';
import { WORKSPACES } from '../../relief/ui/tools';
import { CheckFigure, DifferenceFigure, GridFigure } from './figures';
import reservoir from './pictures/reservoir.webp';
import {
  BACKGROUNDS,
  ENDPOINTS,
  EXAMPLES,
  EXPORTS,
  FILE_LIMITS,
  FORMATS,
  GRIDS,
  KEYS,
  LIMITS,
  METHOD_STEPS,
  QUESTIONS,
  SECTIONS,
  STATUSES,
  STEPS,
  TOPICS,
  WORKSPACE_NOTES,
} from './content';

/** The section being read, which is the last one whose heading has passed the top of the window. */
function useReading() {
  const [now, setNow] = useState(SECTIONS[0][0]);
  useEffect(() => {
    let frame = 0;
    const read = () => {
      frame = 0;
      const end = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      const passed = SECTIONS.filter(([id]) => document.getElementById(id)?.getBoundingClientRect().top < 160);
      setNow((end ? SECTIONS : passed).at(-1)?.[0] || SECTIONS[0][0]);
    };
    const later = () => {
      frame ||= requestAnimationFrame(read);
    };
    later();
    window.addEventListener('scroll', later, { passive: true });
    window.addEventListener('resize', later);
    return () => {
      window.removeEventListener('scroll', later);
      window.removeEventListener('resize', later);
      cancelAnimationFrame(frame);
    };
  }, []);
  return now;
}

const Section = ({ id, lead, children }) => (
  <section id={id} aria-labelledby={`${id}-title`}>
    <h2 id={`${id}-title`}>{SECTIONS.find(entry => entry[0] === id)[1]}</h2>
    {lead && <p className="lead-text">{lead}</p>}
    {children}
  </section>
);

/** Names and explanations in two columns. */
const Terms = ({ rows, wide }) => (
  <dl className="terms" data-wide={wide || undefined}>
    {rows.map(([name, text]) => (
      <div key={name}>
        <dt>{name}</dt>
        <dd>{text}</dd>
      </div>
    ))}
  </dl>
);

function Workspace({ tool }) {
  const note = WORKSPACE_NOTES[tool.key],
    [picture, phone] = note.pictures;
  return (
    <article className="workspace-note" aria-labelledby={`about-${tool.key}`}>
      <a className="shot" href={picture} target="_blank" rel="noreferrer" aria-label={`Open the picture of ${tool.label} at full size`}>
        <picture>
          <source media="(max-width: 760px)" srcSet={phone} width="760" height="1364" />
          <img src={picture} alt={note.alt} width="1600" height="1100" loading="lazy" decoding="async" />
        </picture>
      </a>
      <div>
        <h3 id={`about-${tool.key}`}>
          <tool.icon />
          {tool.label}
        </h3>
        <p className="question">{note.question}</p>
        <p>{note.text}</p>
        <dl>
          <dt>You need</dt>
          <dd>{note.needs}</dd>
          <dt>You get</dt>
          <dd>{note.gives}</dd>
        </dl>
        <Link className="go" to={tool.to}>
          Open {tool.label}
          <ArrowRight weight="bold" />
        </Link>
      </div>
    </article>
  );
}

const CONTROLS = [
  [HandGrabbing, 'Move', 'Drag. On a touch screen, use one finger.'],
  [Plus, 'Zoom in', 'Or scroll, or pinch with two fingers.'],
  [Minus, 'Zoom out', 'The scale bar follows.'],
  [Compass, 'North up', 'Turns the map back. To turn or tilt it, drag with the right mouse button.'],
  [ArrowsOutSimple, 'Fit features', 'Brings your shapes back into view.'],
  [Mountains, 'Terrain in 3D', 'Raises or flattens the ground. It never changes a measurement.'],
  [StackSimple, 'Map layers', 'Changes the background, hides categories and turns names on or off.'],
];

const REVIEW = [
  [
    'square',
    'Known size',
    <>
      In <Link to="/geospatial">Measure</Link>, open the 100 m square. The planar area is exactly <b>10,000 m²</b> and the perimeter <b>400 m</b>, both in
      EPSG:32643.
    </>,
  ],
  [
    'quality',
    'Invalid data',
    <>
      In <Link to="/geospatial/quality">Survey quality</Link>, choose “Check with known values”. Of <b>3 records</b>, one is measured, one is a point, and one
      fails with <code>TRANSFORM_FAILED</code>.
    </>,
  ],
  [
    'compare',
    'Change',
    <>
      In <Link to="/geospatial/compare">Compare</Link>, the later square stands 50 m to the side. The server returns <b>5,000 m²</b> removed, unchanged and
      added.
    </>,
  ],
  [
    'topology',
    'Overlap',
    <>
      In <Link to="/geospatial/topology">Topology</Link>, two 100 m squares share a strip 50 m wide. The server finds <b>one overlap of 5,000 m²</b>.
    </>,
  ],
  [
    'routes',
    'Crossing',
    <>
      In <Link to="/geospatial/routes">Routes</Link>, a 140 m line crosses a zone. The server returns <b>40 m inside</b> and <b>100 m outside</b>.
    </>,
  ],
];

function Questions() {
  const [query, setQuery] = useState(''),
    [topic, setTopic] = useState(null);
  const found = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/);
    return QUESTIONS.filter(([kind, ask, answer]) => (!topic || kind === topic) && words.every(word => `${ask} ${answer}`.toLowerCase().includes(word)));
  }, [query, topic]);
  return (
    <>
      <div className="ask-tools">
        <label className="ask-search">
          <MagnifyingGlass />
          <input
            type="search"
            value={query}
            onChange={event => setQuery(event.target.value)}
            placeholder="Search the questions"
            aria-label="Search the questions"
          />
        </label>
        <div className="choice" role="group" aria-label="Topic">
          {[null, ...TOPICS].map(entry => (
            <button key={entry || 'all'} type="button" aria-pressed={topic === entry} onClick={() => setTopic(entry)}>
              {entry || 'All'}
            </button>
          ))}
        </div>
        <p role="status">
          {found.length} of {QUESTIONS.length}
        </p>
      </div>
      {found.map(([, ask, answer]) => (
        <details key={ask} className="ask-one">
          <summary>
            {ask}
            <CaretDown weight="bold" />
          </summary>
          <p>{answer}</p>
        </details>
      ))}
      {!found.length && (
        <p className="nothing">
          No question matches.{' '}
          <button
            type="button"
            className="text"
            onClick={() => {
              setQuery('');
              setTopic(null);
            }}
          >
            Show all questions
          </button>
        </p>
      )}
    </>
  );
}

export default function GeoGuide() {
  useReliefPage('reading');
  const now = useReading(),
    { hash } = useLocation();
  // The page's code arrives after the address, so the browser cannot jump to the section by itself.
  useEffect(() => {
    if (hash) document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView({ behavior: 'instant' });
  }, [hash]);
  return (
    <div className="guide">
      <header className="top">
        <ToolMenu current="guide" />
        <span className="gap" />
        <Menu.Root>
          <Menu.Trigger className="labelled contents-button">
            <List weight="bold" />
            Contents
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner sideOffset={8} align="end" className="over">
              <Menu.Popup className="pop contents-list">
                {SECTIONS.map(([id, name]) => (
                  <Menu.LinkItem key={id} closeOnClick href={`#${id}`}>
                    {name}
                  </Menu.LinkItem>
                ))}
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </header>
      <div className="opening">
        <img
          src={reservoir}
          alt="Satellite view of the hills and fields around the Nugu Reservoir in Karnataka, with the outline of the reservoir from the example file."
          width="2000"
          height="700"
          fetchPriority="high"
        />
        <div>
          <h1>Using GeoInsight, and how it measures</h1>
          <p>
            GeoInsight measures the shapes in a survey file. This guide shows what each workspace answers, how every value is calculated and where the limits
            are.
          </p>
        </div>
        <p className="opening-credit">{creditFor(null, true)}</p>
      </div>
      <div className="guide-body">
        <nav className="contents" aria-label="Contents">
          <ul>
            {SECTIONS.map(([id, name]) => (
              <li key={id}>
                <a href={`#${id}`} aria-current={now === id ? 'location' : undefined}>
                  {name}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <main>
          <Section id="quick-start">
            <ol className="steps">
              {STEPS.map(([name, text]) => (
                <li key={name}>
                  <h3>{name}</h3>
                  <p>{text}</p>
                </li>
              ))}
            </ol>
          </Section>

          <Section
            id="pages"
            lead="Each one answers one kind of question. They share the same map and controls, and a file you open in one is offered in the others."
          >
            {WORKSPACES.map(tool => (
              <Workspace key={tool.key} tool={tool} />
            ))}
          </Section>

          <Section
            id="planar-geodesic"
            lead="There are two sound ways to measure land. GeoInsight calculates both, so you can see how much the choice matters for your file."
          >
            <div className="pair">
              <figure>
                <GridFigure />
                <figcaption>
                  A flat grid cannot follow the curved earth. A UTM grid cuts through the surface, so it is a little too small in the middle of its zone and a
                  little too large at the edges. The bend is exaggerated here.
                </figcaption>
              </figure>
              <figure>
                <DifferenceFigure />
                <figcaption>
                  Planar area compared with geodesic area across one zone, from the UTM scale formula. The two dots are results from the server for the example
                  files.
                </figcaption>
              </figure>
            </div>
            <div className="methods">
              <div>
                <h3>Planar</h3>
                <p>
                  Measured on a flat grid in metres. Use it when your work is on that grid, for example with site drawings, or with surveys in the same UTM
                  zone. The three analyses use it too.
                </p>
              </div>
              <div>
                <h3>Geodesic</h3>
                <p>
                  Measured on the WGS84 ellipsoid, a smooth model of the earth. Use it to compare land in different zones, or for features many kilometres long.
                  Edges follow the shortest path between two points.
                </p>
              </div>
            </div>
            <table className="example-values">
              <caption>Nugu Reservoir, from the first example in Measure</caption>
              <tbody>
                <tr>
                  <th scope="row">Planar, UTM zone 43N</th>
                  <td>98,27,820.32699 m²</td>
                </tr>
                <tr>
                  <th scope="row">Geodesic, WGS84</th>
                  <td>98,29,683.398293 m²</td>
                </tr>
                <tr>
                  <th scope="row">Planar minus geodesic</th>
                  <td>−1,863.071303 m², or −0.0190%</td>
                </tr>
              </tbody>
            </table>
          </Section>

          <Section id="trust" lead="The same five steps run for every feature. An invalid feature never stops the rest of the file.">
            <ol className="steps">
              {METHOD_STEPS.map(([name, text]) => (
                <li key={name}>
                  <h3>{name}</h3>
                  <p>{text}</p>
                </li>
              ))}
            </ol>
            <h3>Which grid is used</h3>
            <Terms rows={GRIDS} wide />
            <h3>What each status means</h3>
            <Terms rows={STATUSES} />
            <h3>How the analyses use the shapes</h3>
            <p>
              Compare, Topology and Routes put both files on one UTM zone and cut the shapes against each other. The areas and lengths belong to the pieces that
              result, and the map draws those same pieces. If records were left out because they could not be measured, the page says how many.
            </p>
          </Section>

          <Section id="files">
            <table className="formats">
              <thead>
                <tr>
                  <th scope="col">Format</th>
                  <th scope="col">Ending</th>
                  <th scope="col">What to know</th>
                </tr>
              </thead>
              <tbody>
                {FORMATS.map(([name, ending, text]) => (
                  <tr key={name}>
                    <th scope="row">{name}</th>
                    <td>{ending}</td>
                    <td>{text}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <h3>How large a file can be</h3>
            <Terms rows={FILE_LIMITS} wide />
          </Section>

          <Section
            id="examples"
            lead="Examples are uploaded and measured like any other file. Some are mapped places and some are invented, and the result always says which."
          >
            <table className="examples">
              <thead>
                <tr>
                  <th scope="col">Example</th>
                  <th scope="col">Opens in</th>
                  <th scope="col">What it is</th>
                  <th scope="col">Mapped or invented</th>
                </tr>
              </thead>
              <tbody>
                {EXAMPLES.map(([tool, to, name, text, origin]) => (
                  <tr key={name}>
                    <th scope="row">{name}</th>
                    <td data-label="Opens in">
                      <Link to={to}>{tool}</Link>
                    </td>
                    <td>{text}</td>
                    <td>{origin}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Section>

          <Section id="map" lead="The bar beside the map has the same buttons in every workspace. On a phone, it keeps the two that fingers cannot replace.">
            <ul className="map-keys">
              {CONTROLS.map(([Icon, name, text]) => (
                <li key={name}>
                  <Icon />
                  <p>
                    <b>{name}</b> {text}
                  </p>
                </li>
              ))}
            </ul>
            <h3>Backgrounds</h3>
            <Terms rows={BACKGROUNDS} />
            <p>If a map service does not answer, GeoInsight says so and keeps your shapes on the map. Measurements never depend on it.</p>
          </Section>

          <Section id="keys" lead="Shortcuts work when you are not typing in a field. On a Mac, use ⌘ in place of Ctrl.">
            <div className="key-groups">
              {KEYS.map(([name, rows]) => (
                <table key={name}>
                  <caption>{name}</caption>
                  <tbody>
                    {rows.map(([keys, text]) => (
                      <tr key={text}>
                        <th scope="row">
                          {keys.map(key => (
                            <kbd key={key}>{key}</kbd>
                          ))}
                        </th>
                        <td>{text}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ))}
            </div>
            <p>Tab reaches every control. Panel edges, the divider in Compare and the strip in Survey quality take the arrow keys once they have the focus.</p>
          </Section>

          <Section
            id="exports"
            lead="Export is at the top right once a file is open. A file you save has the server’s full precision, while the page rounds values for reading."
          >
            <table className="exports">
              <thead>
                <tr>
                  <th scope="col">File</th>
                  <th scope="col">Format</th>
                  <th scope="col">What is in it</th>
                </tr>
              </thead>
              {EXPORTS.map(([tool, rows]) => (
                <tbody key={tool}>
                  <tr>
                    <th scope="rowgroup" colSpan="3">
                      {tool}
                    </th>
                  </tr>
                  {rows.map(([name, format, text]) => (
                    <tr key={name}>
                      <th scope="row">{name}</th>
                      <td>{format}</td>
                      <td>{text}</td>
                    </tr>
                  ))}
                </tbody>
              ))}
            </table>
          </Section>

          <Section
            id="reviewer"
            lead="These small files have answers that you can work out from their size. In the four analysis workspaces, “Check with known values” opens the file and compares the server’s answer with the known one."
          >
            <ul className="checks-list">
              {REVIEW.map(([key, name, text]) => (
                <li key={key}>
                  <CheckFigure kind={key} />
                  <div>
                    <h3>{name}</h3>
                    <p>{text}</p>
                  </div>
                </li>
              ))}
            </ul>
            <p>They show that these cases are calculated correctly. They do not certify your own survey.</p>
          </Section>

          <Section id="limits">
            <Terms rows={LIMITS} />
          </Section>

          <Section id="troubleshooting">
            <Questions />
          </Section>

          <Section id="api" lead="The pages use a public HTTP interface, and you can call it from your own programs.">
            <table className="endpoints">
              <thead>
                <tr>
                  <th scope="col">Request</th>
                  <th scope="col">What it does, or what it needs</th>
                </tr>
              </thead>
              <tbody>
                {ENDPOINTS.map(([verb, path, text]) => (
                  <tr key={path}>
                    <th scope="row">
                      <b>{verb}</b> <code>{path}</code>
                    </th>
                    <td>{text}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <a className="go" href={API_DOCS_URL} target="_blank" rel="noreferrer">
              Open the API documentation
              <ArrowSquareOut weight="bold" />
            </a>
          </Section>
        </main>
      </div>
    </div>
  );
}
