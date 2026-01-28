import React, { useState } from 'react';
import { 
  Database, Link2, Code2, Shield, Search, Download, 
  Menu, X, ChevronDown, Sparkles, Layers, GitBranch,
  ArrowRight, Zap, Table, FileCode, Users, Save, FolderOpen,
  CheckCircle, Loader2, AlertCircle
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import FileUploader from './ui/FileUploader';
import TablePreview from './ui/TablePreview';
import RelationshipFinder from './ui/RelationshipFinder';
import RelationshipsViewer from './ui/RelationshipsViewer';
import CodeGenerator from './ui/CodeGenerator';
import PermissionManager from './ui/PermissionManager';
import QueryBuilder from './ui/QueryBuilder';
import SearchDashboard from './ui/SearchDashboard';
import ExportPanel from './ui/ExportPanel';
import MyDatasets from './ui/MyDatasets';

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

interface SavedDataset {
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

interface SavedRelationship {
  id: string;
  source_dataset_id: string;
  target_dataset_id: string;
  source_column: string;
  target_column: string;
  relationship_type: string;
  confidence_score: number;
}

type ActiveSection = 'upload' | 'datasets' | 'relationships' | 'search' | 'query' | 'code' | 'permissions' | 'export';

const AppLayout: React.FC = () => {
  const [table1, setTable1] = useState<UploadedFile | null>(null);
  const [table2, setTable2] = useState<UploadedFile | null>(null);
  const [relationships, setRelationships] = useState<Relationship[]>([]);
  const [activeSection, setActiveSection] = useState<ActiveSection>('upload');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  
  // Save modal state
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [saveTarget, setSaveTarget] = useState<1 | 2 | 'both'>(1);
  const [saveName1, setSaveName1] = useState('');
  const [saveName2, setSaveName2] = useState('');
  const [saveDesc1, setSaveDesc1] = useState('');
  const [saveDesc2, setSaveDesc2] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);
  
  // Dataset IDs for relationship saving
  const [savedDatasetId1, setSavedDatasetId1] = useState<string | null>(null);
  const [savedDatasetId2, setSavedDatasetId2] = useState<string | null>(null);

  const handleFileUpload = (file: UploadedFile, tableIndex: 1 | 2) => {
    if (tableIndex === 1) {
      setTable1(file);
      setSaveName1(file.name.replace(/\.(csv|sql)$/i, ''));
      setSavedDatasetId1(null);
    } else {
      setTable2(file);
      setSaveName2(file.name.replace(/\.(csv|sql)$/i, ''));
      setSavedDatasetId2(null);
    }
  };

  const handleRelationshipsFound = (found: Relationship[]) => {
    setRelationships(found);
  };

  const openSaveModal = (target: 1 | 2 | 'both') => {
    setSaveTarget(target);
    setSaveError(null);
    setSaveSuccess(false);
    setShowSaveModal(true);
  };

  const handleSaveDataset = async () => {
    setSaving(true);
    setSaveError(null);
    setSaveSuccess(false);

    try {
      const datasetsToSave: { file: UploadedFile; name: string; desc: string; index: 1 | 2 }[] = [];
      
      if ((saveTarget === 1 || saveTarget === 'both') && table1) {
        datasetsToSave.push({ file: table1, name: saveName1, desc: saveDesc1, index: 1 });
      }
      if ((saveTarget === 2 || saveTarget === 'both') && table2) {
        datasetsToSave.push({ file: table2, name: saveName2, desc: saveDesc2, index: 2 });
      }

      const savedIds: { index: 1 | 2; id: string }[] = [];

      for (const ds of datasetsToSave) {
        const { data, error } = await supabase.functions.invoke('manage-datasets', {
          body: {
            action: 'save_dataset',
            data: {
              name: ds.name || ds.file.name,
              description: ds.desc || null,
              table_schema: {
                columns: ds.file.columns,
                rows: ds.file.rows,
                originalName: ds.file.name,
                fileType: ds.file.type
              },
              row_count: ds.file.rows.length,
              created_by: 'anonymous',
              is_public: false
            }
          }
        });

        if (error) throw error;
        if (data.error) throw new Error(data.error);
        
        savedIds.push({ index: ds.index, id: data.dataset.id });
      }

      // Update saved dataset IDs
      for (const saved of savedIds) {
        if (saved.index === 1) setSavedDatasetId1(saved.id);
        if (saved.index === 2) setSavedDatasetId2(saved.id);
      }

      // If both tables are saved and we have relationships, save them too
      const id1 = savedIds.find(s => s.index === 1)?.id || savedDatasetId1;
      const id2 = savedIds.find(s => s.index === 2)?.id || savedDatasetId2;

      if (id1 && id2 && relationships.length > 0) {
        const relationshipsToSave = relationships.map(rel => ({
          source_dataset_id: id1,
          target_dataset_id: id2,
          source_column: rel.sourceColumn,
          target_column: rel.targetColumn,
          relationship_type: rel.type,
          confidence_score: rel.confidence
        }));

        const { data: relData, error: relError } = await supabase.functions.invoke('manage-datasets', {
          body: {
            action: 'save_relationships',
            data: { relationships: relationshipsToSave }
          }
        });

        if (relError) throw relError;
        if (relData.error) throw new Error(relData.error);
      }

      setSaveSuccess(true);
      setTimeout(() => {
        setShowSaveModal(false);
        setSaveSuccess(false);
      }, 2000);
    } catch (err: any) {
      setSaveError(err.message || 'Error al guardar');
    } finally {
      setSaving(false);
    }
  };

  const handleLoadDataset = (dataset: SavedDataset, savedRelationships: SavedRelationship[]) => {
    const loadedFile: UploadedFile = {
      name: dataset.table_schema.originalName || dataset.name,
      type: (dataset.table_schema.fileType as 'csv' | 'sql') || 'csv',
      content: '',
      columns: dataset.table_schema.columns,
      rows: dataset.table_schema.rows,
      size: 0
    };

    // Load into table1 if empty, otherwise table2
    if (!table1) {
      setTable1(loadedFile);
      setSavedDatasetId1(dataset.id);
      setSaveName1(dataset.name);
      setSaveDesc1(dataset.description || '');
    } else {
      setTable2(loadedFile);
      setSavedDatasetId2(dataset.id);
      setSaveName2(dataset.name);
      setSaveDesc2(dataset.description || '');
    }

    // Convert saved relationships to local format
    if (savedRelationships.length > 0) {
      const loadedRelationships: Relationship[] = savedRelationships.map(r => ({
        sourceColumn: r.source_column,
        targetColumn: r.target_column,
        confidence: r.confidence_score,
        type: r.relationship_type as 'exact' | 'similar' | 'potential',
        joinType: 'one-to-many' as const
      }));
      setRelationships(loadedRelationships);
    }

    setActiveSection('upload');
  };

  const navItems = [
    { id: 'upload' as const, label: 'Subir Tablas', icon: <Database className="w-4 h-4" /> },
    { id: 'datasets' as const, label: 'Mis Datasets', icon: <FolderOpen className="w-4 h-4" /> },
    { id: 'relationships' as const, label: 'Relaciones', icon: <Link2 className="w-4 h-4" /> },
    { id: 'search' as const, label: 'Búsqueda', icon: <Search className="w-4 h-4" /> },
    { id: 'query' as const, label: 'SQL Builder', icon: <Table className="w-4 h-4" /> },
    { id: 'code' as const, label: 'Código', icon: <Code2 className="w-4 h-4" /> },
    { id: 'permissions' as const, label: 'Permisos', icon: <Shield className="w-4 h-4" /> },
    { id: 'export' as const, label: 'Exportar', icon: <Download className="w-4 h-4" /> },
  ];

  const stats = [
    { label: 'Tablas', value: (table1 ? 1 : 0) + (table2 ? 1 : 0), color: 'text-blue-600' },
    { label: 'Columnas', value: (table1?.columns.length || 0) + (table2?.columns.length || 0), color: 'text-purple-600' },
    { label: 'Relaciones', value: relationships.length, color: 'text-emerald-600' },
    { label: 'Confianza Promedio', value: relationships.length > 0 ? Math.round(relationships.reduce((a, b) => a + b.confidence, 0) / relationships.length) + '%' : '0%', color: 'text-amber-600' },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-100">
      {/* Header */}
      <header className="bg-white/80 backdrop-blur-lg border-b border-slate-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-600 to-purple-600 flex items-center justify-center shadow-lg shadow-indigo-500/30">
                <GitBranch className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">
                  DataRelate
                </h1>
                <p className="text-xs text-slate-500 hidden sm:block">Análisis de Relaciones SQL</p>
              </div>
            </div>

            {/* Desktop Navigation */}
            <nav className="hidden lg:flex items-center gap-1">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => setActiveSection(item.id)}
                  className={`px-4 py-2 rounded-lg flex items-center gap-2 text-sm font-medium transition-all ${
                    activeSection === item.id
                      ? 'bg-indigo-100 text-indigo-700'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {item.icon}
                  {item.label}
                </button>
              ))}
            </nav>

            {/* Mobile Menu Button */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 rounded-lg hover:bg-slate-100 transition-colors"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-slate-200 bg-white">
            <nav className="p-4 grid grid-cols-2 gap-2">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveSection(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`px-4 py-3 rounded-lg flex items-center gap-2 text-sm font-medium transition-all ${
                    activeSection === item.id
                      ? 'bg-indigo-100 text-indigo-700'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {item.icon}
                  {item.label}
                </button>
              ))}
            </nav>
          </div>
        )}
      </header>

      {/* Hero Section - Only show on upload section when no tables */}
      {activeSection === 'upload' && !table1 && !table2 && (
        <section className="relative overflow-hidden bg-gradient-to-br from-indigo-600 via-purple-600 to-indigo-700 text-white">
          <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxnIGZpbGw9IiNmZmYiIGZpbGwtb3BhY2l0eT0iMC4xIj48cGF0aCBkPSJNMzYgMzRoLTJ2LTRoMnY0em0wLThoLTJ2LTRoMnY0em0tOCA4aC0ydi00aDJ2NHptMC04aC0ydi00aDJ2NHoiLz48L2c+PC9nPjwvc3ZnPg==')] opacity-30" />
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-24 relative">
            <div className="text-center max-w-3xl mx-auto">
              <div className="inline-flex items-center gap-2 px-4 py-2 bg-white/10 rounded-full text-sm mb-6">
                <Sparkles className="w-4 h-4" />
                Análisis Inteligente de Datos
              </div>
              <h2 className="text-4xl md:text-5xl font-bold mb-6">
                Descubre Relaciones Ocultas en tus Datos
              </h2>
              <p className="text-xl text-indigo-100 mb-8">
                Sube dos tablas SQL o CSV y encuentra automáticamente las columnas relacionadas. 
                Genera código Python y R listo para usar.
              </p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                <button
                  onClick={() => document.getElementById('upload-section')?.scrollIntoView({ behavior: 'smooth' })}
                  className="px-8 py-3 bg-white text-indigo-600 rounded-xl font-semibold hover:bg-indigo-50 transition-colors flex items-center gap-2 shadow-lg"
                >
                  Comenzar Ahora
                  <ArrowRight className="w-5 h-5" />
                </button>
                <button
                  onClick={() => setActiveSection('datasets')}
                  className="px-8 py-3 bg-white/10 text-white rounded-xl font-semibold hover:bg-white/20 transition-colors flex items-center gap-2"
                >
                  <FolderOpen className="w-5 h-5" />
                  Mis Datasets
                </button>
              </div>
            </div>

            {/* Feature Cards */}
            <div className="grid md:grid-cols-3 gap-6 mt-16">
              {[
                { icon: <Link2 className="w-6 h-6" />, title: 'Detección Automática', desc: 'Encuentra relaciones por similitud de nombres y tipos de datos' },
                { icon: <Code2 className="w-6 h-6" />, title: 'Código Generado', desc: 'Exporta scripts en Python (pandas) y R (dplyr) listos para ejecutar' },
                { icon: <Save className="w-6 h-6" />, title: 'Guarda tus Datasets', desc: 'Persiste tus tablas y relaciones en la base de datos' },
              ].map((feature, i) => (
                <div key={i} className="bg-white/10 backdrop-blur-sm rounded-2xl p-6 hover:bg-white/20 transition-colors">
                  <div className="w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center mb-4">
                    {feature.icon}
                  </div>
                  <h3 className="text-lg font-semibold mb-2">{feature.title}</h3>
                  <p className="text-indigo-100">{feature.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Stats Bar */}
      {(table1 || table2) && (
        <div className="bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {stats.map((stat, i) => (
                <div key={i} className="text-center">
                  <p className={`text-2xl font-bold ${stat.color}`}>{stat.value}</p>
                  <p className="text-sm text-slate-500">{stat.label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Upload Section */}
        {activeSection === 'upload' && (
          <div id="upload-section" className="space-y-8">
            <div className="text-center mb-8">
              <h2 className="text-2xl font-bold text-slate-800 mb-2">Sube tus Tablas</h2>
              <p className="text-slate-600">Arrastra archivos CSV o SQL para comenzar el análisis</p>
            </div>

            <div className="grid md:grid-cols-2 gap-8">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center text-blue-600 font-bold">1</div>
                    <h3 className="font-semibold text-slate-700">Primera Tabla</h3>
                  </div>
                  {table1 && (
                    <button
                      onClick={() => openSaveModal(1)}
                      className="px-3 py-1.5 bg-emerald-100 text-emerald-700 rounded-lg text-sm font-medium hover:bg-emerald-200 transition-colors flex items-center gap-1"
                    >
                      <Save className="w-4 h-4" />
                      Guardar
                    </button>
                  )}
                </div>
                <FileUploader onFileUpload={handleFileUpload} tableIndex={1} uploadedFile={table1} />
                {table1 && (
                  <div className="mt-4">
                    <TablePreview name={table1.name} columns={table1.columns} rows={table1.rows} tableIndex={1} />
                  </div>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-purple-100 flex items-center justify-center text-purple-600 font-bold">2</div>
                    <h3 className="font-semibold text-slate-700">Segunda Tabla</h3>
                  </div>
                  {table2 && (
                    <button
                      onClick={() => openSaveModal(2)}
                      className="px-3 py-1.5 bg-emerald-100 text-emerald-700 rounded-lg text-sm font-medium hover:bg-emerald-200 transition-colors flex items-center gap-1"
                    >
                      <Save className="w-4 h-4" />
                      Guardar
                    </button>
                  )}
                </div>
                <FileUploader onFileUpload={handleFileUpload} tableIndex={2} uploadedFile={table2} />
                {table2 && (
                  <div className="mt-4">
                    <TablePreview name={table2.name} columns={table2.columns} rows={table2.rows} tableIndex={2} />
                  </div>
                )}
              </div>
            </div>

            {table1 && table2 && (
              <div className="flex flex-col sm:flex-row justify-center gap-4">
                <button
                  onClick={() => setActiveSection('relationships')}
                  className="px-6 py-3 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-xl font-semibold hover:from-indigo-700 hover:to-purple-700 transition-all shadow-lg shadow-indigo-500/30 flex items-center justify-center gap-2"
                >
                  <Zap className="w-5 h-5" />
                  Analizar Relaciones
                  <ArrowRight className="w-5 h-5" />
                </button>
                <button
                  onClick={() => openSaveModal('both')}
                  className="px-6 py-3 bg-emerald-600 text-white rounded-xl font-semibold hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-500/30 flex items-center justify-center gap-2"
                >
                  <Save className="w-5 h-5" />
                  Guardar Ambas Tablas
                </button>
              </div>
            )}
          </div>
        )}

        {/* My Datasets Section */}
        {activeSection === 'datasets' && (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold text-slate-800">Mis Datasets</h2>
              <p className="text-slate-600">Gestiona tus tablas guardadas y sus relaciones</p>
            </div>
            <MyDatasets onLoadDataset={handleLoadDataset} />
          </div>
        )}

        {/* Relationships Section */}
        {activeSection === 'relationships' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-bold text-slate-800">Análisis de Relaciones</h2>
                <p className="text-slate-600">Columnas relacionadas detectadas automáticamente</p>
              </div>
              {relationships.length > 0 && savedDatasetId1 && savedDatasetId2 && (
                <button
                  onClick={async () => {
                    const relationshipsToSave = relationships.map(rel => ({
                      source_dataset_id: savedDatasetId1,
                      target_dataset_id: savedDatasetId2,
                      source_column: rel.sourceColumn,
                      target_column: rel.targetColumn,
                      relationship_type: rel.type,
                      confidence_score: rel.confidence
                    }));

                    try {
                      await supabase.functions.invoke('manage-datasets', {
                        body: {
                          action: 'save_relationships',
                          data: { relationships: relationshipsToSave }
                        }
                      });
                      alert('Relaciones guardadas exitosamente');
                    } catch (err) {
                      alert('Error al guardar relaciones');
                    }
                  }}
                  className="px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors flex items-center gap-2"
                >
                  <Save className="w-4 h-4" />
                  Guardar Relaciones
                </button>
              )}
            </div>
            <RelationshipFinder table1={table1} table2={table2} onRelationshipsFound={handleRelationshipsFound} />
          </div>
        )}

        {/* Search Section */}
        {activeSection === 'search' && (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold text-slate-800">Panel de Búsqueda</h2>
              <p className="text-slate-600">Busca y filtra columnas por nombre, tipo o relación</p>
            </div>
            <SearchDashboard table1={table1} table2={table2} relationships={relationships} />
          </div>
        )}

        {/* Query Builder Section */}
        {activeSection === 'query' && (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold text-slate-800">Constructor SQL</h2>
              <p className="text-slate-600">Crea tablas e inserta datos con consultas SQL</p>
            </div>
            <QueryBuilder table1={table1} table2={table2} />
          </div>
        )}

        {/* Code Generator Section */}
        {activeSection === 'code' && (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold text-slate-800">Generador de Código</h2>
              <p className="text-slate-600">Scripts Python y R listos para ejecutar</p>
            </div>
            <CodeGenerator table1={table1} table2={table2} relationships={relationships} />
          </div>
        )}

        {/* Permissions Section */}
        {activeSection === 'permissions' && (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold text-slate-800">Gestión de Permisos</h2>
              <p className="text-slate-600">Controla el acceso a creación de tablas e inserción de datos</p>
            </div>
            <PermissionManager />
          </div>
        )}

        {/* Export Section */}
        {activeSection === 'export' && (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold text-slate-800">Exportar Datos</h2>
              <p className="text-slate-600">Descarga en múltiples formatos incluyendo Jupyter y R Markdown</p>
            </div>
            <ExportPanel table1={table1} table2={table2} relationships={relationships} />
          </div>
        )}
      </main>

      {/* Save Modal */}
      {showSaveModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-lg shadow-2xl">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center">
                  <Save className="w-5 h-5 text-emerald-600" />
                </div>
                <h3 className="text-lg font-semibold text-slate-800">
                  Guardar {saveTarget === 'both' ? 'Datasets' : 'Dataset'}
                </h3>
              </div>
              <button
                onClick={() => setShowSaveModal(false)}
                className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
              >
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>

            {saveSuccess ? (
              <div className="text-center py-8">
                <div className="w-16 h-16 rounded-full bg-emerald-100 flex items-center justify-center mx-auto mb-4">
                  <CheckCircle className="w-8 h-8 text-emerald-600" />
                </div>
                <p className="text-lg font-semibold text-slate-800">¡Guardado exitosamente!</p>
                <p className="text-slate-500 mt-1">Tus datasets están disponibles en "Mis Datasets"</p>
              </div>
            ) : (
              <div className="space-y-6">
                {(saveTarget === 1 || saveTarget === 'both') && table1 && (
                  <div className="p-4 bg-blue-50 rounded-xl border border-blue-200">
                    <div className="flex items-center gap-2 mb-3">
                      <Database className="w-5 h-5 text-blue-600" />
                      <span className="font-medium text-blue-800">Tabla 1: {table1.name}</span>
                    </div>
                    <div className="space-y-3">
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Nombre</label>
                        <input
                          type="text"
                          value={saveName1}
                          onChange={(e) => setSaveName1(e.target.value)}
                          className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                          placeholder="Nombre del dataset"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Descripción (opcional)</label>
                        <textarea
                          value={saveDesc1}
                          onChange={(e) => setSaveDesc1(e.target.value)}
                          className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 resize-none"
                          placeholder="Describe tu dataset..."
                          rows={2}
                        />
                      </div>
                    </div>
                  </div>
                )}

                {(saveTarget === 2 || saveTarget === 'both') && table2 && (
                  <div className="p-4 bg-purple-50 rounded-xl border border-purple-200">
                    <div className="flex items-center gap-2 mb-3">
                      <Database className="w-5 h-5 text-purple-600" />
                      <span className="font-medium text-purple-800">Tabla 2: {table2.name}</span>
                    </div>
                    <div className="space-y-3">
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Nombre</label>
                        <input
                          type="text"
                          value={saveName2}
                          onChange={(e) => setSaveName2(e.target.value)}
                          className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500"
                          placeholder="Nombre del dataset"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Descripción (opcional)</label>
                        <textarea
                          value={saveDesc2}
                          onChange={(e) => setSaveDesc2(e.target.value)}
                          className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 resize-none"
                          placeholder="Describe tu dataset..."
                          rows={2}
                        />
                      </div>
                    </div>
                  </div>
                )}

                {saveTarget === 'both' && relationships.length > 0 && (
                  <div className="p-4 bg-emerald-50 rounded-xl border border-emerald-200">
                    <div className="flex items-center gap-2">
                      <Link2 className="w-5 h-5 text-emerald-600" />
                      <span className="font-medium text-emerald-800">
                        {relationships.length} relaciones serán guardadas
                      </span>
                    </div>
                  </div>
                )}

                {saveError && (
                  <div className="flex items-center gap-2 text-red-600 text-sm p-3 bg-red-50 rounded-lg">
                    <AlertCircle className="w-4 h-4" />
                    {saveError}
                  </div>
                )}

                <div className="flex gap-3">
                  <button
                    onClick={() => setShowSaveModal(false)}
                    className="flex-1 px-4 py-2 border border-slate-200 text-slate-600 rounded-lg hover:bg-slate-50 transition-colors"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={handleSaveDataset}
                    disabled={saving}
                    className="flex-1 px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {saving ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Save className="w-4 h-4" />
                    )}
                    Guardar
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="bg-slate-900 text-white mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid md:grid-cols-4 gap-8">
            <div className="col-span-2">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center">
                  <GitBranch className="w-5 h-5 text-white" />
                </div>
                <span className="text-xl font-bold">DataRelate</span>
              </div>
              <p className="text-slate-400 mb-4 max-w-md">
                Plataforma de análisis de relaciones de datos. Detecta conexiones entre tablas SQL 
                y genera código Python y R automáticamente.
              </p>
              <div className="flex items-center gap-4">
                <span className="px-3 py-1 bg-emerald-500/20 text-emerald-400 rounded-full text-sm">
                  v1.0.0
                </span>
                <span className="text-slate-500 text-sm">
                  {new Date().toLocaleDateString('es-ES', { year: 'numeric', month: 'long' })}
                </span>
              </div>
            </div>

            <div>
              <h4 className="font-semibold mb-4">Funcionalidades</h4>
              <ul className="space-y-2 text-slate-400">
                <li className="flex items-center gap-2 hover:text-white cursor-pointer transition-colors">
                  <Database className="w-4 h-4" /> Subir Tablas
                </li>
                <li className="flex items-center gap-2 hover:text-white cursor-pointer transition-colors">
                  <FolderOpen className="w-4 h-4" /> Mis Datasets
                </li>
                <li className="flex items-center gap-2 hover:text-white cursor-pointer transition-colors">
                  <Link2 className="w-4 h-4" /> Detectar Relaciones
                </li>
                <li className="flex items-center gap-2 hover:text-white cursor-pointer transition-colors">
                  <Code2 className="w-4 h-4" /> Generar Código
                </li>
              </ul>
            </div>

            <div>
              <h4 className="font-semibold mb-4">Formatos Soportados</h4>
              <ul className="space-y-2 text-slate-400">
                <li className="flex items-center gap-2">
                  <FileCode className="w-4 h-4" /> CSV / SQL
                </li>
                <li className="flex items-center gap-2">
                  <FileCode className="w-4 h-4" /> Python (pandas)
                </li>
                <li className="flex items-center gap-2">
                  <FileCode className="w-4 h-4" /> R (dplyr)
                </li>
                <li className="flex items-center gap-2">
                  <FileCode className="w-4 h-4" /> Jupyter / R Markdown
                </li>
              </ul>
            </div>
          </div>

          <div className="border-t border-slate-800 mt-8 pt-8 flex flex-col md:flex-row items-center justify-between gap-4">
            <p className="text-slate-500 text-sm">
              © {new Date().getFullYear()} DataRelate. Todos los derechos reservados.
            </p>
            <div className="flex items-center gap-6 text-slate-400 text-sm">
              <button className="hover:text-white transition-colors">Términos</button>
              <button className="hover:text-white transition-colors">Privacidad</button>
              <button className="hover:text-white transition-colors">Documentación</button>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default AppLayout;
