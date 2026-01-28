-- Base de datos local para el proyecto Datos y Cooperación
-- Esquema para almacenar tablas dinámicas y sus metadatos

-- Tabla de metadatos de datasets
CREATE TABLE IF NOT EXISTS datasets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    description TEXT,
    file_type TEXT NOT NULL,
    original_filename TEXT NOT NULL,
    table_name TEXT NOT NULL UNIQUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    row_count INTEGER DEFAULT 0,
    column_count INTEGER DEFAULT 0
);

-- Tabla de metadatos de columnas
CREATE TABLE IF NOT EXISTS columns_metadata (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    dataset_id INTEGER NOT NULL,
    column_name TEXT NOT NULL,
    data_type TEXT NOT NULL,
    is_nullable BOOLEAN DEFAULT 1,
    is_primary_key BOOLEAN DEFAULT 0,
    is_foreign_key BOOLEAN DEFAULT 0,
    sample_values TEXT,
    unique_count INTEGER,
    null_count INTEGER DEFAULT 0,
    FOREIGN KEY (dataset_id) REFERENCES datasets(id) ON DELETE CASCADE,
    UNIQUE(dataset_id, column_name)
);

-- Tabla de relaciones detectadas entre tablas
CREATE TABLE IF NOT EXISTS table_relationships (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    source_dataset_id INTEGER NOT NULL,
    target_dataset_id INTEGER NOT NULL,
    source_column TEXT NOT NULL,
    target_column TEXT NOT NULL,
    relationship_type TEXT CHECK(relationship_type IN ('one-to-one', 'one-to-many', 'many-to-many')),
    match_percentage REAL DEFAULT 0.0,
    common_values_count INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (source_dataset_id) REFERENCES datasets(id) ON DELETE CASCADE,
    FOREIGN KEY (target_dataset_id) REFERENCES datasets(id) ON DELETE CASCADE
);

-- Tabla de historial de queries ejecutadas
CREATE TABLE IF NOT EXISTS query_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    query_text TEXT NOT NULL,
    executed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    execution_time_ms INTEGER,
    row_count INTEGER,
    success BOOLEAN DEFAULT 1,
    error_message TEXT
);

-- Índices para mejorar el rendimiento
CREATE INDEX IF NOT EXISTS idx_datasets_name ON datasets(name);
CREATE INDEX IF NOT EXISTS idx_datasets_table_name ON datasets(table_name);
CREATE INDEX IF NOT EXISTS idx_columns_dataset ON columns_metadata(dataset_id);
CREATE INDEX IF NOT EXISTS idx_relationships_source ON table_relationships(source_dataset_id);
CREATE INDEX IF NOT EXISTS idx_relationships_target ON table_relationships(target_dataset_id);
CREATE INDEX IF NOT EXISTS idx_query_history_date ON query_history(executed_at);

-- Vista para ver todas las relaciones con nombres de tabla
CREATE VIEW IF NOT EXISTS relationships_view AS
SELECT 
    tr.id,
    d1.name as source_dataset,
    d1.table_name as source_table,
    tr.source_column,
    d2.name as target_dataset,
    d2.table_name as target_table,
    tr.target_column,
    tr.relationship_type,
    tr.match_percentage,
    tr.common_values_count,
    tr.created_at
FROM table_relationships tr
JOIN datasets d1 ON tr.source_dataset_id = d1.id
JOIN datasets d2 ON tr.target_dataset_id = d2.id;
