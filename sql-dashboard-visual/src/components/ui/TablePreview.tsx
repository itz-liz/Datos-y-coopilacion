import React from 'react';
import { Table, Database, Hash, Type, Calendar, ToggleLeft } from 'lucide-react';

interface TablePreviewProps {
  name: string;
  columns: string[];
  rows: any[];
  tableIndex: 1 | 2;
}

const detectColumnType = (column: string, rows: any[]): { type: string; icon: React.ReactNode } => {
  const values = rows.map(r => r[column]).filter(v => v !== undefined && v !== '');
  
  if (values.length === 0) return { type: 'unknown', icon: <Type className="w-3 h-3" /> };
  
  const isNumeric = values.every(v => !isNaN(Number(v)));
  if (isNumeric) return { type: 'number', icon: <Hash className="w-3 h-3" /> };
  
  const isDate = values.every(v => !isNaN(Date.parse(v)));
  if (isDate) return { type: 'date', icon: <Calendar className="w-3 h-3" /> };
  
  const isBoolean = values.every(v => ['true', 'false', '0', '1', 'yes', 'no'].includes(String(v).toLowerCase()));
  if (isBoolean) return { type: 'boolean', icon: <ToggleLeft className="w-3 h-3" /> };
  
  return { type: 'text', icon: <Type className="w-3 h-3" /> };
};

export const TablePreview: React.FC<TablePreviewProps> = ({ name, columns, rows, tableIndex }) => {
  const colors = tableIndex === 1 
    ? { bg: 'bg-blue-50', border: 'border-blue-200', header: 'bg-blue-100', accent: 'text-blue-600' }
    : { bg: 'bg-purple-50', border: 'border-purple-200', header: 'bg-purple-100', accent: 'text-purple-600' };

  return (
    <div className={`rounded-xl border ${colors.border} overflow-hidden`}>
      <div className={`${colors.header} px-4 py-3 flex items-center gap-3`}>
        <div className={`w-8 h-8 rounded-lg bg-white/80 flex items-center justify-center ${colors.accent}`}>
          <Database className="w-4 h-4" />
        </div>
        <div>
          <h3 className="font-semibold text-slate-800">{name}</h3>
          <p className="text-xs text-slate-500">{columns.length} columnas · {rows.length} filas (preview)</p>
        </div>
      </div>
      
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className={colors.bg}>
            <tr>
              {columns.map((col, i) => {
                const { type, icon } = detectColumnType(col, rows);
                return (
                  <th key={i} className="px-4 py-2 text-left font-medium text-slate-700 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <span className="text-slate-400">{icon}</span>
                      <span>{col}</span>
                      <span className="text-xs text-slate-400 font-normal">({type})</span>
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rows.length > 0 ? (
              rows.map((row, i) => (
                <tr key={i} className="border-t border-slate-100 hover:bg-slate-50/50 transition-colors">
                  {columns.map((col, j) => (
                    <td key={j} className="px-4 py-2 text-slate-600 whitespace-nowrap max-w-[200px] truncate">
                      {row[col] || <span className="text-slate-300 italic">null</span>}
                    </td>
                  ))}
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={columns.length} className="px-4 py-8 text-center text-slate-400">
                  <Table className="w-8 h-8 mx-auto mb-2 opacity-50" />
                  <p>Sin datos de preview</p>
                  <p className="text-xs">Solo se detectó la estructura de la tabla</p>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default TablePreview;
