import React, { useState, useEffect } from 'react';
import { Link2, Zap, Search, ArrowRight, CheckCircle2, XCircle, Loader2 } from 'lucide-react';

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

interface RelationshipFinderProps {
  table1: UploadedFile | null;
  table2: UploadedFile | null;
  onRelationshipsFound: (relationships: Relationship[]) => void;
}

const calculateSimilarity = (str1: string, str2: string): number => {
  const s1 = str1.toLowerCase().replace(/[_-]/g, '');
  const s2 = str2.toLowerCase().replace(/[_-]/g, '');
  
  if (s1 === s2) return 1;
  if (s1.includes(s2) || s2.includes(s1)) return 0.8;
  
  // Common patterns
  const patterns = [
    { pattern: /^id$|_id$|id_/, weight: 0.7 },
    { pattern: /^fk_|_fk$/, weight: 0.7 },
    { pattern: /^pk_|_pk$/, weight: 0.7 },
    { pattern: /^ref_|_ref$/, weight: 0.6 },
  ];
  
  for (const { pattern, weight } of patterns) {
    if (pattern.test(s1) && pattern.test(s2)) return weight;
  }
  
  // Levenshtein distance based similarity
  const maxLen = Math.max(s1.length, s2.length);
  if (maxLen === 0) return 1;
  
  const matrix: number[][] = [];
  for (let i = 0; i <= s1.length; i++) {
    matrix[i] = [i];
    for (let j = 1; j <= s2.length; j++) {
      if (i === 0) {
        matrix[i][j] = j;
      } else {
        const cost = s1[i - 1] === s2[j - 1] ? 0 : 1;
        matrix[i][j] = Math.min(
          matrix[i - 1][j] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j - 1] + cost
        );
      }
    }
  }
  
  const distance = matrix[s1.length][s2.length];
  return 1 - distance / maxLen;
};

const determineJoinType = (col1: string, col2: string): 'one-to-one' | 'one-to-many' | 'many-to-many' => {
  const isPK1 = /^id$|_id$|^pk_/i.test(col1);
  const isPK2 = /^id$|_id$|^pk_/i.test(col2);
  const isFK1 = /_id$|^fk_|_fk$/i.test(col1);
  const isFK2 = /_id$|^fk_|_fk$/i.test(col2);
  
  if (isPK1 && isFK2) return 'one-to-many';
  if (isPK2 && isFK1) return 'one-to-many';
  if (isPK1 && isPK2) return 'one-to-one';
  return 'many-to-many';
};

export const RelationshipFinder: React.FC<RelationshipFinderProps> = ({ table1, table2, onRelationshipsFound }) => {
  const [relationships, setRelationships] = useState<Relationship[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  const findRelationships = () => {
    if (!table1 || !table2) return;
    
    setIsAnalyzing(true);
    
    setTimeout(() => {
      const found: Relationship[] = [];
      
      for (const col1 of table1.columns) {
        for (const col2 of table2.columns) {
          const similarity = calculateSimilarity(col1, col2);
          
          if (similarity >= 0.5) {
            const type = similarity === 1 ? 'exact' : similarity >= 0.7 ? 'similar' : 'potential';
            found.push({
              sourceColumn: col1,
              targetColumn: col2,
              confidence: Math.round(similarity * 100),
              type,
              joinType: determineJoinType(col1, col2)
            });
          }
        }
      }
      
      found.sort((a, b) => b.confidence - a.confidence);
      setRelationships(found);
      onRelationshipsFound(found);
      setIsAnalyzing(false);
    }, 1500);
  };

  useEffect(() => {
    if (table1 && table2) {
      findRelationships();
    }
  }, [table1, table2]);

  const filteredRelationships = relationships.filter(r =>
    r.sourceColumn.toLowerCase().includes(searchTerm.toLowerCase()) ||
    r.targetColumn.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'exact': return 'bg-emerald-100 text-emerald-700 border-emerald-200';
      case 'similar': return 'bg-blue-100 text-blue-700 border-blue-200';
      case 'potential': return 'bg-amber-100 text-amber-700 border-amber-200';
      default: return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 90) return 'text-emerald-600';
    if (confidence >= 70) return 'text-blue-600';
    if (confidence >= 50) return 'text-amber-600';
    return 'text-slate-500';
  };

  if (!table1 || !table2) {
    return (
      <div className="bg-slate-50 rounded-xl p-8 text-center">
        <div className="w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center mx-auto mb-4">
          <Link2 className="w-8 h-8 text-slate-400" />
        </div>
        <h3 className="text-lg font-semibold text-slate-700 mb-2">Buscador de Relaciones</h3>
        <p className="text-slate-500">Sube dos tablas para encontrar columnas relacionadas automáticamente</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      <div className="bg-gradient-to-r from-indigo-500 to-purple-600 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-white/20 flex items-center justify-center">
              <Zap className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="font-semibold text-white">Análisis de Relaciones</h3>
              <p className="text-indigo-100 text-sm">
                {relationships.length} relaciones encontradas
              </p>
            </div>
          </div>
          <button
            onClick={findRelationships}
            disabled={isAnalyzing}
            className="px-4 py-2 bg-white/20 hover:bg-white/30 text-white rounded-lg transition-colors flex items-center gap-2 disabled:opacity-50"
          >
            {isAnalyzing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Search className="w-4 h-4" />
            )}
            Re-analizar
          </button>
        </div>
      </div>

      <div className="p-4 border-b border-slate-100">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Buscar columnas..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
          />
        </div>
      </div>

      {isAnalyzing ? (
        <div className="p-12 text-center">
          <Loader2 className="w-12 h-12 text-indigo-500 animate-spin mx-auto mb-4" />
          <p className="text-slate-600 font-medium">Analizando columnas...</p>
          <p className="text-slate-400 text-sm">Buscando relaciones entre {table1.name} y {table2.name}</p>
        </div>
      ) : filteredRelationships.length > 0 ? (
        <div className="divide-y divide-slate-100 max-h-[400px] overflow-y-auto">
          {filteredRelationships.map((rel, i) => (
            <div key={i} className="p-4 hover:bg-slate-50 transition-colors">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2">
                    <span className="px-3 py-1 bg-blue-50 text-blue-700 rounded-lg text-sm font-medium">
                      {rel.sourceColumn}
                    </span>
                    <ArrowRight className="w-4 h-4 text-slate-400" />
                    <span className="px-3 py-1 bg-purple-50 text-purple-700 rounded-lg text-sm font-medium">
                      {rel.targetColumn}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`px-2 py-0.5 text-xs rounded-full border ${getTypeColor(rel.type)}`}>
                    {rel.type === 'exact' ? 'Exacto' : rel.type === 'similar' ? 'Similar' : 'Potencial'}
                  </span>
                  <span className="text-xs text-slate-500">{rel.joinType}</span>
                  <div className={`flex items-center gap-1 font-semibold ${getConfidenceColor(rel.confidence)}`}>
                    {rel.confidence >= 70 ? (
                      <CheckCircle2 className="w-4 h-4" />
                    ) : (
                      <XCircle className="w-4 h-4" />
                    )}
                    {rel.confidence}%
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="p-12 text-center">
          <XCircle className="w-12 h-12 text-slate-300 mx-auto mb-4" />
          <p className="text-slate-600 font-medium">No se encontraron relaciones</p>
          <p className="text-slate-400 text-sm">Las columnas no tienen nombres similares</p>
        </div>
      )}
    </div>
  );
};

export default RelationshipFinder;
