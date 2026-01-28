import React, { useState, useCallback } from 'react';
import { Upload, FileText, Table, CheckCircle, AlertCircle, X, Loader2 } from 'lucide-react';
import { apiClient } from '@/lib/api';

interface UploadedFile {
  name: string;
  type: 'csv' | 'sql' | 'excel' | 'json' | 'xml' | 'parquet' | 'text';
  content: string;
  columns: string[];
  rows: any[];
  size: number;
  datasetId?: number;
  tableName?: string;
}

interface FileUploaderProps {
  onFileUpload: (file: UploadedFile, tableIndex: 1 | 2) => void;
  tableIndex: 1 | 2;
  uploadedFile?: UploadedFile | null;
}

export const FileUploader: React.FC<FileUploaderProps> = ({ onFileUpload, tableIndex, uploadedFile }) => {
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const handleFile = useCallback(async (file: File) => {
    setError(null);
    setIsProcessing(true);
    
    try {
      console.log(`[Tabla ${tableIndex}] Subiendo archivo:`, file.name, file.size, 'bytes');
      
      // Crear FormData
      const formData = new FormData();
      formData.append('file', file);
      
      // Usar ruta relativa para evitar problemas de CORS
      const apiUrl = '/api';
      console.log(`[Tabla ${tableIndex}] URL API:`, apiUrl);
      
      const uploadResponse = await fetch(`${apiUrl}/upload`, {
        method: 'POST',
        body: formData,
      });

      console.log(`[Tabla ${tableIndex}] Respuesta upload:`, uploadResponse.status, uploadResponse.statusText);
      
      const contentType = uploadResponse.headers.get('content-type');
      let uploadResult;
      
      if (contentType?.includes('application/json')) {
        uploadResult = await uploadResponse.json();
      } else {
        const text = await uploadResponse.text();
        throw new Error(`Respuesta inválida del servidor: ${text.substring(0, 100)}`);
      }
      
      if (!uploadResponse.ok) {
        throw new Error(uploadResult.error || `Error ${uploadResponse.status}: ${uploadResponse.statusText}`);
      }
      
      console.log(`[Tabla ${tableIndex}] Resultado upload:`, uploadResult);
      
      if (!uploadResult.success) {
        throw new Error(uploadResult.error || 'Error desconocido al subir archivo');
      }
      
      const datasetId = uploadResult.data.dataset_id;
      console.log(`[Tabla ${tableIndex}] Dataset ID:`, datasetId);
      
      // Obtener detalles del dataset
      const detailsResponse = await fetch(`${apiUrl}/datasets/${datasetId}`);
      
      if (!detailsResponse.ok) {
        throw new Error('Error al obtener detalles del dataset');
      }
      
      const detailsResult = await detailsResponse.json();
      console.log(`[Tabla ${tableIndex}] Detalles dataset:`, detailsResult);
      
      if (!detailsResult.success) {
        throw new Error(detailsResult.error || 'Error al obtener detalles');
      }
      
      const dataset = detailsResult.dataset;
      
      // Crear objeto UploadedFile
      const uploadedFile: UploadedFile = {
        name: dataset.original_filename,
        type: dataset.file_type as any,
        content: '',
        columns: dataset.columns?.map((c: any) => c.name) || [],
        rows: dataset.sample_data || [],
        size: file.size,
        datasetId: dataset.id,
        tableName: dataset.table_name
      };
      
      console.log(`[Tabla ${tableIndex}] Archivo procesado exitosamente:`, {
        columnas: uploadedFile.columns.length,
        filas: uploadedFile.rows.length,
        tabla: uploadedFile.tableName
      });
      
      onFileUpload(uploadedFile, tableIndex);
      setIsProcessing(false);
    } catch (err: any) {
      console.error(`[Tabla ${tableIndex}] Error:`, err);
      setError(err.message || 'Error al procesar el archivo');
      setIsProcessing(false);
    }
  }, [onFileUpload, tableIndex]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }, [handleFile]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback(() => {
    setIsDragging(false);
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  };

  return (
    <div className="w-full">
      <div
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        className={`relative border-2 border-dashed rounded-xl p-8 transition-all duration-300 ${
          isDragging
            ? 'border-blue-500 bg-blue-50/50 scale-[1.02]'
            : uploadedFile
            ? 'border-emerald-400 bg-emerald-50/30'
            : 'border-slate-300 hover:border-blue-400 hover:bg-slate-50'
        }`}
      >
        <input
          type="file"
          accept=".csv,.sql"
          onChange={handleInputChange}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        />
        
        <div className="flex flex-col items-center justify-center space-y-4">
          {isProcessing ? (
            <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-500 border-t-transparent" />
          ) : uploadedFile ? (
            <>
              <div className="w-16 h-16 rounded-full bg-emerald-100 flex items-center justify-center">
                <CheckCircle className="w-8 h-8 text-emerald-600" />
              </div>
              <div className="text-center">
                <p className="font-semibold text-slate-800">{uploadedFile.name}</p>
                <p className="text-sm text-slate-500">
                  {uploadedFile.columns.length} columnas detectadas
                </p>
                <div className="mt-2 flex flex-wrap gap-1 justify-center max-w-xs">
                  {uploadedFile.columns.slice(0, 5).map((col, i) => (
                    <span key={i} className="px-2 py-0.5 bg-blue-100 text-blue-700 text-xs rounded-full">
                      {col}
                    </span>
                  ))}
                  {uploadedFile.columns.length > 5 && (
                    <span className="px-2 py-0.5 bg-slate-100 text-slate-600 text-xs rounded-full">
                      +{uploadedFile.columns.length - 5} más
                    </span>
                  )}
                </div>
              </div>
            </>
          ) : (
            <>
              <div className={`w-16 h-16 rounded-full flex items-center justify-center transition-colors ${
                isProcessing ? 'bg-blue-100' : isDragging ? 'bg-blue-100' : 'bg-slate-100'
              }`}>
                {isProcessing ? (
                  <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
                ) : (
                  <Upload className={`w-8 h-8 ${isDragging ? 'text-blue-600' : 'text-slate-400'}`} />
                )}
              </div>
              <div className="text-center">
                <p className="font-medium text-slate-700">
                  {isProcessing ? 'Subiendo archivo...' : 'Arrastra tu archivo aquí'}
                </p>
                <p className="text-sm text-slate-500 mt-1">
                  {isProcessing ? 'Procesando y detectando estructura' : 'o haz clic para seleccionar'}
                </p>
                {!isProcessing && (
                  <div className="flex items-center justify-center gap-3 mt-3 flex-wrap">
                    <span className="flex items-center gap-1 text-xs text-slate-400">
                      <FileText className="w-4 h-4" /> CSV
                    </span>
                    <span className="flex items-center gap-1 text-xs text-slate-400">
                      <Table className="w-4 h-4" /> Excel
                    </span>
                    <span className="flex items-center gap-1 text-xs text-slate-400">
                      <FileText className="w-4 h-4" /> JSON
                    </span>
                    <span className="flex items-center gap-1 text-xs text-slate-400">
                      <FileText className="w-4 h-4" /> XML
                    </span>
                    <span className="flex items-center gap-1 text-xs text-slate-400">
                      <FileText className="w-4 h-4" /> Parquet
                    </span>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
      
      {error && (
        <div className="mt-3 flex items-center gap-2 text-red-600 text-sm">
          <AlertCircle className="w-4 h-4" />
          {error}
        </div>
      )}
    </div>
  );
};

export default FileUploader;
