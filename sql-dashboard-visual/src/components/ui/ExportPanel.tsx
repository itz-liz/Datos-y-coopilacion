import React, { useState } from 'react';
import { Download, FileSpreadsheet, FileCode, FileText, Check, Loader2, Archive } from 'lucide-react';

interface UploadedFile {
  name: string;
  type: 'csv' | 'sql';
  content: string;
  columns: string[];
  rows: any[];
  size: number;
}

interface Relationship {
  sourceColumn: string;
  targetColumn: string;
  confidence: number;
  type: 'exact' | 'similar' | 'potential';
  joinType: 'one-to-one' | 'one-to-many' | 'many-to-many';
}

interface ExportPanelProps {
  table1: UploadedFile | null;
  table2: UploadedFile | null;
  relationships: Relationship[];
}

type ExportFormat = 'csv' | 'json' | 'sql' | 'python' | 'r' | 'jupyter' | 'rmd';

export const ExportPanel: React.FC<ExportPanelProps> = ({ table1, table2, relationships }) => {
  const [exporting, setExporting] = useState<ExportFormat | null>(null);
  const [exported, setExported] = useState<ExportFormat[]>([]);

  const tableName1 = table1?.name.replace(/\.(csv|sql)$/i, '') || 'tabla1';
  const tableName2 = table2?.name.replace(/\.(csv|sql)$/i, '') || 'tabla2';

  const generateCSV = (file: UploadedFile): string => {
    const headers = file.columns.join(',');
    const rows = file.rows.map(row => 
      file.columns.map(col => {
        const val = row[col];
        if (val === undefined || val === null) return '';
        if (typeof val === 'string' && (val.includes(',') || val.includes('"'))) {
          return `"${val.replace(/"/g, '""')}"`;
        }
        return val;
      }).join(',')
    ).join('\n');
    return `${headers}\n${rows}`;
  };

  const generateJSON = () => {
    return JSON.stringify({
      tables: {
        [tableName1]: table1 ? { columns: table1.columns, data: table1.rows } : null,
        [tableName2]: table2 ? { columns: table2.columns, data: table2.rows } : null,
      },
      relationships: relationships.map(r => ({
        source: { table: tableName1, column: r.sourceColumn },
        target: { table: tableName2, column: r.targetColumn },
        confidence: r.confidence,
        type: r.type,
        joinType: r.joinType
      })),
      exportedAt: new Date().toISOString()
    }, null, 2);
  };

  const generateSQL = () => {
    let sql = '-- Exportado por DataRelate\n-- ' + new Date().toISOString() + '\n\n';
    
    if (table1) {
      sql += `-- Tabla: ${tableName1}\n`;
      sql += `CREATE TABLE IF NOT EXISTS ${tableName1} (\n`;
      sql += `  id SERIAL PRIMARY KEY,\n`;
      sql += table1.columns.map(col => `  ${col} TEXT`).join(',\n');
      sql += '\n);\n\n';
      
      if (table1.rows.length > 0) {
        sql += `INSERT INTO ${tableName1} (${table1.columns.join(', ')}) VALUES\n`;
        sql += table1.rows.map(row => {
          const vals = table1.columns.map(col => {
            const val = row[col];
            if (val === undefined || val === null) return 'NULL';
            return `'${String(val).replace(/'/g, "''")}'`;
          }).join(', ');
          return `(${vals})`;
        }).join(',\n');
        sql += ';\n\n';
      }
    }
    
    if (table2) {
      sql += `-- Tabla: ${tableName2}\n`;
      sql += `CREATE TABLE IF NOT EXISTS ${tableName2} (\n`;
      sql += `  id SERIAL PRIMARY KEY,\n`;
      sql += table2.columns.map(col => `  ${col} TEXT`).join(',\n');
      sql += '\n);\n\n';
      
      if (table2.rows.length > 0) {
        sql += `INSERT INTO ${tableName2} (${table2.columns.join(', ')}) VALUES\n`;
        sql += table2.rows.map(row => {
          const vals = table2.columns.map(col => {
            const val = row[col];
            if (val === undefined || val === null) return 'NULL';
            return `'${String(val).replace(/'/g, "''")}'`;
          }).join(', ');
          return `(${vals})`;
        }).join(',\n');
        sql += ';\n\n';
      }
    }
    
    if (relationships.length > 0) {
      sql += '-- Relaciones detectadas:\n';
      relationships.forEach(r => {
        sql += `-- ${tableName1}.${r.sourceColumn} -> ${tableName2}.${r.targetColumn} (${r.confidence}% confianza)\n`;
      });
    }
    
    return sql;
  };

  const generateJupyter = () => {
    const cells = [
      {
        cell_type: 'markdown',
        metadata: {},
        source: ['# Análisis de Relaciones de Datos\n', `Generado por DataRelate - ${new Date().toISOString()}`]
      },
      {
        cell_type: 'code',
        metadata: {},
        source: ['import pandas as pd\nimport numpy as np\nfrom sqlalchemy import create_engine'],
        execution_count: null,
        outputs: []
      },
      {
        cell_type: 'markdown',
        metadata: {},
        source: ['## Carga de Datos']
      },
      {
        cell_type: 'code',
        metadata: {},
        source: [
          `# Cargar ${tableName1}\n`,
          `df_${tableName1.toLowerCase()} = pd.read_csv('${table1?.name || 'tabla1.csv'}')\n`,
          `df_${tableName1.toLowerCase()}.head()`
        ],
        execution_count: null,
        outputs: []
      },
      {
        cell_type: 'code',
        metadata: {},
        source: [
          `# Cargar ${tableName2}\n`,
          `df_${tableName2.toLowerCase()} = pd.read_csv('${table2?.name || 'tabla2.csv'}')\n`,
          `df_${tableName2.toLowerCase()}.head()`
        ],
        execution_count: null,
        outputs: []
      },
      {
        cell_type: 'markdown',
        metadata: {},
        source: ['## Relaciones Detectadas']
      },
      {
        cell_type: 'code',
        metadata: {},
        source: [
          'relaciones = [\n',
          ...relationships.map(r => `    {'origen': '${r.sourceColumn}', 'destino': '${r.targetColumn}', 'confianza': ${r.confidence}},\n`),
          ']\n',
          'pd.DataFrame(relaciones)'
        ],
        execution_count: null,
        outputs: []
      }
    ];

    return JSON.stringify({
      nbformat: 4,
      nbformat_minor: 4,
      metadata: {
        kernelspec: { display_name: 'Python 3', language: 'python', name: 'python3' }
      },
      cells
    }, null, 2);
  };

  const generateRmd = () => {
    return `---
title: "Análisis de Relaciones de Datos"
author: "DataRelate"
date: "${new Date().toLocaleDateString()}"
output: html_document
---

\`\`\`{r setup, include=FALSE}
knitr::opts_chunk$set(echo = TRUE)
library(tidyverse)
library(DBI)
\`\`\`

## Carga de Datos

\`\`\`{r}
${tableName1.toLowerCase()} <- read_csv("${table1?.name || 'tabla1.csv'}")
head(${tableName1.toLowerCase()})
\`\`\`

\`\`\`{r}
${tableName2.toLowerCase()} <- read_csv("${table2?.name || 'tabla2.csv'}")
head(${tableName2.toLowerCase()})
\`\`\`

## Relaciones Detectadas

\`\`\`{r}
relaciones <- tibble(
  origen = c(${relationships.map(r => `"${r.sourceColumn}"`).join(', ')}),
  destino = c(${relationships.map(r => `"${r.targetColumn}"`).join(', ')}),
  confianza = c(${relationships.map(r => r.confidence).join(', ')})
)
relaciones
\`\`\`

## Join de Tablas

\`\`\`{r}
${relationships.length > 0 ? `
df_merged <- ${tableName1.toLowerCase()} %>%
  inner_join(${tableName2.toLowerCase()}, by = c("${relationships[0].sourceColumn}" = "${relationships[0].targetColumn}"))
head(df_merged)
` : '# No se detectaron relaciones'}
\`\`\`
`;
  };

  const handleExport = async (format: ExportFormat) => {
    setExporting(format);
    
    await new Promise(resolve => setTimeout(resolve, 800));
    
    let content = '';
    let filename = '';
    let mimeType = 'text/plain';
    
    switch (format) {
      case 'csv':
        if (table1) {
          content = generateCSV(table1);
          filename = `${tableName1}.csv`;
          mimeType = 'text/csv';
        }
        break;
      case 'json':
        content = generateJSON();
        filename = 'data_export.json';
        mimeType = 'application/json';
        break;
      case 'sql':
        content = generateSQL();
        filename = 'export.sql';
        break;
      case 'jupyter':
        content = generateJupyter();
        filename = 'analisis.ipynb';
        mimeType = 'application/json';
        break;
      case 'rmd':
        content = generateRmd();
        filename = 'analisis.Rmd';
        break;
    }
    
    if (content) {
      const blob = new Blob([content], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
    }
    
    setExported([...exported, format]);
    setExporting(null);
  };

  const exportOptions: { format: ExportFormat; label: string; icon: React.ReactNode; color: string; description: string }[] = [
    { format: 'csv', label: 'CSV', icon: <FileSpreadsheet className="w-5 h-5" />, color: 'bg-emerald-500', description: 'Datos en formato tabular' },
    { format: 'json', label: 'JSON', icon: <FileCode className="w-5 h-5" />, color: 'bg-amber-500', description: 'Estructura completa con relaciones' },
    { format: 'sql', label: 'SQL', icon: <FileText className="w-5 h-5" />, color: 'bg-blue-500', description: 'CREATE TABLE + INSERT' },
    { format: 'jupyter', label: 'Jupyter', icon: <FileCode className="w-5 h-5" />, color: 'bg-orange-500', description: 'Notebook Python (.ipynb)' },
    { format: 'rmd', label: 'R Markdown', icon: <FileText className="w-5 h-5" />, color: 'bg-indigo-500', description: 'Documento R (.Rmd)' },
  ];

  if (!table1 && !table2) {
    return (
      <div className="bg-slate-50 rounded-xl p-8 text-center">
        <div className="w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center mx-auto mb-4">
          <Download className="w-8 h-8 text-slate-400" />
        </div>
        <h3 className="text-lg font-semibold text-slate-700 mb-2">Panel de Exportación</h3>
        <p className="text-slate-500">Sube tablas para exportar en múltiples formatos</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      <div className="bg-gradient-to-r from-violet-600 to-purple-600 px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-white/20 flex items-center justify-center">
            <Archive className="w-5 h-5 text-white" />
          </div>
          <div>
            <h3 className="font-semibold text-white">Exportar Datos</h3>
            <p className="text-violet-100 text-sm">Descarga en CSV, SQL, Python y R</p>
          </div>
        </div>
      </div>

      <div className="p-4 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        {exportOptions.map(({ format, label, icon, color, description }) => (
          <button
            key={format}
            onClick={() => handleExport(format)}
            disabled={exporting !== null}
            className={`relative p-4 rounded-xl border-2 transition-all ${
              exported.includes(format)
                ? 'border-emerald-300 bg-emerald-50'
                : 'border-slate-200 hover:border-slate-300 hover:shadow-md'
            } disabled:opacity-50`}
          >
            {exporting === format ? (
              <Loader2 className="w-8 h-8 mx-auto mb-2 text-slate-400 animate-spin" />
            ) : exported.includes(format) ? (
              <div className="w-8 h-8 mx-auto mb-2 rounded-full bg-emerald-100 flex items-center justify-center">
                <Check className="w-5 h-5 text-emerald-600" />
              </div>
            ) : (
              <div className={`w-8 h-8 mx-auto mb-2 rounded-lg ${color} flex items-center justify-center text-white`}>
                {icon}
              </div>
            )}
            <p className="font-medium text-slate-800 text-sm">{label}</p>
            <p className="text-xs text-slate-500 mt-1">{description}</p>
          </button>
        ))}
      </div>

      {exported.length > 0 && (
        <div className="px-4 pb-4">
          <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 flex items-center gap-2">
            <Check className="w-5 h-5 text-emerald-600" />
            <span className="text-emerald-700 text-sm">
              {exported.length} archivo(s) exportado(s) exitosamente
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

export default ExportPanel;
