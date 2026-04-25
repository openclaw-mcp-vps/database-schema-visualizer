"use client";

import { useEffect, useMemo, useState } from "react";
import { Database, Loader2, PlugZap, Save, Trash2 } from "lucide-react";
import { z } from "zod";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { DatabaseSchema, DiagramConnectionSummary, SupportedDatabase } from "@/lib/types";

const connectorSchema = z.object({
  label: z.string().min(2, "Use at least 2 characters for connection name."),
  connectionString: z.string().min(10, "Enter a complete connection string."),
});

interface SavedConnection {
  id: string;
  label: string;
  connectionString: string;
  databaseType: SupportedDatabase;
  databaseName: string;
  updatedAt: string;
}

interface DatabaseConnectorProps {
  onSchemaReady: (schema: DatabaseSchema, connection: DiagramConnectionSummary) => void;
}

const STORAGE_KEY = "dbviz_saved_connections";

function inferTypeFromConnectionString(connectionString: string): SupportedDatabase {
  const normalized = connectionString.trim().toLowerCase();
  if (normalized.startsWith("mysql://") || normalized.startsWith("mysql2://")) {
    return "mysql";
  }
  if (
    normalized.startsWith("sqlite://") ||
    normalized.startsWith("file:") ||
    normalized.endsWith(".db") ||
    normalized.endsWith(".sqlite")
  ) {
    return "sqlite";
  }
  return "postgres";
}

