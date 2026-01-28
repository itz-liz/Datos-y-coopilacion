import React, { useState, useEffect } from 'react';
import { 
  Database, Trash2, Download, Eye, Calendar, Columns, 
  Link2, Loader2, Search, RefreshCw, FolderOpen, AlertCircle,
  MoreVertical, Edit2, Globe, Lock, CheckCircle
} from 'lucide-react';
import { supabase } from '@/lib/supabase';

interface Dataset {
  id: string;
  name: string;
  description: string | null;
  table_schema: {
    columns: string[];
    rows: any[];
    originalName: string;
    fileType: string;
  };
  row_count: number;
  created_at: string;
  updated_at: string;
  created_by: string;
  is_public: boolean;
}

interface Relationship {
  id: string;
  source_dataset_id: string;
  target_dataset_id: string;
  source_column: string;
  target_column: string;
  relationship_type: string;
  confidence_score: number;
}

interface MyDatasetsProps {
  onLoadDataset: (dataset: Dataset, relationships: Relationship[]) => void;
  currentUserId?: string;
}

export const MyDatasets: React.FC<MyDatasetsProps> = ({ onLoadDataset, currentUserId = 'anonymous' }) => {
  const [datasets, setDatasets] = useState<Dataset[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDataset, setSelectedDataset] = useState<string | null>(null);
  const [loadingDataset, setLoadingDataset] = useState<string | null>(null);
  const [deletingDataset, setDeletingDataset] = useState<string | null>(null);
  const [editingDataset, setEditingDataset] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ name: '', description: '' });

  const fetchDatasets = async () => {
    setLoading(true);
    setError(null);
    
    try {
      const { data, error } = await supabase.functions.invoke('manage-datasets', {
        body: { 
          action: 'get_datasets',
          data: { created_by: currentUserId }
        }
      });

      if (error) throw error;
      if (data.error) throw new Error(data.error);
      
      setDatasets(data.datasets || []);
    } catch (err: any) {
      setError(err.message || 'Error al cargar datasets');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDatasets();
  }, [currentUserId]);

  const handleLoadDataset = async (dataset: Dataset) => {
    setLoadingDataset(dataset.id);
    
    try {
      const { data, error } = await supabase.functions.invoke('manage-datasets', {
        body: {
          action: 'get_dataset_with_relationships',
          data: { dataset_id: dataset.id }
        }
      });

      if (error) throw error;
      if (data.error) throw new Error(data.error);
      
      onLoadDataset(data.dataset, data.relationships || []);
    } catch (err: any) {
      setError(err.message || 'Error al cargar dataset');
    } finally {
      setLoadingDataset(null);
    }
  };

  const handleDeleteDataset = async (datasetId: string) => {
    if (!confirm('¿Estás seguro de que deseas eliminar este dataset? Esta acción no se puede deshacer.')) {
      return;
    }

    setDeletingDataset(datasetId);
    
    try {
      const { data, error } = await supabase.functions.invoke('manage-datasets', {
        body: {
          action: 'delete_dataset',
          data: { dataset_id: datasetId }
        }
      });

      if (error) throw error;
      if (data.error) throw new Error(data.error);
      
      setDatasets(datasets.filter(d => d.id !== datasetId));
    } catch (err: any) {
      setError(err.message || 'Error al eliminar dataset');
    } finally {
      setDeletingDataset(null);
    }
  };

  const handleUpdateDataset = async (datasetId: string) => {
    try {
      const { data, error } = await supabase.functions.invoke('manage-datasets', {
        body: {
          action: 'update_dataset',
          data: { 
            dataset_id: datasetId,
            name: editForm.name,
            description: editForm.description
          }
        }
      });

      if (error) throw error;
      if (data.error) throw new Error(data.error);
      
      setDatasets(datasets.map(d => d.id === datasetId ? data.dataset : d));
      setEditingDataset(null);
    } catch (err: any) {
      setError(err.message || 'Error al actualizar dataset');
    }
  };

  const startEditing = (dataset: Dataset) => {
    setEditingDataset(dataset.id);
    setEditForm({ name: dataset.name, description: dataset.description || '' });
  };

  const filteredDatasets = datasets.filter(d =>
    d.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (d.description && d.description.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('es-ES', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
        <Loader2 className="w-12 h-12 text-indigo-500 animate-spin mx-auto mb-4" />
        <p className="text-slate-600">Cargando datasets...</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      <div className="bg-gradient-to-r from-teal-600 to-cyan-600 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-white/20 flex items-center justify-center">
              <FolderOpen className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="font-semibold text-white">Mis Datasets</h3>
              <p className="text-teal-100 text-sm">{datasets.length} tablas guardadas</p>
            </div>
          </div>
          <button
            onClick={fetchDatasets}
            className="px-4 py-2 bg-white/20 hover:bg-white/30 text-white rounded-lg transition-colors flex items-center gap-2"
          >
            <RefreshCw className="w-4 h-4" />
            Actualizar
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="p-4 border-b border-slate-200">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Buscar datasets..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
          />
        </div>
      </div>

      {error && (
        <div className="mx-4 mt-4 p-4 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2 text-red-700">
          <AlertCircle className="w-5 h-5" />
          {error}
          <button onClick={() => setError(null)} className="ml-auto text-red-500 hover:text-red-700">
            ×
          </button>
        </div>
      )}

      {/* Dataset List */}
      <div className="divide-y divide-slate-100 max-h-[500px] overflow-y-auto">
        {filteredDatasets.length > 0 ? (
          filteredDatasets.map((dataset) => (
            <div key={dataset.id} className="p-4 hover:bg-slate-50 transition-colors">
              {editingDataset === dataset.id ? (
                <div className="space-y-3">
                  <input
                    type="text"
                    value={editForm.name}
                    onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                    placeholder="Nombre del dataset"
                  />
                  <textarea
                    value={editForm.description}
                    onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 resize-none"
                    placeholder="Descripción (opcional)"
                    rows={2}
                  />
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleUpdateDataset(dataset.id)}
                      className="px-4 py-2 bg-teal-600 text-white rounded-lg hover:bg-teal-700 transition-colors flex items-center gap-2"
                    >
                      <CheckCircle className="w-4 h-4" />
                      Guardar
                    </button>
                    <button
                      onClick={() => setEditingDataset(null)}
                      className="px-4 py-2 border border-slate-200 text-slate-600 rounded-lg hover:bg-slate-100 transition-colors"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-teal-100 to-cyan-100 flex items-center justify-center">
                      <Database className="w-6 h-6 text-teal-600" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-semibold text-slate-800">{dataset.name}</h4>
                        {dataset.is_public ? (
                          <span className="flex items-center gap-1 px-2 py-0.5 bg-emerald-100 text-emerald-700 rounded-full text-xs">
                            <Globe className="w-3 h-3" /> Público
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 px-2 py-0.5 bg-slate-100 text-slate-600 rounded-full text-xs">
                            <Lock className="w-3 h-3" /> Privado
                          </span>
                        )}
                      </div>
                      {dataset.description && (
                        <p className="text-sm text-slate-500 mt-1">{dataset.description}</p>
                      )}
                      <div className="flex items-center gap-4 mt-2 text-xs text-slate-400">
                        <span className="flex items-center gap-1">
                          <Columns className="w-3 h-3" />
                          {dataset.table_schema?.columns?.length || 0} columnas
                        </span>
                        <span className="flex items-center gap-1">
                          <Database className="w-3 h-3" />
                          {dataset.row_count} filas
                        </span>
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {formatDate(dataset.created_at)}
                        </span>
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleLoadDataset(dataset)}
                      disabled={loadingDataset === dataset.id}
                      className="px-4 py-2 bg-teal-100 text-teal-700 rounded-lg hover:bg-teal-200 transition-colors flex items-center gap-2 disabled:opacity-50"
                    >
                      {loadingDataset === dataset.id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Download className="w-4 h-4" />
                      )}
                      Cargar
                    </button>
                    <button
                      onClick={() => startEditing(dataset)}
                      className="p-2 text-slate-500 hover:bg-slate-100 rounded-lg transition-colors"
                      title="Editar"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDeleteDataset(dataset.id)}
                      disabled={deletingDataset === dataset.id}
                      className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50"
                      title="Eliminar"
                    >
                      {deletingDataset === dataset.id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Trash2 className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))
        ) : (
          <div className="p-12 text-center">
            <FolderOpen className="w-12 h-12 text-slate-300 mx-auto mb-4" />
            <p className="text-slate-600 font-medium">
              {searchTerm ? 'No se encontraron datasets' : 'No tienes datasets guardados'}
            </p>
            <p className="text-slate-400 text-sm mt-1">
              {searchTerm ? 'Intenta con otros términos de búsqueda' : 'Sube tablas y guárdalas para verlas aquí'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default MyDatasets;
