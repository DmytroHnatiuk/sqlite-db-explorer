import { useMemo, useCallback, useEffect } from 'react';
import {
  ReactFlow,
  Node,
  Edge,
  useNodesState,
  useEdgesState,
  Background,
  Controls,
  MarkerType,
  Handle,
  Position,
  type NodeProps,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import dagre from 'dagre';
import { useDatabaseStore } from '../stores/databaseStore';
import type { TableInfo, ForeignKeyInfo } from '../shared/messages';
import '../styles/erdiagram.css';

interface TableNodeData {
  label: string;
  table: TableInfo;
  fkColumns: Set<string>;
  onTableClick: (name: string) => void;
  [key: string]: unknown;
}

function TableNode({ data }: NodeProps<Node<TableNodeData>>) {
  const { table, fkColumns, onTableClick } = data;
  return (
    <div className="er-diagram__node">
      <Handle type="target" position={Position.Left} className="er-diagram__handle" />
      <div className="er-diagram__node-header" onClick={() => onTableClick(table.name)}>
        {table.name}
      </div>
      {table.columns.map(col => (
        <div key={col.name} className={`er-diagram__node-column ${col.pk ? 'er-diagram__node-column--pk' : ''} ${fkColumns.has(col.name) ? 'er-diagram__node-column--fk' : ''}`}>
          {col.pk && <span className="er-diagram__pk">PK</span>}
          {fkColumns.has(col.name) && <span className="er-diagram__fk">FK</span>}
          <span className="er-diagram__col-name">{col.name}</span>
          <span className="er-diagram__col-type">{col.type}</span>
        </div>
      ))}
      <Handle type="source" position={Position.Right} className="er-diagram__handle" />
    </div>
  );
}

const nodeTypes = { tableNode: TableNode };

function getLayoutedElements(nodes: Node<TableNodeData>[], edges: Edge[]) {
  const g = new dagre.graphlib.Graph();
  g.setDefaultEdgeLabel(() => ({}));
  g.setGraph({ rankdir: 'LR', nodesep: 80, ranksep: 160 });

  nodes.forEach(node => {
    g.setNode(node.id, { width: 220, height: 40 + (node.data.table?.columns?.length || 3) * 26 });
  });

  edges.forEach(edge => {
    g.setEdge(edge.source, edge.target);
  });

  dagre.layout(g);

  const layoutedNodes = nodes.map(node => {
    const nodeWithPosition = g.node(node.id);
    return {
      ...node,
      position: {
        x: nodeWithPosition.x - 110,
        y: nodeWithPosition.y - (nodeWithPosition.height / 2),
      },
    };
  });

  return { nodes: layoutedNodes, edges };
}

function buildFkColumnSets(foreignKeys: ForeignKeyInfo[]): Map<string, Set<string>> {
  const map = new Map<string, Set<string>>();
  for (const fk of foreignKeys) {
    if (!map.has(fk.fromTable)) map.set(fk.fromTable, new Set());
    map.get(fk.fromTable)!.add(fk.fromColumn);
  }
  return map;
}

export function ERDiagram() {
  const tables = useDatabaseStore(s => s.tables);
  const foreignKeys = useDatabaseStore(s => s.foreignKeys);
  const selectTable = useDatabaseStore(s => s.selectTable);
  const setViewMode = useDatabaseStore(s => s.setViewMode);

  const onTableClick = useCallback((name: string) => {
    selectTable(name);
    setViewMode('data');
  }, [selectTable, setViewMode]);

  const { layoutedNodes, layoutedEdges } = useMemo(() => {
    const tableItems = tables.filter(t => t.type === 'table');
    const fkColumnSets = buildFkColumnSets(foreignKeys);

    const nodes: Node<TableNodeData>[] = tableItems.map(table => ({
      id: table.name,
      type: 'tableNode',
      position: { x: 0, y: 0 },
      data: {
        label: table.name,
        table,
        fkColumns: fkColumnSets.get(table.name) ?? new Set(),
        onTableClick,
      },
    }));

    const tableNameSet = new Set(tableItems.map(t => t.name));

    const edges: Edge[] = foreignKeys
      .filter(fk => tableNameSet.has(fk.fromTable) && tableNameSet.has(fk.toTable))
      .map((fk, i) => ({
        id: `fk-${i}-${fk.fromTable}-${fk.fromColumn}`,
        source: fk.fromTable,
        target: fk.toTable,
        label: `${fk.fromColumn} → ${fk.toColumn}`,
        type: 'smoothstep',
        animated: true,
        markerEnd: { type: MarkerType.ArrowClosed, color: 'var(--vscode-focusBorder)' },
        style: { stroke: 'var(--vscode-focusBorder)', strokeWidth: 2 },
        labelStyle: { fontSize: 10, fill: 'var(--vscode-descriptionForeground)' },
        labelBgStyle: { fill: 'var(--vscode-editor-background)', fillOpacity: 0.8 },
        labelBgPadding: [6, 3] as [number, number],
        labelBgBorderRadius: 3,
      }));

    const result = getLayoutedElements(nodes, edges);
    return { layoutedNodes: result.nodes, layoutedEdges: result.edges };
  }, [tables, foreignKeys, onTableClick]);

  const [nodes, setNodes, onNodesChange] = useNodesState(layoutedNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(layoutedEdges);

  // Update nodes/edges when data changes
  useEffect(() => {
    setNodes(layoutedNodes);
    setEdges(layoutedEdges);
  }, [layoutedNodes, layoutedEdges, setNodes, setEdges]);

  if (tables.filter(t => t.type === 'table').length === 0) {
    return <div className="content__empty">No tables found</div>;
  }

  return (
    <div className="er-diagram">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.2 }}
        proOptions={{ hideAttribution: true }}
      >
        <Background />
        <Controls />
      </ReactFlow>
    </div>
  );
}
