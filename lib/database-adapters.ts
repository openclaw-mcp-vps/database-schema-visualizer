import path from "node:path";
import { URL } from "node:url";

import mysql from "mysql2/promise";
import { Client } from "pg";
import sqlite3 from "sqlite3";

import {
  RawColumn,
  RawConstraint,
  RawConstraintType,
  RawSchemaData,
  RawTable,
  SupportedDatabase,
} from "@/lib/types";

interface ParsedConnection {
  type: SupportedDatabase;
  original: string;
  sqlitePath?: string;
}

interface ConnectionHealth {
  databaseType: SupportedDatabase;
  databaseName: string;
  message: string;
}

function parseDatabaseType(connectionString: string): ParsedConnection {
  const value = connectionString.trim();

  if (value.startsWith("postgres://") || value.startsWith("postgresql://")) {
    return { type: "postgres", original: value };
  }

  if (value.startsWith("mysql://") || value.startsWith("mysql2://")) {
    return { type: "mysql", original: value.replace("mysql2://", "mysql://") };
  }

  if (value.startsWith("sqlite://") || value.startsWith("file:") || value.endsWith(".db") || value.endsWith(".sqlite")) {
    return { type: "sqlite", original: value, sqlitePath: normalizeSqlitePath(value) };
  }

  throw new Error(
    "Unsupported connection string. Use postgres://, postgresql://, mysql://, sqlite://, file:, or a local .db path.",
  );
}

function normalizeSqlitePath(value: string) {
  if (value.startsWith("sqlite:///")) {
    return decodeURIComponent(value.replace("sqlite://", ""));
  }
  if (value.startsWith("sqlite://")) {
    return decodeURIComponent(value.slice("sqlite://".length));
  }
  if (value.startsWith("file:")) {
    return decodeURIComponent(value.slice("file:".length));
  }
  return value;
}

function quoteSqliteIdentifier(identifier: string) {
  return `"${identifier.replace(/"/g, '""')}"`;
}

function openSqliteDatabase(filePath: string) {
  return new Promise<sqlite3.Database>((resolve, reject) => {
    const db = new sqlite3.Database(filePath, sqlite3.OPEN_READONLY, (error) => {
      if (error) {
        reject(error);
        return;
      }
      resolve(db);
    });
  });
}

function sqliteAll<T>(db: sqlite3.Database, sql: string) {
  return new Promise<T[]>((resolve, reject) => {
    db.all(sql, (error, rows: T[]) => {
      if (error) {
        reject(error);
        return;
      }
      resolve(rows);
    });
  });
}

function sqliteClose(db: sqlite3.Database) {
  return new Promise<void>((resolve, reject) => {
    db.close((error) => {
      if (error) {
        reject(error);
        return;
      }
      resolve();
    });
  });
}

function mergeConstraintRows(
  rows: Array<{
    schema: string;
    table: string;
    name: string;
    type: RawConstraintType;
    column_name: string | null;
    referenced_schema?: string | null;
    referenced_table?: string | null;
    referenced_column?: string | null;
    on_delete?: string | null;
    on_update?: string | null;
  }>,
) {
  const constraints = new Map<string, RawConstraint>();

  rows.forEach((row) => {
    const key = `${row.schema}.${row.table}.${row.name}`;
    const existing = constraints.get(key);

    if (!existing) {
      constraints.set(key, {
        schema: row.schema,
        table: row.table,
        name: row.name,
        type: row.type,
        columnNames: row.column_name ? [row.column_name] : [],
        referencedSchema: row.referenced_schema ?? undefined,
        referencedTable: row.referenced_table ?? undefined,
        referencedColumnNames: row.referenced_column ? [row.referenced_column] : [],
        onDelete: row.on_delete ?? null,
        onUpdate: row.on_update ?? null,
      });
      return;
    }

    if (row.column_name && !existing.columnNames.includes(row.column_name)) {
      existing.columnNames.push(row.column_name);
    }

    if (row.referenced_column) {
      existing.referencedColumnNames = existing.referencedColumnNames ?? [];
      if (!existing.referencedColumnNames.includes(row.referenced_column)) {
        existing.referencedColumnNames.push(row.referenced_column);
      }
    }
  });

  return Array.from(constraints.values());
}

