import { Link, useLocation } from 'react-router-dom';
import '../../relief/relief.css';
import './notFound.css';
import { useReliefPage } from '../../relief/lib/useReliefPage';
import { ToolMenu } from '../../relief/ui/ToolMenu';
import { TOOLS } from '../../relief/ui/tools';

export default function NotFound() {
  useReliefPage('reading');
  const { pathname } = useLocation();
  return (
    <div className="lost">
      <header className="top">
        <ToolMenu />
      </header>
      <main>
        <h1>There is no page here</h1>
        <p>
          Nothing is at <b>{pathname}</b>. The address may be mistyped or out of date.
        </p>
        <nav aria-label="GeoInsight pages">
          {TOOLS.map(tool => (
            <Link key={tool.key} to={tool.to} className="tool">
              <tool.icon />
              <span>
                <b>{tool.label}</b>
                <small>{tool.detail}</small>
              </span>
            </Link>
          ))}
        </nav>
      </main>
    </div>
  );
}
