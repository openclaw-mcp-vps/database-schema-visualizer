import {
  ColumnSchema,
  DatabaseSchema,
  RawConstraint,
  RawSchemaData,
  RelationshipSchema,
  TableSchema,
} from "@/lib/types";

function tableId(schema: string, name: string) {
  return `${schema}.${name}`;
}

function attachConstraintLabel(constraint: RawConstraint) {
  const base = `${constraint.type} ${constraint.name}`;
  if (constraint.type === "FOREIGN KEY" && constraint.referencedTable && constraint.referencedColumnNames?.length) {
    return `${base} -> ${constraint.referencedTable}(${constraint.referencedColumnNames.join(", ")})`;
  }
  if (constraint.expression) {
    return `${base}: ${constraint.expression}`;
  }
  return base;
}

export function buildDatabaseSchema(raw: RawSchemaData): DatabaseSchema {
  const tables: TableSchema[] = raw.tables.map((table) => ({
    id: tableId(table.schema, table.name),
    schema: table.schema,
    name: table.name,
    fullName: tableId(table.schema, table.name),
    columns: raw.columns
      .filter((column) => column.schema === table.schema && column.table === table.name)
      .sort((a, b) => a.ordinal - b.ordinal)
      .map<ColumnSchema>((column) => ({
        name: column.name,
        dataType:
          column.maxLength && !column.dataType.includes("(")
            ? `${column.dataType}(${column.maxLength})`
            : column.dataType,
        nullable: column.isNullable,
        defaultValue: column.defaultValue,
        isPrimaryKey: false,
        isUnique: false,
        isForeignKey: false,
      })),
    constraints: [] as string[],
  }));

  const tableMap = new Map(tables.map((table) => [table.fullName, table]));

  const relationships: RelationshipSchema[] = raw.constraints
    .filter((constraint) => constraint.type === "FOREIGN KEY")
    .flatMap((constraint) => {
      const fromTable = tableId(constraint.schema, constraint.table);
      const toTable =
        constraint.referencedSchema && constraint.referencedTable
          ? tableId(constraint.referencedSchema, constraint.referencedTable)
          : undefined;

      if (!toTable || !constraint.referencedColumnNames?.length) {
        return [];
      }

      const fromTableSchema = tableMap.get(fromTable);
      const pairedCount = Math.min(constraint.columnNames.length, constraint.referencedColumnNames.length);

      return Array.from({ length: pairedCount }).map((_, index) => {
        const fromColumn = constraint.columnNames[index];
        const toColumn = constraint.referencedColumnNames?.[index] ?? "id";

        const column = fromTableSchema?.columns.find((item) => item.name === fromColumn);
        if (column) {
          column.isForeignKey = true;
          column.references = {
            table: toTable,
            column: toColumn,
            onDelete: constraint.onDelete,
            onUpdate: constraint.onUpdate,
          };
        }

        return {
          id: `${constraint.name}:${index}`,
          constraintName: constraint.name,
          fromTable,
          fromColumn,
          toTable,
          toColumn,
          onDelete: constraint.onDelete,
          onUpdate: constraint.onUpdate,
        };
      });
    });

  raw.constraints.forEach((constraint) => {
    const key = tableId(constraint.schema, constraint.table);
    const table = tableMap.get(key);
    if (!table) {
      return;
    }

    table.constraints.push(attachConstraintLabel(constraint));

    if (constraint.type === "PRIMARY KEY") {
      constraint.columnNames.forEach((columnName) => {
        const column = table.columns.find((item) => item.name === columnName);
        if (column) {
          column.isPrimaryKey = true;
          column.isUnique = true;
        }
      });
    }

    if (constraint.type === "UNIQUE") {
      constraint.columnNames.forEach((columnName) => {
        const column = table.columns.find((item) => item.name === columnName);
        if (column) {
          column.isUnique = true;
        }
      });
    }
  });

  return {
    databaseType: raw.databaseType,
    databaseName: raw.databaseName,
    generatedAt: new Date().toISOString(),
    tables,
    relationships,
  };
}