async function fetchPostgresSchema(connectionString: string): Promise<RawSchemaData> {
  const client = new Client({
    connectionString,
  });

  await client.connect();

  try {
    const dbResult = await client.query<{ database_name: string }>("SELECT current_database() AS database_name");

    const tablesResult = await client.query<{
      table_schema: string;
      table_name: string;
    }>(`
      SELECT table_schema, table_name
      FROM information_schema.tables
      WHERE table_type = 'BASE TABLE'
        AND table_schema NOT IN ('pg_catalog', 'information_schema')
      ORDER BY table_schema, table_name
    `);

    const columnsResult = await client.query<{
      table_schema: string;
      table_name: string;
      column_name: string;
      data_type: string;
      udt_name: string;
      is_nullable: "YES" | "NO";
      column_default: string | null;
      character_maximum_length: number | null;
      ordinal_position: number;
    }>(`
      SELECT
        table_schema,
        table_name,
        column_name,
        data_type,
        udt_name,
        is_nullable,
        column_default,
        character_maximum_length,
        ordinal_position
      FROM information_schema.columns
      WHERE table_schema NOT IN ('pg_catalog', 'information_schema')
      ORDER BY table_schema, table_name, ordinal_position
    `);

    const keyConstraintsRows = await client.query<{
      schema: string;
      table: string;
      name: string;
      type: RawConstraintType;
      column_name: string | null;
    }>(`
      SELECT
        tc.table_schema AS schema,
        tc.table_name AS table,
        tc.constraint_name AS name,
        tc.constraint_type AS type,
        kcu.column_name
      FROM information_schema.table_constraints tc
      LEFT JOIN information_schema.key_column_usage kcu
        ON tc.constraint_name = kcu.constraint_name
       AND tc.table_schema = kcu.table_schema
       AND tc.table_name = kcu.table_name
      WHERE tc.table_schema NOT IN ('pg_catalog', 'information_schema')
        AND tc.constraint_type IN ('PRIMARY KEY', 'UNIQUE')
      ORDER BY tc.table_schema, tc.table_name, tc.constraint_name, kcu.ordinal_position
    `);

    const foreignKeysRows = await client.query<{
      schema: string;
      table: string;
      name: string;
      type: RawConstraintType;
      column_name: string;
      referenced_schema: string;
      referenced_table: string;
      referenced_column: string;
      on_delete: string;
      on_update: string;
      ordinality: number;
    }>(`
      SELECT
        source_ns.nspname AS schema,
        source_table.relname AS table,
        con.conname AS name,
        'FOREIGN KEY'::text AS type,
        source_column.attname AS column_name,
        target_ns.nspname AS referenced_schema,
        target_table.relname AS referenced_table,
        target_column.attname AS referenced_column,
        CASE con.confdeltype
          WHEN 'a' THEN 'NO ACTION'
          WHEN 'r' THEN 'RESTRICT'
          WHEN 'c' THEN 'CASCADE'
          WHEN 'n' THEN 'SET NULL'
          WHEN 'd' THEN 'SET DEFAULT'
          ELSE 'NO ACTION'
        END AS on_delete,
        CASE con.confupdtype
          WHEN 'a' THEN 'NO ACTION'
          WHEN 'r' THEN 'RESTRICT'
          WHEN 'c' THEN 'CASCADE'
          WHEN 'n' THEN 'SET NULL'
          WHEN 'd' THEN 'SET DEFAULT'
          ELSE 'NO ACTION'
        END AS on_update,
        source_columns.ordinality
      FROM pg_constraint con
      JOIN pg_class source_table ON source_table.oid = con.conrelid
      JOIN pg_namespace source_ns ON source_ns.oid = source_table.relnamespace
      JOIN pg_class target_table ON target_table.oid = con.confrelid
      JOIN pg_namespace target_ns ON target_ns.oid = target_table.relnamespace
      JOIN unnest(con.conkey) WITH ORDINALITY AS source_columns(attnum, ordinality) ON true
      JOIN unnest(con.confkey) WITH ORDINALITY AS target_columns(attnum, ordinality)
        ON source_columns.ordinality = target_columns.ordinality
      JOIN pg_attribute source_column
        ON source_column.attrelid = source_table.oid
       AND source_column.attnum = source_columns.attnum
      JOIN pg_attribute target_column
        ON target_column.attrelid = target_table.oid
       AND target_column.attnum = target_columns.attnum
      WHERE con.contype = 'f'
        AND source_ns.nspname NOT IN ('pg_catalog', 'information_schema')
      ORDER BY source_ns.nspname, source_table.relname, con.conname, source_columns.ordinality
    `);

    const checkConstraintsRows = await client.query<{
      schema: string;
      table: string;
      name: string;
      expression: string;
    }>(`
      SELECT
        ns.nspname AS schema,
        rel.relname AS table,
        con.conname AS name,
        pg_get_constraintdef(con.oid) AS expression
      FROM pg_constraint con
      JOIN pg_class rel ON rel.oid = con.conrelid
      JOIN pg_namespace ns ON ns.oid = rel.relnamespace
      WHERE con.contype = 'c'
        AND ns.nspname NOT IN ('pg_catalog', 'information_schema')
      ORDER BY ns.nspname, rel.relname, con.conname
    `);

    const tables: RawTable[] = tablesResult.rows.map((row) => ({
      schema: row.table_schema,
      name: row.table_name,
    }));

    const columns: RawColumn[] = columnsResult.rows.map((row) => ({
      schema: row.table_schema,
      table: row.table_name,
      name: row.column_name,
      dataType: row.data_type === "USER-DEFINED" ? row.udt_name : row.data_type,
      isNullable: row.is_nullable === "YES",
      defaultValue: row.column_default,
      maxLength: row.character_maximum_length,
      ordinal: row.ordinal_position,
    }));

    const keyConstraints = mergeConstraintRows(
      keyConstraintsRows.rows.map((row) => ({
        schema: row.schema,
        table: row.table,
        name: row.name,
        type: row.type,
        column_name: row.column_name,
      })),
    );

    const foreignKeyConstraints = mergeConstraintRows(
      foreignKeysRows.rows.map((row) => ({
        schema: row.schema,
        table: row.table,
        name: row.name,
        type: "FOREIGN KEY",
        column_name: row.column_name,
        referenced_schema: row.referenced_schema,
        referenced_table: row.referenced_table,
        referenced_column: row.referenced_column,
        on_delete: row.on_delete,
        on_update: row.on_update,
      })),
    );

    const checkConstraints: RawConstraint[] = checkConstraintsRows.rows.map((row) => ({
      schema: row.schema,
      table: row.table,
      name: row.name,
      type: "CHECK",
      columnNames: [],
      expression: row.expression,
    }));

    return {
      databaseType: "postgres",
      databaseName: dbResult.rows[0]?.database_name ?? "postgres",
      tables,
      columns,
      constraints: [...keyConstraints, ...foreignKeyConstraints, ...checkConstraints],
    };
  } finally {
    await client.end();
  }
}

