import {FolderSearch} from 'lucide-react';
import type {ReactNode} from 'react';
import './resource-empty-state.css';

export default function ResourceEmptyState({title, description, icon, children}: {
  title: string;
  description?: string;
  icon?: ReactNode;
  children?: ReactNode;
}) {
  return <section className="resource-empty">
    <span className="resource-empty-badge" aria-hidden="true">
      <span className="resource-empty-badge-core">
        {icon ?? <FolderSearch size={26} strokeWidth={1.6} aria-hidden="true"/>}
      </span>
    </span>
    <h2>{title}</h2>
    {description && <p>{description}</p>}
    {children && <div className="resource-empty-actions">{children}</div>}
  </section>;
}
