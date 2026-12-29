import { Drawer } from '@base-ui/react/drawer';

/** A panel that rises from the bottom of a phone screen. It closes by swiping down. */
export function Sheet({ open, onClose, children }) {
  return (
    <Drawer.Root
      open={open}
      onOpenChange={next => {
        if (!next) onClose();
      }}
    >
      <Drawer.Portal>
        <Drawer.Backdrop className="sheet-back" />
        <Drawer.Viewport className="sheet-view">
          <Drawer.Popup className="sheet">
            <span className="sheet-bar" />
            <Drawer.Content className="sheet-body">{children}</Drawer.Content>
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