async function fetchMySqlSchema(connectionString: string): Promise<RawSchemaData> {
  const connection = await mysql.createConnection(connectionString);

  try {
    const [databaseRowsRaw] = await connection.query("SELECT DATABASE() AS database_name");
    const databaseRows = databaseRowsRaw as Array<{ database_name: string | null }>;
    const databaseName = databaseRows[0]?.database_name ?? "mysql";

    const [tableRowsRaw] = await connection.query(
      `
      SELECT table_schema, table_name
      FROM information_schema.tables
      WHERE table_type = 'BASE TABLE'
        AND table_schema = DATABASE()
      ORDER BY table_name
    `,
    );
    const tableRows = tableRowsRaw as Array<{
      table_schema: string;
      table_name: string;
    }>;

    const [columnRowsRaw] = await connection.query(
      `
      SELECT
        table_schema,
        table_name,
        column_name,
        data_type,
        is_nullable,
        column_default,
        character_maximum_length,
        ordinal_position
      FROM information_schema.columns
      WHERE table_schema = DATABASE()
      ORDER BY table_name, ordinal_position
    `,
    );
    const columnRows = columnRowsRaw as Array<{
      table_schema: string;
      table_name: string;
      column_name: string;
      data_type: string;
      is_nullable: "YES" | "NO";
      column_default: string | null;
      character_maximum_length: number | null;
      ordinal_position: number;
    }>;

    const [constraintRowsRaw] = await connection.query(
      `
      SELECT
        tc.table_schema AS schema,
        tc.table_name AS table,
        tc.constraint_name AS name,
        tc.constraint_type AS type,
        kcu.column_name,
        kcu.referenced_table_schema AS referenced_schema,
        kcu.referenced_table_name AS referenced_table,
        kcu.referenced_column_name AS referenced_column,
        rc.delete_rule AS on_delete,
        rc.update_rule AS on_update
      FROM information_schema.table_constraints tc
      LEFT JOIN information_schema.key_column_usage kcu
        ON tc.constraint_schema = kcu.constraint_schema
       AND tc.table_name = kcu.table_name
       AND tc.constraint_name = kcu.constraint_name
      LEFT JOIN information_schema.referential_constraints rc
        ON rc.constraint_schema = tc.constraint_schema
       AND rc.constraint_name = tc.constraint_name
      WHERE tc.table_schema = DATABASE()
        AND tc.constraint_type IN ('PRIMARY KEY', 'UNIQUE', 'FOREIGN KEY')
      ORDER BY tc.table_name, tc.constraint_name, kcu.ordinal_position
    `,
    );
    const constraintRows = constraintRowsRaw as Array<{
      schema: string;
      table: string;
      name: string;
      type: RawConstraintType;
      column_name: string | null;
      referenced_schema: string | null;
      referenced_table: string | null;
      referenced_column: string | null;
      on_delete: string | null;
      on_update: string | null;
    }>;

    const [checkRowsRaw] = await connection.query(
      `
      SELECT
        tc.table_schema AS schema,
        tc.table_name AS table,
        tc.constraint_name AS name,
        cc.check_clause AS expression
      FROM information_schema.table_constraints tc
      JOIN information_schema.check_constraints cc
        ON tc.constraint_schema = cc.constraint_schema
       AND tc.constraint_name = cc.constraint_name
      WHERE tc.table_schema = DATABASE()
        AND tc.constraint_type = 'CHECK'
      ORDER BY tc.table_name, tc.constraint_name
    `,
    );
    const checkRows = checkRowsRaw as Array<{
      schema: string;
      table: string;
      name: string;
      expression: string;
    }>;

    const tables: RawTable[] = tableRows.map((row) => ({
      schema: row.table_schema,
      name: row.table_name,
    }));

    const columns: RawColumn[] = columnRows.map((row) => ({
      schema: row.table_schema,
      table: row.table_name,
      name: row.column_name,
      dataType: row.data_type,
      isNullable: row.is_nullable === "YES",
      defaultValue: row.column_default,
      maxLength: row.character_maximum_length,
      ordinal: row.ordinal_position,
    }));

    const mergedConstraints = mergeConstraintRows(
      constraintRows.map((row) => ({
        schema: row.schema,
        table: row.table,
        name: row.name,
        type: row.type,
        column_name: row.column_name,
        referenced_schema: row.referenced_schema,
        referenced_table: row.referenced_table,
        referenced_column: row.referenced_column,
        on_delete: row.on_delete,
        on_update: row.on_update,
      })),
    );

    const checkConstraints: RawConstraint[] = checkRows.map((row) => ({
      schema: row.schema,
      table: row.table,
      name: row.name,
      type: "CHECK",
      columnNames: [],
      expression: row.expression,
    }));

    return {
      databaseType: "mysql",
      databaseName,
      tables,
      columns,
      constraints: [...mergedConstraints, ...checkConstraints],
    };
  } finally {
    await connection.end();
  }
}

