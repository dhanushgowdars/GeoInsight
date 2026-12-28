import { Popover } from '@base-ui/react/popover';
import { CaretDown, SealCheck, WarningCircle } from '@phosphor-icons/react';

/** Compares the sample's result with values worked out independently, so anyone can see that the server calculates correctly. */
export function SampleCheck({ check }) {
  if (!check) return null;
  const passed = check.checks.filter(entry => entry.pass).length;
  return (
    <Popover.Root>
      <Popover.Trigger className="sample-check" data-bad={!check.ok || undefined}>
        {check.ok ? <SealCheck weight="fill" /> : <WarningCircle weight="fill" />}
        <span>{check.ok ? `Sample: all ${passed} known values match` : `Sample: ${passed} of ${check.checks.length} known values match`}</span>
        <CaretDown weight="bold" className="caret" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="top" align="start" sideOffset={8} collisionPadding={10} className="over">
          <Popover.Popup className="pop checks">
            <p>
              {check.ok
                ? 'The sample’s correct answers were worked out separately. The server returned the same values just now.'
                : 'At least one value differs from the known answer. Check the server before relying on it.'}
            </p>
            <table>
              <thead>
                <tr>
                  <th scope="col">Value</th>
                  <th scope="col">Known</th>
                  <th scope="col">Server</th>
                </tr>
              </thead>
              <tbody>
                {check.checks.map(entry => (
                  <tr key={entry.label} data-bad={!entry.pass || undefined}>
                    <th scope="row">{entry.label}</th>
                    <td>{String(entry.expected)}</td>
                    <td>{String(entry.actual)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
