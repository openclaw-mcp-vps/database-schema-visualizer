"use client";

import { useMemo } from "react";
import ReactFlow, {
  Background,
  Controls,
  MiniMap,
  NodeProps,
  ReactFlowProvider,
} from "react-flow-renderer";
import { KeyRound, Link as LinkIcon } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { generateDiagramElements } from "@/lib/diagram-generator";
import { DatabaseSchema, TableSchema } from "@/lib/types";

import "react-flow-renderer/dist/style.css";

interface SchemaDiagramProps {
  schema: DatabaseSchema;
}

function TableNode({ data }: NodeProps<{ table: TableSchema; width: number }>) {
  const table = data.table;

  return (
    <div
      style={{ width: data.width }}
      className="rounded-xl border border-[#30363d] bg-[#161b22] shadow-lg shadow-black/35"
    >
      <div className="rounded-t-xl border-b border-[#30363d] bg-[#1f2630] px-3 py-2">
        <p className="truncate text-sm font-semibold text-[#f0f6fc]">{table.fullName}</p>
      </div>
      <div className="max-h-64 overflow-auto px-3 py-2">
        {table.columns.map((column) => (
          <div key={column.name} className="mb-1 flex items-center justify-between gap-2 text-xs text-[#c9d1d9]">
            <div className="flex min-w-0 items-center gap-1">
              {column.isPrimaryKey ? <KeyRound className="h-3.5 w-3.5 text-[#f2cc60]" /> : null}
              {column.isForeignKey ? <LinkIcon className="h-3.5 w-3.5 text-[#79c0ff]" /> : null}
              <span className="truncate">{column.name}</span>
            </div>
            <span className="rounded bg-[#0d1117] px-1.5 py-0.5 font-mono text-[10px] text-[#8b949e]">
              {column.dataType}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

const nodeTypes = {
  tableNode: TableNode,
};

function DiagramCanvas({ schema }: SchemaDiagramProps) {
  const { nodes, edges } = useMemo(() => generateDiagramElements(schema), [schema]);

  return (
    <div className="h-[700px] w-full overflow-hidden rounded-xl border border-[#30363d]">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        fitView
        fitViewOptions={{ padding: 0.18 }}
        minZoom={0.2}
        maxZoom={1.8}
        nodeTypes={nodeTypes}
        nodesDraggable={false}
        elementsSelectable
      >
        <MiniMap
          nodeColor="#1f6feb"
          maskColor="rgba(13,17,23,0.82)"
          style={{
            backgroundColor: "#0d1117",
            border: "1px solid #30363d",
          }}
        />
        <Controls
          style={{
            backgroundColor: "#161b22",
            border: "1px solid #30363d",
            color: "#e6edf3",
          }}
        />
        <Background color="#30363d" gap={24} size={1} />
      </ReactFlow>
    </div>
  );
}

export function SchemaDiagram({ schema }: SchemaDiagramProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Interactive Schema Diagram</CardTitle>
        <CardDescription>
          Drag tables, zoom through dense areas, and inspect how constraints shape the data model.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ReactFlowProvider>
          <DiagramCanvas schema={schema} />
        </ReactFlowProvider>
      </CardContent>
    </Card>
  );
}