async function fetchSqliteSchema(connectionString: string): Promise<RawSchemaData> {
  const parsed = parseDatabaseType(connectionString);
  const sqlitePath = parsed.sqlitePath;

  if (!sqlitePath) {
    throw new Error("SQLite connection string is missing a valid file path.");
  }

  const db = await openSqliteDatabase(sqlitePath);

  try {
    const tableRows = await sqliteAll<{
      name: string;
      sql: string | null;
    }>(
      db,
      `
      SELECT name, sql
      FROM sqlite_master
      WHERE type = 'table'
        AND name NOT LIKE 'sqlite_%'
      ORDER BY name
    `,
    );

    const tables: RawTable[] = tableRows.map((row) => ({
      schema: "main",
      name: row.name,
    }));

    const columns: RawColumn[] = [];
    const constraints: RawConstraint[] = [];

    for (const table of tables) {
      const quotedTable = quoteSqliteIdentifier(table.name);

      const pragmaColumns = await sqliteAll<{
        cid: number;
        name: string;
        type: string;
        notnull: 0 | 1;
        dflt_value: string | null;
        pk: number;
      }>(db, `PRAGMA table_info(${quotedTable})`);

      pragmaColumns.forEach((column) => {
        columns.push({
          schema: table.schema,
          table: table.name,
          name: column.name,
          dataType: column.type || "TEXT",
          isNullable: column.notnull === 0,
          defaultValue: column.dflt_value,
          maxLength: null,
          ordinal: column.cid,
        });
      });

      const primaryColumns = pragmaColumns
        .filter((column) => column.pk > 0)
        .sort((a, b) => a.pk - b.pk)
        .map((column) => column.name);

      if (primaryColumns.length > 0) {
        constraints.push({
          schema: table.schema,
          table: table.name,
          name: `pk_${table.name}`,
          type: "PRIMARY KEY",
          columnNames: primaryColumns,
        });
      }

      const foreignKeys = await sqliteAll<{
        id: number;
        seq: number;
        table: string;
        from: string;
        to: string;
        on_update: string;
        on_delete: string;
      }>(db, `PRAGMA foreign_key_list(${quotedTable})`);

      const groupedForeignKeys = new Map<
        number,
        {
          name: string;
          columnNames: string[];
          referencedColumns: string[];
          referencedTable: string;
          onDelete: string;
          onUpdate: string;
        }
      >();

      foreignKeys.forEach((fk) => {
        const existing = groupedForeignKeys.get(fk.id);
        if (!existing) {
          groupedForeignKeys.set(fk.id, {
            name: `fk_${table.name}_${fk.id}`,
            columnNames: [fk.from],
            referencedColumns: [fk.to || "id"],
            referencedTable: fk.table,
            onDelete: fk.on_delete,
            onUpdate: fk.on_update,
          });
          return;
        }

        existing.columnNames.push(fk.from);
        existing.referencedColumns.push(fk.to || "id");
      });

      groupedForeignKeys.forEach((fk) => {
        constraints.push({
          schema: table.schema,
          table: table.name,
          name: fk.name,
          type: "FOREIGN KEY",
          columnNames: fk.columnNames,
          referencedSchema: "main",
          referencedTable: fk.referencedTable,
          referencedColumnNames: fk.referencedColumns,
          onDelete: fk.onDelete,
          onUpdate: fk.onUpdate,
        });
      });

      const uniqueIndexes = await sqliteAll<{
        name: string;
        unique: 0 | 1;
        origin: string;
      }>(db, `PRAGMA index_list(${quotedTable})`);

      for (const index of uniqueIndexes) {
        if (index.unique !== 1 || index.origin === "pk") {
          continue;
        }

        const quotedIndex = quoteSqliteIdentifier(index.name);
        const indexColumns = await sqliteAll<{
          seqno: number;
          cid: number;
          name: string;
        }>(db, `PRAGMA index_info(${quotedIndex})`);

        constraints.push({
          schema: table.schema,
          table: table.name,
          name: index.name,
          type: "UNIQUE",
          columnNames: indexColumns
            .sort((a, b) => a.seqno - b.seqno)
            .map((column) => column.name)
            .filter(Boolean),
        });
      }

      const createStatement = tableRows.find((row) => row.name === table.name)?.sql ?? "";
      const checkMatches = createStatement.match(/CHECK\s*\(([^)]+)\)/gi) ?? [];
      checkMatches.forEach((match, index) => {
        constraints.push({
          schema: table.schema,
          table: table.name,
          name: `check_${table.name}_${index + 1}`,
          type: "CHECK",
          columnNames: [],
          expression: match,
        });
      });
    }

    return {
      databaseType: "sqlite",
      databaseName: path.basename(sqlitePath),
      tables,
      columns,
      constraints,
    };
  } finally {
    await sqliteClose(db);
  }
}

