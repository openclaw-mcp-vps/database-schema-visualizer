export type SupportedDatabase = "postgres" | "mysql" | "sqlite";

export interface RawSchemaData {
  databaseType: SupportedDatabase;
  databaseName: string;
  tables: RawTable[];
  columns: RawColumn[];
  constraints: RawConstraint[];
}

export interface RawTable {
  schema: string;
  name: string;
}

export interface RawColumn {
  schema: string;
  table: string;
  name: string;
  dataType: string;
  isNullable: boolean;
  defaultValue: string | null;
  maxLength: number | null;
  ordinal: number;
}

export type RawConstraintType = "PRIMARY KEY" | "FOREIGN KEY" | "UNIQUE" | "CHECK";

export interface RawConstraint {
  schema: string;
  table: string;
  name: string;
  type: RawConstraintType;
  columnNames: string[];
  referencedSchema?: string;
  referencedTable?: string;
  referencedColumnNames?: string[];
  onDelete?: string | null;
  onUpdate?: string | null;
  expression?: string | null;
}

export interface DatabaseSchema {
  databaseType: SupportedDatabase;
  databaseName: string;
  generatedAt: string;
  tables: TableSchema[];
  relationships: RelationshipSchema[];
}

export interface TableSchema {
  id: string;
  schema: string;
  name: string;
  fullName: string;
  columns: ColumnSchema[];
  constraints: string[];
}

export interface ColumnSchema {
  name: string;
  dataType: string;
  nullable: boolean;
  defaultValue: string | null;
  isPrimaryKey: boolean;
  isUnique: boolean;
  isForeignKey: boolean;
  references?: {
    table: string;
    column: string;
    onDelete?: string | null;
    onUpdate?: string | null;
  };
}

export interface RelationshipSchema {
  id: string;
  constraintName: string;
  fromTable: string;
  fromColumn: string;
  toTable: string;
  toColumn: string;
  onDelete?: string | null;
  onUpdate?: string | null;
}

export interface DiagramConnectionSummary {
  name: string;
  databaseType: SupportedDatabase;
  databaseName: string;
}