export function DatabaseConnector({ onSchemaReady }: DatabaseConnectorProps) {
  const [label, setLabel] = useState("Production Primary");
  const [connectionString, setConnectionString] = useState("");
  const [savedConnections, setSavedConnections] = useState<SavedConnection[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [isTesting, setIsTesting] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return;
      }
      const parsed = JSON.parse(raw) as SavedConnection[];
      if (Array.isArray(parsed)) {
        setSavedConnections(parsed);
      }
    } catch {
      setSavedConnections([]);
    }
  }, []);

  const isBusy = isTesting || isGenerating;

  const sortedConnections = useMemo(
    () =>
      [...savedConnections].sort(
        (left, right) => new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime(),
      ),
    [savedConnections],
  );

  function persistConnections(next: SavedConnection[]) {
    setSavedConnections(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  }

  function validateInput() {
    const result = connectorSchema.safeParse({ label: label.trim(), connectionString: connectionString.trim() });
    if (!result.success) {
      const firstIssue = result.error.issues[0]?.message ?? "Connection details are invalid.";
      setError(firstIssue);
      return null;
    }

    setError(null);
    return result.data;
  }

  async function testConnection() {
    const data = validateInput();
    if (!data) {
      return;
    }

    setIsTesting(true);
    setStatus(null);

    try {
      const response = await fetch("/api/database/connect", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          connectionString: data.connectionString,
        }),
      });

      const payload = (await response.json()) as {
        ok: boolean;
        message?: string;
        databaseName?: string;
        databaseType?: SupportedDatabase;
        error?: string;
      };

      if (!response.ok || !payload.ok) {
        throw new Error(payload.error ?? "Connection failed.");
      }

      setStatus(payload.message ?? `Connected to ${payload.databaseName ?? "database"}.`);
      if (payload.databaseType && payload.databaseName) {
        saveConnection(data.label, data.connectionString, payload.databaseType, payload.databaseName);
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Connection failed.");
    } finally {
      setIsTesting(false);
    }
  }

  async function generateDiagram() {
    const data = validateInput();
    if (!data) {
      return;
    }

    setIsGenerating(true);
    setStatus(null);

    try {
      const connectResponse = await fetch("/api/database/connect", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          connectionString: data.connectionString,
        }),
      });

      const connectPayload = (await connectResponse.json()) as {
        ok: boolean;
        message?: string;
        databaseName?: string;
        databaseType?: SupportedDatabase;
        error?: string;
      };

      if (!connectResponse.ok || !connectPayload.ok) {
        throw new Error(connectPayload.error ?? "Connection test failed.");
      }

      const schemaResponse = await fetch("/api/database/schema", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          connectionString: data.connectionString,
        }),
      });

      const schemaPayload = (await schemaResponse.json()) as {
        ok: boolean;
        schema?: DatabaseSchema;
        error?: string;
      };

      if (!schemaResponse.ok || !schemaPayload.ok || !schemaPayload.schema) {
        throw new Error(schemaPayload.error ?? "Failed to fetch schema metadata.");
      }

      const connectionSummary: DiagramConnectionSummary = {
        name: data.label,
        databaseType: connectPayload.databaseType ?? schemaPayload.schema.databaseType,
        databaseName: connectPayload.databaseName ?? schemaPayload.schema.databaseName,
      };

      onSchemaReady(schemaPayload.schema, connectionSummary);
      saveConnection(data.label, data.connectionString, connectionSummary.databaseType, connectionSummary.databaseName);
      setStatus(`Loaded ${schemaPayload.schema.tables.length} tables with ${schemaPayload.schema.relationships.length} relationships.`);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Schema generation failed.");
    } finally {
      setIsGenerating(false);
    }
  }

  function saveConnection(nextLabel: string, nextConnectionString: string, databaseType: SupportedDatabase, databaseName: string) {
    const record: SavedConnection = {
      id: `${nextLabel}:${databaseName}`.toLowerCase().replace(/\s+/g, "-"),
      label: nextLabel,
      connectionString: nextConnectionString,
      databaseType,
      databaseName,
      updatedAt: new Date().toISOString(),
    };

    const existingIndex = savedConnections.findIndex((item) => item.id === record.id);
    if (existingIndex >= 0) {
      const next = [...savedConnections];
      next[existingIndex] = record;
      persistConnections(next);
      return;
    }

    persistConnections([record, ...savedConnections].slice(0, 8));
  }

  function loadSavedConnection(connection: SavedConnection) {
    setLabel(connection.label);
    setConnectionString(connection.connectionString);
    setStatus(`Loaded saved connection for ${connection.databaseName}.`);
    setError(null);
  }

  function deleteSavedConnection(id: string) {
    persistConnections(savedConnections.filter((item) => item.id !== id));
  }

  return (
    <Card className="border-[#30363d] bg-[#161b22]/90">
      <CardHeader>
        <div className="flex items-center justify-between gap-4">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Database className="h-5 w-5 text-[#79c0ff]" />
              Database Connector
            </CardTitle>
            <CardDescription>
              Connect with a Postgres, MySQL, or SQLite connection string. Credentials stay in your browser storage.
            </CardDescription>
          </div>
          <Badge variant="outline">Secure Session</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <label className="text-sm font-medium text-[#c9d1d9]" htmlFor="connection-name">
              Connection Name
            </label>
            <Input
              id="connection-name"
              value={label}
              onChange={(event) => setLabel(event.target.value)}
              placeholder="Production Read Replica"
            />
          </div>
          <div className="space-y-2">
            <p className="text-sm font-medium text-[#c9d1d9]">Supported Formats</p>
            <p className="rounded-md border border-[#30363d] bg-[#0d1117] px-3 py-2 font-mono text-xs text-[#8b949e]">
              postgres://, mysql://, sqlite://, file:/path/to/db.sqlite
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium text-[#c9d1d9]" htmlFor="connection-string">
            Connection String
          </label>
          <Textarea
            id="connection-string"
            value={connectionString}
            onChange={(event) => setConnectionString(event.target.value)}
            placeholder="postgres://user:password@localhost:5432/app"
          />
        </div>

        <div className="flex flex-wrap gap-3">
          <Button type="button" onClick={testConnection} disabled={isBusy} variant="secondary">
            {isTesting ? <Loader2 className="h-4 w-4 animate-spin" /> : <PlugZap className="h-4 w-4" />}
            Test Connection
          </Button>
          <Button type="button" onClick={generateDiagram} disabled={isBusy}>
            {isGenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Database className="h-4 w-4" />}
            Generate Diagram
          </Button>
          <Button
            type="button"
            onClick={() => {
              const data = validateInput();
              if (!data) {
                return;
              }
              saveConnection(
                data.label,
                data.connectionString,
                inferTypeFromConnectionString(data.connectionString),
                "manual-entry",
              );
              setStatus("Connection saved locally. Test before generating a diagram.");
            }}
            disabled={isBusy}
            variant="outline"
          >
            <Save className="h-4 w-4" />
            Save
          </Button>
        </div>

        {error ? <p className="rounded-md border border-[#f85149]/40 bg-[#f85149]/10 px-3 py-2 text-sm text-[#ff7b72]">{error}</p> : null}
        {status ? <p className="rounded-md border border-[#3fb950]/40 bg-[#3fb950]/10 px-3 py-2 text-sm text-[#56d364]">{status}</p> : null}

        {sortedConnections.length > 0 ? (
          <div className="space-y-2">
            <p className="text-sm font-medium text-[#c9d1d9]">Saved Connections</p>
            <div className="grid gap-2 md:grid-cols-2">
              {sortedConnections.map((connection) => (
                <div
                  key={connection.id}
                  className="rounded-md border border-[#30363d] bg-[#0d1117] p-3 text-sm text-[#c9d1d9]"
                >
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <p className="font-medium text-[#e6edf3]">{connection.label}</p>
                    <Badge variant="warning" className="uppercase tracking-wide">
                      {connection.databaseType}
                    </Badge>
                  </div>
                  <p className="mb-3 truncate text-xs text-[#8b949e]">{connection.databaseName}</p>
                  <div className="flex gap-2">
                    <Button type="button" size="sm" variant="outline" onClick={() => loadSavedConnection(connection)}>
                      Use
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => deleteSavedConnection(connection.id)}
                    >
                      <Trash2 className="h-4 w-4 text-[#f85149]" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
