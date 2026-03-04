import { useMemo, useCallback } from 'react';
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
import type { TableInfo } from '../shared/messages';
import '../styles/erdiagram.css';

interface TableNodeData {
  label: string;
  table: TableInfo;
  onTableClick: (name: string) => void;
  [key: string]: unknown;
}

function TableNode({ data }: NodeProps<Node<TableNodeData>>) {
  const { table, onTableClick } = data;
  return (
    <div className="er-diagram__node">
      <Handle type="target" position={Position.Left} style={{ visibility: 'hidden' }} />
      <div className="er-diagram__node-header" onClick={() => onTableClick(table.name)}>
        {table.name}
      </div>
      {table.columns.map(col => (
        <div key={col.name} className="er-diagram__node-column">
          {col.pk && <span className="er-diagram__pk">PK</span>}
          <span className="er-diagram__col-name">{col.name}</span>
          <span className="er-diagram__col-type">{col.type}</span>
        </div>
      ))}
      <Handle type="source" position={Position.Right} style={{ visibility: 'hidden' }} />
    </div>
  );
}

const nodeTypes = { tableNode: TableNode };

function getLayoutedElements(nodes: Node<TableNodeData>[], edges: Edge[]) {
  const g = new dagre.graphlib.Graph();
  g.setDefaultEdgeLabel(() => ({}));
  g.setGraph({ rankdir: 'LR', nodesep: 60, ranksep: 120 });

  nodes.forEach(node => {
    g.setNode(node.id, { width: 200, height: 40 + (node.data.table?.columns?.length || 3) * 24 });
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
        x: nodeWithPosition.x - 100,
        y: nodeWithPosition.y - (nodeWithPosition.height / 2),
      },
    };
  });

  return { nodes: layoutedNodes, edges };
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

  const { initialNodes, initialEdges } = useMemo(() => {
    const tableItems = tables.filter(t => t.type === 'table');

    const nodes: Node<TableNodeData>[] = tableItems.map((table, i) => ({
      id: table.name,
      type: 'tableNode',
      position: { x: 0, y: 0 },
      data: { label: table.name, table, onTableClick },
    }));

    const edges: Edge[] = foreignKeys.map((fk, i) => ({
      id: `fk-${i}`,
      source: fk.fromTable,
      target: fk.toTable,
      label: `${fk.fromColumn} -> ${fk.toColumn}`,
      type: 'smoothstep',
      markerEnd: { type: MarkerType.ArrowClosed },
      style: { stroke: 'var(--vscode-focusBorder)' },
      labelStyle: { fontSize: 10, fill: 'var(--vscode-descriptionForeground)' },
    }));

    const layouted = getLayoutedElements(nodes, edges);
    return { initialNodes: layouted.nodes, initialEdges: layouted.edges };
  }, [tables, foreignKeys, onTableClick]);

  const [nodes, , onNodesChange] = useNodesState(initialNodes);
  const [edges, , onEdgesChange] = useEdgesState(initialEdges);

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
        proOptions={{ hideAttribution: true }}
      >
        <Background />
        <Controls />
      </ReactFlow>
    </div>
  );
}
