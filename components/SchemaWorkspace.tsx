"use client";

import { useEffect, useMemo, useState } from "react";
import { BarChart3, Database, Link2, TableProperties } from "lucide-react";

import { DatabaseConnector } from "@/components/DatabaseConnector";
import { decodeSharedSchema, DiagramExporter } from "@/components/DiagramExporter";
import { SchemaDiagram } from "@/components/SchemaDiagram";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { DatabaseSchema, DiagramConnectionSummary } from "@/lib/types";

interface SchemaWorkspaceProps {
  sharedSchemaParam?: string;
}

export function SchemaWorkspace({ sharedSchemaParam }: SchemaWorkspaceProps) {
  const [schema, setSchema] = useState<DatabaseSchema | null>(null);
  const [connection, setConnection] = useState<DiagramConnectionSummary | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!sharedSchemaParam) {
      return;
    }

    const decoded = decodeSharedSchema(sharedSchemaParam);
    if (!decoded) {
      setMessage("Shared link could not be parsed. Generate a fresh diagram from a live connection.");
      return;
    }

    setSchema(decoded);
    setConnection({
      name: `Shared snapshot (${decoded.databaseName})`,
      databaseType: decoded.databaseType,
      databaseName: decoded.databaseName,
    });
    setMessage(`Loaded shared schema snapshot from ${new Date(decoded.generatedAt).toLocaleString()}.`);
  }, [sharedSchemaParam]);

  const stats = useMemo(() => {
    if (!schema) {
      return null;
    }

    const columns = schema.tables.reduce((total, table) => total + table.columns.length, 0);

    return {
      tables: schema.tables.length,
      columns,
      relationships: schema.relationships.length,
    };
  }, [schema]);

  function handleSchemaReady(nextSchema: DatabaseSchema, nextConnection: DiagramConnectionSummary) {
    setSchema(nextSchema);
    setConnection(nextConnection);
    setMessage(`Schema analyzed at ${new Date(nextSchema.generatedAt).toLocaleTimeString()}.`);
  }

  return (
    <div className="space-y-6">
      {connection ? (
        <Card className="border-[#30363d] bg-[#111820]">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div>
              <p className="text-sm text-[#8b949e]">Active Connection</p>
              <p className="text-base font-semibold text-[#e6edf3]">
                {connection.name} <span className="text-[#8b949e]">({connection.databaseName})</span>
              </p>
            </div>
            <Badge variant="success" className="uppercase tracking-wide">
              {connection.databaseType}
            </Badge>
          </CardContent>
        </Card>
      ) : null}

      <DatabaseConnector onSchemaReady={handleSchemaReady} />

      {message ? (
        <p className="rounded-md border border-[#30363d] bg-[#161b22] px-3 py-2 text-sm text-[#8b949e]">{message}</p>
      ) : null}

      {stats ? (
        <div className="grid gap-4 sm:grid-cols-3">
          <Card>
            <CardContent className="p-4">
              <p className="mb-1 flex items-center gap-2 text-sm text-[#8b949e]">
                <TableProperties className="h-4 w-4 text-[#79c0ff]" />
                Tables
              </p>
              <p className="text-2xl font-semibold text-[#e6edf3]">{stats.tables}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="mb-1 flex items-center gap-2 text-sm text-[#8b949e]">
                <Database className="h-4 w-4 text-[#79c0ff]" />
                Columns
              </p>
              <p className="text-2xl font-semibold text-[#e6edf3]">{stats.columns}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="mb-1 flex items-center gap-2 text-sm text-[#8b949e]">
                <Link2 className="h-4 w-4 text-[#79c0ff]" />
                Relationships
              </p>
              <p className="text-2xl font-semibold text-[#e6edf3]">{stats.relationships}</p>
            </CardContent>
          </Card>
        </div>
      ) : (
        <Card>
          <CardContent className="flex items-center gap-3 p-4 text-sm text-[#8b949e]">
            <BarChart3 className="h-4 w-4 text-[#79c0ff]" />
            Analyze a database connection to populate table metrics and relationship density.
          </CardContent>
        </Card>
      )}

      {schema ? (
        <>
          <DiagramExporter schema={schema} />
          <SchemaDiagram schema={schema} />
        </>
      ) : null}
    </div>
  );
}
