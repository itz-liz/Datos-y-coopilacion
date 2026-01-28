import React, { useState, useMemo } from 'react';
import { Search, Filter, SortAsc, SortDesc, Table, Link2, Hash, Type, Calendar, ChevronLeft, ChevronRight } from 'lucide-react';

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

interface SearchDashboardProps {
  table1: UploadedFile | null;
  table2: UploadedFile | null;
  relationships: Relationship[];
}

interface ColumnInfo {
  name: string;
  table: string;
  dataType: string;
  hasRelation: boolean;
  relationTarget?: string;
  confidence?: number;
}

const ITEMS_PER_PAGE = 15;

export const SearchDashboard: React.FC<SearchDashboardProps> = ({ table1, table2, relationships }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'text' | 'number' | 'date' | 'related'>('all');
  const [sortBy, setSortBy] = useState<'name' | 'table' | 'type' | 'confidence'>('name');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [currentPage, setCurrentPage] = useState(1);

  const detectDataType = (column: string, rows: any[]): string => {
    const values = rows.map(r => r[column]).filter(v => v !== undefined && v !== '');
    if (values.length === 0) return 'unknown';
    
    const isNumeric = values.every(v => !isNaN(Number(v)));
    if (isNumeric) return 'number';
    
    const isDate = values.every(v => !isNaN(Date.parse(v)));
    if (isDate) return 'date';
    
    return 'text';
  };

  const allColumns: ColumnInfo[] = useMemo(() => {
    const cols: ColumnInfo[] = [];
    
    if (table1) {
      table1.columns.forEach(col => {
        const relation = relationships.find(r => r.sourceColumn === col);
        cols.push({
          name: col,
          table: table1.name.replace(/\.(csv|sql)$/i, ''),
          dataType: detectDataType(col, table1.rows),
          hasRelation: !!relation,
          relationTarget: relation?.targetColumn,
          confidence: relation?.confidence
        });
      });
    }
    
    if (table2) {
      table2.columns.forEach(col => {
        const relation = relationships.find(r => r.targetColumn === col);
        cols.push({
          name: col,
          table: table2.name.replace(/\.(csv|sql)$/i, ''),
          dataType: detectDataType(col, table2.rows),
          hasRelation: !!relation,
          relationTarget: relation?.sourceColumn,
          confidence: relation?.confidence
        });
      });
    }
    
    return cols;
  }, [table1, table2, relationships]);

  const filteredAndSortedColumns = useMemo(() => {
    let result = [...allColumns];
    
    // Apply search filter
    if (searchTerm) {
      result = result.filter(col =>
        col.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        col.table.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }
    
    // Apply type filter
    if (filterType !== 'all') {
      if (filterType === 'related') {
        result = result.filter(col => col.hasRelation);
      } else {
        result = result.filter(col => col.dataType === filterType);
      }
    }
    
    // Apply sorting
    result.sort((a, b) => {
      let comparison = 0;
      switch (sortBy) {
        case 'name':
          comparison = a.name.localeCompare(b.name);
          break;
        case 'table':
          comparison = a.table.localeCompare(b.table);
          break;
        case 'type':
          comparison = a.dataType.localeCompare(b.dataType);
          break;
        case 'confidence':
          comparison = (b.confidence || 0) - (a.confidence || 0);
          break;
      }
      return sortOrder === 'asc' ? comparison : -comparison;
    });
    
    return result;
  }, [allColumns, searchTerm, filterType, sortBy, sortOrder]);

  const totalPages = Math.ceil(filteredAndSortedColumns.length / ITEMS_PER_PAGE);
  const paginatedColumns = filteredAndSortedColumns.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'number': return <Hash className="w-4 h-4" />;
      case 'date': return <Calendar className="w-4 h-4" />;
      default: return <Type className="w-4 h-4" />;
    }
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'number': return 'bg-blue-100 text-blue-700';
      case 'date': return 'bg-purple-100 text-purple-700';
      default: return 'bg-slate-100 text-slate-700';
    }
  };

  const stats = {
    total: allColumns.length,
    related: allColumns.filter(c => c.hasRelation).length,
    text: allColumns.filter(c => c.dataType === 'text').length,
    number: allColumns.filter(c => c.dataType === 'number').length,
    date: allColumns.filter(c => c.dataType === 'date').length,
  };

  if (!table1 && !table2) {
    return (
      <div className="bg-slate-50 rounded-xl p-8 text-center">
        <div className="w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center mx-auto mb-4">
          <Search className="w-8 h-8 text-slate-400" />
        </div>
        <h3 className="text-lg font-semibold text-slate-700 mb-2">Panel de Búsqueda</h3>
        <p className="text-slate-500">Sube tablas para buscar y filtrar columnas</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      <div className="bg-gradient-to-r from-cyan-600 to-blue-600 px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-white/20 flex items-center justify-center">
            <Search className="w-5 h-5 text-white" />
          </div>
          <div>
            <h3 className="font-semibold text-white">Panel de Búsqueda Integrada</h3>
            <p className="text-cyan-100 text-sm">{allColumns.length} columnas en {(table1 ? 1 : 0) + (table2 ? 1 : 0)} tablas</p>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-5 gap-2 p-4 bg-slate-50 border-b border-slate-200">
        <button
          onClick={() => setFilterType('all')}
          className={`p-3 rounded-lg text-center transition-colors ${filterType === 'all' ? 'bg-white shadow-sm border border-slate-200' : 'hover:bg-white/50'}`}
        >
          <p className="text-2xl font-bold text-slate-700">{stats.total}</p>
          <p className="text-xs text-slate-500">Total</p>
        </button>
        <button
          onClick={() => setFilterType('related')}
          className={`p-3 rounded-lg text-center transition-colors ${filterType === 'related' ? 'bg-white shadow-sm border border-emerald-200' : 'hover:bg-white/50'}`}
        >
          <p className="text-2xl font-bold text-emerald-600">{stats.related}</p>
          <p className="text-xs text-slate-500">Relacionadas</p>
        </button>
        <button
          onClick={() => setFilterType('text')}
          className={`p-3 rounded-lg text-center transition-colors ${filterType === 'text' ? 'bg-white shadow-sm border border-slate-200' : 'hover:bg-white/50'}`}
        >
          <p className="text-2xl font-bold text-slate-600">{stats.text}</p>
          <p className="text-xs text-slate-500">Texto</p>
        </button>
        <button
          onClick={() => setFilterType('number')}
          className={`p-3 rounded-lg text-center transition-colors ${filterType === 'number' ? 'bg-white shadow-sm border border-blue-200' : 'hover:bg-white/50'}`}
        >
          <p className="text-2xl font-bold text-blue-600">{stats.number}</p>
          <p className="text-xs text-slate-500">Numérico</p>
        </button>
        <button
          onClick={() => setFilterType('date')}
          className={`p-3 rounded-lg text-center transition-colors ${filterType === 'date' ? 'bg-white shadow-sm border border-purple-200' : 'hover:bg-white/50'}`}
        >
          <p className="text-2xl font-bold text-purple-600">{stats.date}</p>
          <p className="text-xs text-slate-500">Fecha</p>
        </button>
      </div>

      {/* Search and Sort */}
      <div className="p-4 border-b border-slate-200 flex items-center gap-4">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Buscar por nombre de columna o tabla..."
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500"
          />
        </div>
        
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-slate-400" />
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
          >
            <option value="name">Ordenar por Nombre</option>
            <option value="table">Ordenar por Tabla</option>
            <option value="type">Ordenar por Tipo</option>
            <option value="confidence">Ordenar por Confianza</option>
          </select>
          <button
            onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
            className="p-2 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
          >
            {sortOrder === 'asc' ? <SortAsc className="w-4 h-4" /> : <SortDesc className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Results */}
      <div className="divide-y divide-slate-100 max-h-[500px] overflow-y-auto">
        {paginatedColumns.map((col, i) => (
          <div key={`${col.table}-${col.name}-${i}`} className="p-4 hover:bg-slate-50 transition-colors">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${getTypeColor(col.dataType)}`}>
                  {getTypeIcon(col.dataType)}
                </div>
                <div>
                  <p className="font-medium text-slate-800">{col.name}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="flex items-center gap-1 text-xs text-slate-500">
                      <Table className="w-3 h-3" />
                      {col.table}
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-xs ${getTypeColor(col.dataType)}`}>
                      {col.dataType}
                    </span>
                  </div>
                </div>
              </div>
              
              {col.hasRelation && (
                <div className="flex items-center gap-2 px-3 py-2 bg-emerald-50 rounded-lg border border-emerald-200">
                  <Link2 className="w-4 h-4 text-emerald-600" />
                  <div className="text-sm">
                    <span className="text-emerald-700 font-medium">{col.relationTarget}</span>
                    <span className="text-emerald-500 ml-2">({col.confidence}%)</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        ))}
        
        {paginatedColumns.length === 0 && (
          <div className="p-12 text-center">
            <Search className="w-12 h-12 text-slate-300 mx-auto mb-4" />
            <p className="text-slate-600 font-medium">No se encontraron resultados</p>
            <p className="text-slate-400 text-sm">Intenta con otros términos de búsqueda</p>
          </div>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="p-4 border-t border-slate-200 flex items-center justify-between">
          <p className="text-sm text-slate-500">
            Mostrando {((currentPage - 1) * ITEMS_PER_PAGE) + 1} - {Math.min(currentPage * ITEMS_PER_PAGE, filteredAndSortedColumns.length)} de {filteredAndSortedColumns.length}
          </p>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="p-2 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-4 py-2 text-sm text-slate-600">
              Página {currentPage} de {totalPages}
            </span>
            <button
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="p-2 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default SearchDashboard;
