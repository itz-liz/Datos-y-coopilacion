import React, { useState } from 'react';
import { Code2, Copy, Check, Download, FileCode, Terminal } from 'lucide-react';

interface Relationship {
  sourceColumn: string;
  targetColumn: string;
  confidence: number;
  type: 'exact' | 'similar' | 'potential';
  joinType: 'one-to-one' | 'one-to-many' | 'many-to-many';
}

interface UploadedFile {
  name: string;
  type: 'csv' | 'sql';
  content: string;
  columns: string[];
  rows: any[];
  size: number;
}

interface CodeGeneratorProps {
  table1: UploadedFile | null;
  table2: UploadedFile | null;
  relationships: Relationship[];
}

export const CodeGenerator: React.FC<CodeGeneratorProps> = ({ table1, table2, relationships }) => {
  const [activeTab, setActiveTab] = useState<'python' | 'r'>('python');
  const [copied, setCopied] = useState(false);

  const tableName1 = table1?.name.replace(/\.(csv|sql)$/i, '') || 'tabla1';
  const tableName2 = table2?.name.replace(/\.(csv|sql)$/i, '') || 'tabla2';

  const generatePythonCode = (): string => {
    const mainRelation = relationships[0];
    
    return `# -*- coding: utf-8 -*-
"""
Análisis de Relaciones de Datos
Generado automáticamente por DataRelate
"""

import pandas as pd
from sqlalchemy import create_engine, text
import numpy as np

# ============================================
# CONFIGURACIÓN DE CONEXIÓN
# ============================================

# Configurar conexión a base de datos
DATABASE_URL = "postgresql://usuario:password@localhost:5432/mi_base"
engine = create_engine(DATABASE_URL)

# ============================================
# CARGA DE DATOS
# ============================================

# Opción 1: Cargar desde CSV
df_${tableName1.toLowerCase()} = pd.read_csv('${table1?.name || 'tabla1.csv'}')
df_${tableName2.toLowerCase()} = pd.read_csv('${table2?.name || 'tabla2.csv'}')

# Opción 2: Cargar desde base de datos
# df_${tableName1.toLowerCase()} = pd.read_sql("SELECT * FROM ${tableName1}", engine)
# df_${tableName2.toLowerCase()} = pd.read_sql("SELECT * FROM ${tableName2}", engine)

# ============================================
# ANÁLISIS DE COLUMNAS
# ============================================

print("=== Estructura de ${tableName1} ===")
print(df_${tableName1.toLowerCase()}.info())
print("\\n=== Estructura de ${tableName2} ===")
print(df_${tableName2.toLowerCase()}.info())

# Columnas detectadas
columnas_${tableName1.toLowerCase()} = ${JSON.stringify(table1?.columns || [])}
columnas_${tableName2.toLowerCase()} = ${JSON.stringify(table2?.columns || [])}

# ============================================
# RELACIONES ENCONTRADAS
# ============================================

relaciones = [
${relationships.map(r => `    {
        'origen': '${r.sourceColumn}',
        'destino': '${r.targetColumn}',
        'confianza': ${r.confidence},
        'tipo': '${r.type}',
        'join_type': '${r.joinType}'
    }`).join(',\n')}
]

print("\\n=== Relaciones Detectadas ===")
for rel in relaciones:
    print(f"  {rel['origen']} -> {rel['destino']} (Confianza: {rel['confianza']}%)")

# ============================================
# JOINS Y MERGES
# ============================================

${mainRelation ? `# Join principal basado en la relación más fuerte
df_merged = pd.merge(
    df_${tableName1.toLowerCase()},
    df_${tableName2.toLowerCase()},
    left_on='${mainRelation.sourceColumn}',
    right_on='${mainRelation.targetColumn}',
    how='inner'  # Cambiar a 'left', 'right', 'outer' según necesidad
)

print(f"\\n=== Resultado del Join ===")
print(f"Filas originales: {len(df_${tableName1.toLowerCase()})} x {len(df_${tableName2.toLowerCase()})}")
print(f"Filas después del join: {len(df_merged)}")
print(df_merged.head())` : '# No se encontraron relaciones para realizar join'}

# ============================================
# EXPORTAR RESULTADOS
# ============================================

# Exportar a CSV
df_merged.to_csv('resultado_merge.csv', index=False)

# Exportar a base de datos
# df_merged.to_sql('tabla_combinada', engine, if_exists='replace', index=False)

print("\\n✓ Análisis completado exitosamente")
`;
  };

  const generateRCode = (): string => {
    const mainRelation = relationships[0];
    
    return `# ============================================
# Análisis de Relaciones de Datos
# Generado automáticamente por DataRelate
# ============================================

# Cargar librerías necesarias
library(tidyverse)
library(DBI)
library(RPostgres)
library(readr)

# ============================================
# CONFIGURACIÓN DE CONEXIÓN
# ============================================

# Configurar conexión a base de datos
con <- dbConnect(
  RPostgres::Postgres(),
  dbname = "mi_base",
  host = "localhost",
  port = 5432,
  user = "usuario",
  password = "password"
)

# ============================================
# CARGA DE DATOS
# ============================================

# Opción 1: Cargar desde CSV
${tableName1.toLowerCase()} <- read_csv("${table1?.name || 'tabla1.csv'}")
${tableName2.toLowerCase()} <- read_csv("${table2?.name || 'tabla2.csv'}")

# Opción 2: Cargar desde base de datos
# ${tableName1.toLowerCase()} <- dbReadTable(con, "${tableName1}")
# ${tableName2.toLowerCase()} <- dbReadTable(con, "${tableName2}")

# ============================================
# ANÁLISIS DE COLUMNAS
# ============================================

cat("=== Estructura de ${tableName1} ===\\n")
glimpse(${tableName1.toLowerCase()})

cat("\\n=== Estructura de ${tableName2} ===\\n")
glimpse(${tableName2.toLowerCase()})

# Columnas detectadas
columnas_${tableName1.toLowerCase()} <- c(${table1?.columns.map(c => `"${c}"`).join(', ') || ''})
columnas_${tableName2.toLowerCase()} <- c(${table2?.columns.map(c => `"${c}"`).join(', ') || ''})

# ============================================
# RELACIONES ENCONTRADAS
# ============================================

relaciones <- tibble(
  origen = c(${relationships.map(r => `"${r.sourceColumn}"`).join(', ') || ''}),
  destino = c(${relationships.map(r => `"${r.targetColumn}"`).join(', ') || ''}),
  confianza = c(${relationships.map(r => r.confidence).join(', ') || ''}),
  tipo = c(${relationships.map(r => `"${r.type}"`).join(', ') || ''}),
  join_type = c(${relationships.map(r => `"${r.joinType}"`).join(', ') || ''})
)

cat("\\n=== Relaciones Detectadas ===\\n")
print(relaciones)

# ============================================
# JOINS Y MERGES
# ============================================

${mainRelation ? `# Join principal basado en la relación más fuerte
df_merged <- ${tableName1.toLowerCase()} %>%
  inner_join(
    ${tableName2.toLowerCase()},
    by = c("${mainRelation.sourceColumn}" = "${mainRelation.targetColumn}")
  )

cat("\\n=== Resultado del Join ===\\n")
cat(sprintf("Filas originales: %d x %d\\n", nrow(${tableName1.toLowerCase()}), nrow(${tableName2.toLowerCase()})))
cat(sprintf("Filas después del join: %d\\n", nrow(df_merged)))
head(df_merged)` : '# No se encontraron relaciones para realizar join'}

# ============================================
# ANÁLISIS ADICIONAL CON DPLYR
# ============================================

# Resumen estadístico
summary_stats <- df_merged %>%
  summarise(across(where(is.numeric), list(
    media = ~mean(., na.rm = TRUE),
    mediana = ~median(., na.rm = TRUE),
    sd = ~sd(., na.rm = TRUE)
  )))

cat("\\n=== Estadísticas Descriptivas ===\\n")
print(summary_stats)

# ============================================
# EXPORTAR RESULTADOS
# ============================================

# Exportar a CSV
write_csv(df_merged, "resultado_merge.csv")

# Exportar a base de datos
# dbWriteTable(con, "tabla_combinada", df_merged, overwrite = TRUE)

# Cerrar conexión
# dbDisconnect(con)

cat("\\n✓ Análisis completado exitosamente\\n")
`;
  };

  const code = activeTab === 'python' ? generatePythonCode() : generateRCode();

  const handleCopy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const extension = activeTab === 'python' ? 'py' : 'R';
    const blob = new Blob([code], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `analisis_relaciones.${extension}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!table1 || !table2) {
    return (
      <div className="bg-slate-50 rounded-xl p-8 text-center">
        <div className="w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center mx-auto mb-4">
          <Code2 className="w-8 h-8 text-slate-400" />
        </div>
        <h3 className="text-lg font-semibold text-slate-700 mb-2">Generador de Código</h3>
        <p className="text-slate-500">Sube dos tablas para generar código Python y R</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      <div className="flex items-center justify-between border-b border-slate-200">
        <div className="flex">
          <button
            onClick={() => setActiveTab('python')}
            className={`px-6 py-3 flex items-center gap-2 font-medium transition-colors ${
              activeTab === 'python'
                ? 'bg-amber-50 text-amber-700 border-b-2 border-amber-500'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <FileCode className="w-4 h-4" />
            Python
          </button>
          <button
            onClick={() => setActiveTab('r')}
            className={`px-6 py-3 flex items-center gap-2 font-medium transition-colors ${
              activeTab === 'r'
                ? 'bg-blue-50 text-blue-700 border-b-2 border-blue-500'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Terminal className="w-4 h-4" />
            R
          </button>
        </div>
        <div className="flex items-center gap-2 pr-4">
          <button
            onClick={handleCopy}
            className="p-2 hover:bg-slate-100 rounded-lg transition-colors text-slate-600"
            title="Copiar código"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
          </button>
          <button
            onClick={handleDownload}
            className="p-2 hover:bg-slate-100 rounded-lg transition-colors text-slate-600"
            title="Descargar archivo"
          >
            <Download className="w-4 h-4" />
          </button>
        </div>
      </div>
      
      <div className="relative">
        <pre className="p-4 bg-slate-900 text-slate-100 text-sm overflow-x-auto max-h-[500px] overflow-y-auto">
          <code className="font-mono">{code}</code>
        </pre>
      </div>
    </div>
  );
};

export default CodeGenerator;
