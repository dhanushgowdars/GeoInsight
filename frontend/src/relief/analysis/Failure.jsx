import { WarningOctagon } from '@phosphor-icons/react';

// What to do about the limits the server states. The server's own sentence is shown above it.
const ADVICE = [
  [/at most|exceeds|too many/i, 'Split the files into smaller surveys and check each one.'],
  [/extent|250 km|diagonal/i, 'These tools work on one local area. Split the files by region.'],
  [/no measurable|at least one|contains no|provide at least/i, 'Check that this is the right file. Measure shows what each file contains.'],
];

/** The files opened, but the server could not work out a result for them. */
export function Failure({ work, title }) {
  const { text } = work.failure,
    advice = ADVICE.find(([test]) => test.test(text));
  return (
    <section className="failure" role="alert">
      <WarningOctagon weight="fill" />
      <h1>{title}</h1>
      <p>{/[.!?]$/.test(text) ? text : `${text}.`}</p>
      {advice && <p>{advice[1]}</p>}
      <div>
        <button type="button" className="solid" onClick={work.retry}>
          <span>Try again</span>
        </button>
        <button type="button" className="text" onClick={work.reset}>
          Start again with other files
        </button>
      </div>
    </section>
  );
}
