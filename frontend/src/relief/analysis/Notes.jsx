import { Warning } from '@phosphor-icons/react';
import { num } from '../lib/geo';
import { gridOf } from '../lib/explain';
import { Facts, Fold } from '../ui/Fold';

/** Features the server left out of a result. `groups` is [[file name, [{ feature_id, reason }]]]. */
export function LeftOut({ groups }) {
  const list = groups.filter(([, features]) => features?.length),
    total = list.reduce((sum, [, features]) => sum + features.length, 0);
  if (!total) return null;
  return (
    <section className="fault warn">
      <p>
        <Warning weight="fill" />
        <b>{total === 1 ? '1 feature was left out of this result' : `${num(total)} features were left out of this result`}</b>
      </p>
      <p>The server could not use them, so the totals are incomplete. Correct them in the source file, then open it again.</p>
      <ul className="left-out">
        {list.flatMap(([name, features]) =>
          features.map((feature, index) => (
            <li key={`${name}-${index}`}>
              <b dir="auto">{feature.feature_id}</b> {list.length > 1 && <span dir="auto">in {name}</span>}
              <small>{feature.reason}</small>
            </li>
          )),
        )}
      </ul>
    </section>
  );
}

/** How the server worked, on which grid, and what it warns about. */
export function Method({ result, how, open }) {
  const grid = gridOf(result.measurement_crs);
  return (
    <Fold title="Method and limits" open={open}>
      <p className="soft">{how}</p>
      <Facts
        rows={[
          ['Grid', grid.name === result.measurement_crs ? grid.name : `${grid.name}, ${grid.code}`],
          ['Method', result.method.replaceAll('_', ' ')],
        ]}
      />
      {result.warnings?.map(note => (
        <p key={note} className="soft">
          {note}
        </p>
      ))}
    </Fold>
  );
}
