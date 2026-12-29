import { Fragment } from 'react';
import { Link } from 'react-router-dom';
import { Menu } from '@base-ui/react/menu';
import { ArrowSquareOut, CaretDown, Check } from '@phosphor-icons/react';
import { Mark } from './Mark';
import { API_DOCS, TOOLS, WORKSPACES } from './tools';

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

/**
 * The workspace switcher in the corner. It names the workspace you are in and opens the list of all of them.
 * On the start page (`start`) there is room, so the workspaces also stand side by side.
 */
export function ToolMenu({ current, start }) {
  const now = TOOLS.find(tool => tool.key === current);
  return (
    <>
      <Menu.Root>
        <Menu.Trigger
          className="brand"
          data-start={start || undefined}
          aria-label={now ? `GeoInsight ${now.label}, change workspace` : 'GeoInsight, choose a workspace'}
        >
          <Mark />
          <span className="brand-name">GeoInsight</span>
          <b>
            {now && <now.icon />}
            {now?.label || 'Workspaces'}
            <CaretDown weight="bold" className="caret" />
          </b>
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner sideOffset={8} align="start" className="over">
            <Menu.Popup className="pop tools">
              {TOOLS.map(tool => (
                <Fragment key={tool.key}>
                  {tool.key === 'guide' && <Menu.Separator className="rule" />}
                  <Menu.LinkItem closeOnClick className="tool" render={<Link to={tool.to} aria-current={tool.key === current ? 'page' : undefined} />}>
                    <Tool label={tool.label} detail={tool.detail} icon={tool.icon}>
                      {tool.key === current && <Check weight="bold" />}
                    </Tool>
                  </Menu.LinkItem>
                </Fragment>
              ))}
              <Menu.LinkItem closeOnClick className="tool" href={API_DOCS.href} target="_blank" rel="noreferrer">
                <Tool label={API_DOCS.label} detail={API_DOCS.detail} icon={API_DOCS.icon}>
                  <ArrowSquareOut />
                </Tool>
              </Menu.LinkItem>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
      {start && (
        <nav className="workspaces" aria-label="Workspaces">
          {WORKSPACES.map(tool => (
            <Link key={tool.key} to={tool.to} aria-current={tool.key === current ? 'page' : undefined}>
              {tool.label}
            </Link>
          ))}
        </nav>
      )}
    </>
  );
}
