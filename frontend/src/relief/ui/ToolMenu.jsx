import { Link } from 'react-router-dom';
import { Menu } from '@base-ui/react/menu';
import { ArrowSquareOut, CaretDown, Check } from '@phosphor-icons/react';
import { Mark } from './Mark';
import { API_DOCS, TOOLS } from './tools';

const Tool = ({ label, detail, icon: Icon, children }) => (
  <>
    <Icon />
    <span>
      <b>{label}</b>
      <small>{detail}</small>
    </span>
    {children}
  </>
);

/** The GeoInsight name in the corner. It opens the list of tools. */
export function ToolMenu({ current }) {
  return (
    <Menu.Root>
      <Menu.Trigger className="brand" aria-label="GeoInsight tools">
        <Mark />
        <span>GeoInsight</span>
        <CaretDown weight="bold" className="caret" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner sideOffset={8} align="start" className="over">
          <Menu.Popup className="pop tools">
            {TOOLS.map(tool => (
              <Menu.LinkItem
                key={tool.key}
                closeOnClick
                className="tool"
                render={<Link to={tool.to} aria-current={tool.key === current ? 'page' : undefined} />}
              >
                <Tool label={tool.label} detail={tool.detail} icon={tool.icon}>
                  {tool.key === current && <Check weight="bold" />}
                </Tool>
              </Menu.LinkItem>
            ))}
            <Menu.Separator className="rule" />
            <Menu.LinkItem closeOnClick className="tool" href={API_DOCS.href} target="_blank" rel="noreferrer">
              <Tool label={API_DOCS.label} detail={API_DOCS.detail} icon={API_DOCS.icon}>
                <ArrowSquareOut />
              </Tool>
            </Menu.LinkItem>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
