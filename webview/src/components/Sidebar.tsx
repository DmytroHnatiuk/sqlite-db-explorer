import { useState } from 'react';
import { useDatabaseStore } from '../stores/databaseStore';

export function Sidebar() {
  const tables = useDatabaseStore(s => s.tables);
  const indexes = useDatabaseStore(s => s.indexes);
  const selectedTable = useDatabaseStore(s => s.selectedTable);
  const selectTable = useDatabaseStore(s => s.selectTable);
  const setViewMode = useDatabaseStore(s => s.setViewMode);

  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({ tables: true, views: true, indexes: true });

  const toggle = (section: string) =>
    setExpandedSections(prev => ({ ...prev, [section]: !prev[section] }));

  const tableItems = tables.filter(t => t.type === 'table');
  const viewItems = tables.filter(t => t.type === 'view');

  const handleTableClick = (name: string) => {
    selectTable(name);
    setViewMode('data');
  };

  return (
    <div className="sidebar" role="navigation" aria-label="Database objects">
      <div className="sidebar__section">
        <div className="sidebar__header" onClick={() => toggle('tables')} role="button" aria-expanded={expandedSections.tables}>
          {expandedSections.tables ? '\u25BE' : '\u25B8'} Tables ({tableItems.length})
        </div>
        {expandedSections.tables && tableItems.map(t => (
          <div
            key={t.name}
            className={`sidebar__item ${selectedTable === t.name ? 'sidebar__item--active' : ''}`}
            onClick={() => handleTableClick(t.name)}
            onKeyDown={e => e.key === 'Enter' && handleTableClick(t.name)}
            tabIndex={0}
            role="treeitem"
            aria-selected={selectedTable === t.name}
          >
            {t.name} <span style={{ marginLeft: 'auto', opacity: 0.5, fontSize: '11px' }}>{t.rowCount}</span>
          </div>
        ))}
      </div>

      {viewItems.length > 0 && (
        <div className="sidebar__section">
          <div className="sidebar__header" onClick={() => toggle('views')} role="button" aria-expanded={expandedSections.views}>
            {expandedSections.views ? '\u25BE' : '\u25B8'} Views ({viewItems.length})
          </div>
          {expandedSections.views && viewItems.map(v => (
            <div
              key={v.name}
              className={`sidebar__item ${selectedTable === v.name ? 'sidebar__item--active' : ''}`}
              onClick={() => handleTableClick(v.name)}
              onKeyDown={e => e.key === 'Enter' && handleTableClick(v.name)}
              tabIndex={0}
              role="treeitem"
              aria-selected={selectedTable === v.name}
            >
              {v.name}
            </div>
          ))}
        </div>
      )}

      <div className="sidebar__section">
        <div className="sidebar__header" onClick={() => toggle('indexes')} role="button" aria-expanded={expandedSections.indexes}>
          {expandedSections.indexes ? '\u25BE' : '\u25B8'} Indexes ({indexes.length})
        </div>
        {expandedSections.indexes && indexes.map(idx => (
          <div key={idx.name} className="sidebar__item" title={`${idx.unique ? 'UNIQUE ' : ''}INDEX on ${idx.tableName} (${idx.columns.join(', ')})`}>
            {idx.name}
            <span style={{ marginLeft: 'auto', opacity: 0.5, fontSize: '11px' }}>{idx.tableName}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
