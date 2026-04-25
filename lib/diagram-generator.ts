import { forceCenter, forceCollide, forceLink, forceManyBody, forceSimulation } from "d3";
import { Edge, Node } from "react-flow-renderer";

import { DatabaseSchema, RelationshipSchema, TableSchema } from "@/lib/types";

interface LayoutNode {
  id: string;
  table: TableSchema;
  x: number;
  y: number;
  width: number;
  height: number;
}

interface LayoutResult {
  nodes: LayoutNode[];
  width: number;
  height: number;
}

const TABLE_WIDTH = 320;

function escapeXml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function columnDescriptor(column: TableSchema["columns"][number]) {
  const tags: string[] = [];
  if (column.isPrimaryKey) {
    tags.push("PK");
  }
  if (column.isForeignKey) {
    tags.push("FK");
  }
  if (column.isUnique && !column.isPrimaryKey) {
    tags.push("UNIQUE");
  }

  return `${column.name} : ${column.dataType}${column.nullable ? "" : " NOT NULL"}${
    tags.length > 0 ? ` [${tags.join(", ")}]` : ""
  }`;
}

function computeLayout(schema: DatabaseSchema): LayoutResult {
  const nodes: LayoutNode[] = schema.tables.map((table, index) => {
    const row = Math.floor(index / 3);
    const column = index % 3;
    const height = 84 + table.columns.length * 22;

    return {
      id: table.fullName,
      table,
      x: column * 420,
      y: row * 280,
      width: TABLE_WIDTH,
      height,
    };
  });

  const links = schema.relationships.map((relationship) => ({
    source: relationship.fromTable,
    target: relationship.toTable,
  }));

  if (nodes.length > 1) {
    const simulation = forceSimulation(nodes)
      .force("charge", forceManyBody().strength(-950))
      .force(
        "link",
        forceLink(links)
          .id((node) => (node as LayoutNode).id)
          .distance(300)
          .strength(0.35),
      )
      .force("collide", forceCollide().radius((node) => (node as LayoutNode).height / 2 + 80).strength(0.9))
      .force("center", forceCenter(0, 0))
      .stop();

    for (let tick = 0; tick < 240; tick += 1) {
      simulation.tick();
    }
  }

  const minX = Math.min(...nodes.map((node) => node.x));
  const minY = Math.min(...nodes.map((node) => node.y));

  nodes.forEach((node) => {
    node.x = node.x - minX + 80;
    node.y = node.y - minY + 80;
  });

  const width = Math.max(...nodes.map((node) => node.x + node.width)) + 80;
  const height = Math.max(...nodes.map((node) => node.y + node.height)) + 80;

  return { nodes, width, height };
}

function relationshipPath(nodes: LayoutNode[], relationship: RelationshipSchema) {
  const source = nodes.find((node) => node.id === relationship.fromTable);
  const target = nodes.find((node) => node.id === relationship.toTable);

  if (!source || !target) {
    return null;
  }

  const sourceX = source.x + source.width / 2;
  const sourceY = source.y + source.height / 2;
  const targetX = target.x + target.width / 2;
  const targetY = target.y + target.height / 2;

  const midX = (sourceX + targetX) / 2;

  return {
    source,
    target,
    sourceX,
    sourceY,
    targetX,
    targetY,
    d: `M ${sourceX} ${sourceY} C ${midX} ${sourceY}, ${midX} ${targetY}, ${targetX} ${targetY}`,
  };
}

export function generateDiagramElements(schema: DatabaseSchema): {
  nodes: Node[];
  edges: Edge[];
} {
  const { nodes: laidOutNodes } = computeLayout(schema);

  const flowNodes: Node[] = laidOutNodes.map((node) => ({
    id: node.id,
    type: "tableNode",
    position: {
      x: node.x,
      y: node.y,
    },
    data: {
      table: node.table,
      width: node.width,
    },
    draggable: true,
  }));

  const flowEdges: Edge[] = schema.relationships
    .map((relationship) => {
      const path = relationshipPath(laidOutNodes, relationship);
      if (!path) {
        return null;
      }

      return {
        id: relationship.id,
        source: relationship.fromTable,
        target: relationship.toTable,
        sourceHandle: undefined,
        targetHandle: undefined,
        animated: false,
        style: {
          stroke: "#58a6ff",
          strokeWidth: 1.5,
        },
        arrowHeadType: "arrowclosed",
        label: `${relationship.fromColumn} -> ${relationship.toColumn}`,
        labelStyle: {
          fill: "#8b949e",
          fontSize: 10,
          background: "#0d1117",
        },
      } as Edge;
    })
    .filter(Boolean) as Edge[];

  return {
    nodes: flowNodes,
    edges: flowEdges,
  };
}

export function generateStaticSvg(schema: DatabaseSchema) {
  const { nodes, width, height } = computeLayout(schema);

  const relationshipLines = schema.relationships
    .map((relationship) => {
      const path = relationshipPath(nodes, relationship);
      if (!path) {
        return "";
      }

      return `
        <path d="${path.d}" fill="none" stroke="#58a6ff" stroke-width="1.5" marker-end="url(#arrow)" />
        <text x="${(path.sourceX + path.targetX) / 2}" y="${(path.sourceY + path.targetY) / 2 - 4}" fill="#8b949e" font-size="10" text-anchor="middle">${escapeXml(
          `${relationship.fromColumn} -> ${relationship.toColumn}`,
        )}</text>
      `;
    })
    .join("\n");

  const tableBlocks = nodes
    .map((node) => {
      const headerHeight = 40;
      const rows = node.table.columns
        .map((column, index) => {
          const y = node.y + headerHeight + 24 + index * 20;
          return `<text x="${node.x + 14}" y="${y}" fill="#c9d1d9" font-size="12" font-family="Inter, Arial, sans-serif">${escapeXml(
            columnDescriptor(column),
          )}</text>`;
        })
        .join("\n");

      return `
        <g>
          <rect x="${node.x}" y="${node.y}" width="${node.width}" height="${node.height}" rx="12" fill="#161b22" stroke="#30363d" />
          <rect x="${node.x}" y="${node.y}" width="${node.width}" height="${headerHeight}" rx="12" fill="#1f2630" />
          <text x="${node.x + 14}" y="${node.y + 25}" fill="#f0f6fc" font-size="14" font-weight="600" font-family="Inter, Arial, sans-serif">${escapeXml(
            node.table.fullName,
          )}</text>
          ${rows}
        </g>
      `;
    })
    .join("\n");

  return `
    <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" fill="none">
      <defs>
        <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" fill="#58a6ff" />
        </marker>
      </defs>
      <rect x="0" y="0" width="${width}" height="${height}" fill="#0d1117" />
      ${relationshipLines}
      ${tableBlocks}
    </svg>
  `.trim();
}
