import { useEffect, useRef, useState } from 'react';
import { Dialog } from '@base-ui/react/dialog';
import { Command } from 'cmdk';

/** The command menu. `groups` is [{ heading, items: [{ id, label, detail, icon, keys, terms, run }] }]. */
export function CommandMenu({ open, onOpenChange, groups, placeholder, onQuery }) {
  const [query, setQuery] = useState(''),
    list = useRef(null);
  useEffect(() => {
    list.current?.scrollTo(0, 0);
  }, [query]);
  const change = next => {
    if (!next) setQuery('');
    onOpenChange(next);
  };
  return (
    <Dialog.Root open={open} onOpenChange={change}>
      <Dialog.Portal>
        <Dialog.Backdrop className="command-back" />
        <Dialog.Popup className="command" aria-label="Search and commands">
          <Command loop label="Search and commands">
            <div className="command-field">
              <Command.Input
                autoFocus
                value={query}
                onValueChange={value => {
                  setQuery(value);
                  onQuery?.(value);
                }}
                placeholder={placeholder}
              />
              <Dialog.Close className="command-esc" aria-label="Close">
                <kbd>Esc</kbd>
                <span>Close</span>
              </Dialog.Close>
            </div>
            <Command.List ref={list}>
              <Command.Empty>Nothing matches “{query}”.</Command.Empty>
              {groups
                .filter(group => group.items.length)
                .map(group => (
                  <Command.Group key={group.heading} heading={group.heading}>
                    {(query ? group.items : group.items.slice(0, group.short ?? 99)).map(item => (
                      <Command.Item
                        key={item.id}
                        value={`${item.label} ${item.id}`}
                        keywords={[item.detail || '', group.heading, item.terms || '']}
                        onSelect={() => {
                          change(false);
                          item.run();
                        }}
                      >
                        <span className="command-icon">{item.icon}</span>
                        <span className="command-label">{item.label}</span>
                        {item.detail && <span className="command-detail">{item.detail}</span>}
                        {item.keys && <kbd>{item.keys}</kbd>}
                      </Command.Item>
                    ))}
                  </Command.Group>
                ))}
            </Command.List>
          </Command>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
