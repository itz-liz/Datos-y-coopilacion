import React, { useState, useCallback } from 'react';
import { Upload, FileText, Table, CheckCircle, AlertCircle, X } from 'lucide-react';

interface UploadedFile {
  name: string;
  type: 'csv' | 'sql';
  content: string;
  columns: string[];
  rows: any[];
  size: number;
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

  const parseCSV = (content: string): { columns: string[]; rows: any[] } => {
    const lines = content.trim().split('\n');
    if (lines.length === 0) return { columns: [], rows: [] };
    
    const columns = lines[0].split(',').map(col => col.trim().replace(/"/g, ''));
    const rows = lines.slice(1, 11).map(line => {
      const values = line.split(',').map(val => val.trim().replace(/"/g, ''));
      const row: any = {};
      columns.forEach((col, i) => {
        row[col] = values[i] || '';
      });
      return row;
    });
    
    return { columns, rows };
  };

  const parseSQL = (content: string): { columns: string[]; rows: any[] } => {
    const createMatch = content.match(/CREATE\s+TABLE\s+\w+\s*\(([\s\S]*?)\)/i);
    if (createMatch) {
      const columnsStr = createMatch[1];
      const columnDefs = columnsStr.split(',').map(def => {
        const match = def.trim().match(/^(\w+)/);
        return match ? match[1] : '';
      }).filter(col => col && !col.match(/^(PRIMARY|FOREIGN|UNIQUE|CHECK|CONSTRAINT)/i));
      
      return { columns: columnDefs, rows: [] };
    }
    
    const insertMatch = content.match(/INSERT\s+INTO\s+\w+\s*\(([^)]+)\)/i);
    if (insertMatch) {
      const columns = insertMatch[1].split(',').map(col => col.trim());
      return { columns, rows: [] };
    }
    
    return { columns: [], rows: [] };
  };

  const handleFile = useCallback(async (file: File) => {
    setError(null);
    setIsProcessing(true);
    
    const extension = file.name.split('.').pop()?.toLowerCase();
    if (extension !== 'csv' && extension !== 'sql') {
      setError('Solo se permiten archivos CSV o SQL');
      setIsProcessing(false);
      return;
    }
    
    try {
      const content = await file.text();
      const fileType = extension as 'csv' | 'sql';
      const parsed = fileType === 'csv' ? parseCSV(content) : parseSQL(content);
      
      if (parsed.columns.length === 0) {
        setError('No se pudieron detectar columnas en el archivo');
        setIsProcessing(false);
        return;
      }
      
      const uploadedFile: UploadedFile = {
        name: file.name,
        type: fileType,
        content,
        columns: parsed.columns,
        rows: parsed.rows,
        size: file.size
      };
      
      onFileUpload(uploadedFile, tableIndex);
    } catch (err) {
      setError('Error al procesar el archivo');
    }
    
    setIsProcessing(false);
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
                isDragging ? 'bg-blue-100' : 'bg-slate-100'
              }`}>
                <Upload className={`w-8 h-8 ${isDragging ? 'text-blue-600' : 'text-slate-400'}`} />
              </div>
              <div className="text-center">
                <p className="font-medium text-slate-700">
                  Arrastra tu archivo aquí
                </p>
                <p className="text-sm text-slate-500 mt-1">
                  o haz clic para seleccionar
                </p>
                <div className="flex items-center justify-center gap-3 mt-3">
                  <span className="flex items-center gap-1 text-xs text-slate-400">
                    <FileText className="w-4 h-4" /> CSV
                  </span>
                  <span className="flex items-center gap-1 text-xs text-slate-400">
                    <Table className="w-4 h-4" /> SQL
                  </span>
                </div>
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
