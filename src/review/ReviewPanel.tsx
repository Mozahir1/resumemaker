import { CircleCheck, Info, TriangleAlert } from 'lucide-react';
import type { Check } from './checks';

export function ReviewPanel({ checks, onJump }: { checks: Check[]; onJump: (path: string) => void }) {
  const warns = checks.filter((c) => c.level === 'warn');
  const infos = checks.filter((c) => c.level === 'info');
  return (
    <div className="panel-scroll">
      <div className="card">
        <div className="card-head">
          <span className="card-title">Quick checks</span>
        </div>
        <div className="card-body">
          {checks.length === 0 ? (
            <div className="check ok">
              <CircleCheck size={16} /> <span>Nothing to flag. Looks clean.</span>
            </div>
          ) : (
            <ul className="check-list">
              {[...warns, ...infos].map((c, i) => (
                <li key={i}>
                  <button type="button" className={`check ${c.level}`} disabled={!c.path} onClick={() => c.path && onJump(c.path)}>
                    {c.level === 'warn' ? <TriangleAlert size={16} /> : <Info size={16} />}
                    <span>{c.message}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="hint">Click a check to jump to the box. These are hints, not rules. Spelling is underlined right in the text boxes.</p>
        </div>
      </div>
    </div>
  );
}