export async function testDatabaseConnection(connectionString: string): Promise<ConnectionHealth> {
  const parsed = parseDatabaseType(connectionString);

  switch (parsed.type) {
    case "postgres": {
      const client = new Client({ connectionString: parsed.original });
      await client.connect();
      try {
        const result = await client.query<{ database_name: string }>("SELECT current_database() AS database_name");
        return {
          databaseType: "postgres",
          databaseName: result.rows[0]?.database_name ?? "postgres",
          message: "PostgreSQL connection established successfully.",
        };
      } finally {
        await client.end();
      }
    }

    case "mysql": {
      const connection = await mysql.createConnection(parsed.original);
      try {
        const [rowsRaw] = await connection.query("SELECT DATABASE() AS database_name");
        const rows = rowsRaw as Array<{ database_name: string | null }>;
        return {
          databaseType: "mysql",
          databaseName: rows[0]?.database_name ?? "mysql",
          message: "MySQL connection established successfully.",
        };
      } finally {
        await connection.end();
      }
    }

    case "sqlite": {
      const sqlitePath = parsed.sqlitePath;
      if (!sqlitePath) {
        throw new Error("SQLite path could not be parsed from the connection string.");
      }

      const db = await openSqliteDatabase(sqlitePath);
      try {
        await sqliteAll(db, "SELECT name FROM sqlite_master LIMIT 1");
        return {
          databaseType: "sqlite",
          databaseName: path.basename(sqlitePath),
          message: "SQLite database opened successfully.",
        };
      } finally {
        await sqliteClose(db);
      }
    }

    default:
      throw new Error("Unsupported database type.");
  }
}

export async function fetchDatabaseSchema(connectionString: string): Promise<RawSchemaData> {
  const parsed = parseDatabaseType(connectionString);

  switch (parsed.type) {
    case "postgres":
      return fetchPostgresSchema(parsed.original);
    case "mysql":
      return fetchMySqlSchema(parsed.original);
    case "sqlite":
      return fetchSqliteSchema(parsed.original);
    default:
      throw new Error("Unsupported database type.");
  }
}

export function inferDatabaseType(connectionString: string) {
  return parseDatabaseType(connectionString).type;
}

export function parseConnectionDetails(connectionString: string) {
  const parsed = parseDatabaseType(connectionString);

  if (parsed.type === "sqlite") {
    return {
      type: "sqlite" as const,
      database: parsed.sqlitePath ? path.basename(parsed.sqlitePath) : "sqlite",
      host: "local-file",
    };
  }

  const url = new URL(parsed.original);
  return {
    type: parsed.type,
    database: url.pathname.replace(/^\//, "") || "unknown",
    host: url.hostname || "localhost",
  };
}
