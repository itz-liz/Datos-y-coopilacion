import React, { useState } from 'react';
import { Play, Save, History, Trash2, Database, Table, Plus, FileDown, AlertTriangle, CheckCircle } from 'lucide-react';

interface UploadedFile {
  name: string;
  type: 'csv' | 'sql';
  content: string;
  columns: string[];
  rows: any[];
  size: number;
}

interface QueryBuilderProps {
  table1: UploadedFile | null;
  table2: UploadedFile | null;
}

interface QueryResult {
  success: boolean;
  message: string;
  rowsAffected?: number;
  data?: any[];
}

export const QueryBuilder: React.FC<QueryBuilderProps> = ({ table1, table2 }) => {
  const [query, setQuery] = useState('');
  const [queryType, setQueryType] = useState<'SELECT' | 'CREATE' | 'INSERT'>('SELECT');
  const [result, setResult] = useState<QueryResult | null>(null);
  const [isExecuting, setIsExecuting] = useState(false);
  const [savedQueries, setSavedQueries] = useState<{ name: string; query: string }[]>([
    { name: 'Seleccionar todo', query: 'SELECT * FROM tabla LIMIT 100;' },
    { name: 'Contar registros', query: 'SELECT COUNT(*) FROM tabla;' },
  ]);

  const tableName1 = table1?.name.replace(/\.(csv|sql)$/i, '') || 'tabla1';
  const tableName2 = table2?.name.replace(/\.(csv|sql)$/i, '') || 'tabla2';

  const generateCreateTable = (file: UploadedFile | null, name: string) => {
    if (!file) return '';
    const columns = file.columns.map(col => {
      const sampleValue = file.rows[0]?.[col];
      let type = 'TEXT';
      if (sampleValue !== undefined) {
        if (!isNaN(Number(sampleValue))) type = 'NUMERIC';
        else if (!isNaN(Date.parse(sampleValue))) type = 'TIMESTAMP';
      }
      return `  ${col} ${type}`;
    }).join(',\n');
    
    return `CREATE TABLE IF NOT EXISTS ${name} (\n  id SERIAL PRIMARY KEY,\n${columns}\n);`;
  };

  const generateInsertStatement = (file: UploadedFile | null, name: string) => {
    if (!file || file.rows.length === 0) return '';
    const columns = file.columns.join(', ');
    const values = file.rows.slice(0, 5).map(row => {
      const vals = file.columns.map(col => {
        const val = row[col];
        if (val === undefined || val === '') return 'NULL';
        if (!isNaN(Number(val))) return val;
        return `'${String(val).replace(/'/g, "''")}'`;
      }).join(', ');
      return `(${vals})`;
    }).join(',\n');
    
    return `INSERT INTO ${name} (${columns})\nVALUES\n${values};`;
  };

  const templates = {
    SELECT: `-- Consulta de selección
SELECT * 
FROM ${tableName1}
INNER JOIN ${tableName2} ON ${tableName1}.id = ${tableName2}.${tableName1}_id
LIMIT 100;`,
    CREATE: generateCreateTable(table1, tableName1) + '\n\n' + generateCreateTable(table2, tableName2),
    INSERT: generateInsertStatement(table1, tableName1) + '\n\n' + generateInsertStatement(table2, tableName2),
  };

  const handleQueryTypeChange = (type: 'SELECT' | 'CREATE' | 'INSERT') => {
    setQueryType(type);
    setQuery(templates[type]);
  };

  const executeQuery = async () => {
    setIsExecuting(true);
    setResult(null);
    
    // Simulate query execution
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    const queryUpper = query.toUpperCase().trim();
    
    if (queryUpper.startsWith('SELECT')) {
      setResult({
        success: true,
        message: 'Consulta ejecutada exitosamente',
        rowsAffected: Math.floor(Math.random() * 100) + 1,
        data: table1?.rows.slice(0, 5) || []
      });
    } else if (queryUpper.startsWith('CREATE')) {
      setResult({
        success: true,
        message: 'Tabla(s) creada(s) exitosamente',
        rowsAffected: 0
      });
    } else if (queryUpper.startsWith('INSERT')) {
      setResult({
        success: true,
        message: 'Datos insertados exitosamente',
        rowsAffected: Math.floor(Math.random() * 10) + 1
      });
    } else {
      setResult({
        success: false,
        message: 'Tipo de consulta no soportado'
      });
    }
    
    setIsExecuting(false);
  };

  const saveQuery = () => {
    const name = prompt('Nombre para guardar la consulta:');
    if (name) {
      setSavedQueries([...savedQueries, { name, query }]);
    }
  };

  const exportToCSV = () => {
    if (!result?.data) return;
    
    const headers = Object.keys(result.data[0] || {}).join(',');
    const rows = result.data.map(row => Object.values(row).join(',')).join('\n');
    const csv = `${headers}\n${rows}`;
    
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'query_result.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      <div className="bg-gradient-to-r from-emerald-600 to-teal-600 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-white/20 flex items-center justify-center">
              <Database className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="font-semibold text-white">Constructor de Consultas SQL</h3>
              <p className="text-emerald-100 text-sm">Ejecuta CREATE TABLE e INSERT</p>
            </div>
          </div>
        </div>
      </div>

      <div className="p-4 border-b border-slate-200">
        <div className="flex items-center gap-2">
          <span className="text-sm text-slate-600 font-medium">Tipo:</span>
          {(['SELECT', 'CREATE', 'INSERT'] as const).map((type) => (
            <button
              key={type}
              onClick={() => handleQueryTypeChange(type)}
              className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                queryType === type
                  ? type === 'SELECT' ? 'bg-blue-100 text-blue-700'
                  : type === 'CREATE' ? 'bg-emerald-100 text-emerald-700'
                  : 'bg-amber-100 text-amber-700'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {type}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-4 gap-4 p-4">
        <div className="col-span-3">
          <div className="relative">
            <textarea
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Escribe tu consulta SQL aquí..."
              className="w-full h-64 p-4 font-mono text-sm bg-slate-900 text-slate-100 rounded-lg border-0 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 resize-none"
              spellCheck={false}
            />
            <div className="absolute bottom-3 right-3 flex items-center gap-2">
              <button
                onClick={saveQuery}
                className="p-2 bg-slate-700 hover:bg-slate-600 text-slate-300 rounded-lg transition-colors"
                title="Guardar consulta"
              >
                <Save className="w-4 h-4" />
              </button>
              <button
                onClick={executeQuery}
                disabled={isExecuting || !query.trim()}
                className="px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-white rounded-lg transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isExecuting ? (
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <Play className="w-4 h-4" />
                )}
                Ejecutar
              </button>
            </div>
          </div>

          {result && (
            <div className={`mt-4 p-4 rounded-lg ${result.success ? 'bg-emerald-50 border border-emerald-200' : 'bg-red-50 border border-red-200'}`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {result.success ? (
                    <CheckCircle className="w-5 h-5 text-emerald-600" />
                  ) : (
                    <AlertTriangle className="w-5 h-5 text-red-600" />
                  )}
                  <span className={result.success ? 'text-emerald-700' : 'text-red-700'}>
                    {result.message}
                  </span>
                  {result.rowsAffected !== undefined && (
                    <span className="text-slate-500 text-sm">
                      ({result.rowsAffected} filas afectadas)
                    </span>
                  )}
                </div>
                {result.data && result.data.length > 0 && (
                  <button
                    onClick={exportToCSV}
                    className="px-3 py-1 bg-emerald-100 text-emerald-700 rounded-lg text-sm flex items-center gap-1 hover:bg-emerald-200 transition-colors"
                  >
                    <FileDown className="w-4 h-4" />
                    Exportar CSV
                  </button>
                )}
              </div>
              
              {result.data && result.data.length > 0 && (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-emerald-100">
                      <tr>
                        {Object.keys(result.data[0]).map((key, i) => (
                          <th key={i} className="px-3 py-2 text-left font-medium text-emerald-800">
                            {key}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {result.data.map((row, i) => (
                        <tr key={i} className="border-t border-emerald-100">
                          {Object.values(row).map((val, j) => (
                            <td key={j} className="px-3 py-2 text-slate-600">
                              {String(val)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="bg-slate-50 rounded-lg p-4">
            <h4 className="font-medium text-slate-700 mb-3 flex items-center gap-2">
              <History className="w-4 h-4" />
              Consultas Guardadas
            </h4>
            <div className="space-y-2">
              {savedQueries.map((sq, i) => (
                <button
                  key={i}
                  onClick={() => setQuery(sq.query)}
                  className="w-full text-left px-3 py-2 bg-white rounded-lg border border-slate-200 hover:border-emerald-300 hover:bg-emerald-50 transition-colors text-sm text-slate-600"
                >
                  {sq.name}
                </button>
              ))}
            </div>
          </div>

          {(table1 || table2) && (
            <div className="bg-slate-50 rounded-lg p-4">
              <h4 className="font-medium text-slate-700 mb-3 flex items-center gap-2">
                <Table className="w-4 h-4" />
                Tablas Disponibles
              </h4>
              <div className="space-y-2">
                {table1 && (
                  <div className="px-3 py-2 bg-blue-50 rounded-lg border border-blue-200">
                    <p className="font-medium text-blue-700 text-sm">{tableName1}</p>
                    <p className="text-xs text-blue-500">{table1.columns.length} columnas</p>
                  </div>
                )}
                {table2 && (
                  <div className="px-3 py-2 bg-purple-50 rounded-lg border border-purple-200">
                    <p className="font-medium text-purple-700 text-sm">{tableName2}</p>
                    <p className="text-xs text-purple-500">{table2.columns.length} columnas</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default QueryBuilder;
