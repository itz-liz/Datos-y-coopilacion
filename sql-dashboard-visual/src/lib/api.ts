// Cliente API para comunicarse con el backend Flask
const API_URL = import.meta.env.VITE_API_URL || '/api';

export interface Dataset {
  id: number;
  name: string;
  file_type: string;
  original_filename: string;
  table_name: string;
  row_count: number;
  column_count: number;
  created_at: string;
  updated_at?: string;
  columns?: Column[];
  sample_data?: any[];
}

export interface Column {
  name: string;
  type: string;
  unique_count: number;
  null_count: number;
  sample_values: any[];
}

export interface Relationship {
  id: number;
  source_dataset: string;
  source_table: string;
  source_column: string;
  target_dataset: string;
  target_table: string;
  target_column: string;
  relationship_type: 'one-to-one' | 'one-to-many' | 'many-to-many';
  match_percentage: number;
  common_values_count: number;
  created_at: string;
}

export interface QueryResult {
  success: boolean;
  results?: any[];
  total_rows?: number;
  displayed_rows?: number;
  execution_time_ms?: number;
  columns?: string[];
  error?: string;
}

export interface Stats {
  total_datasets: number;
  total_rows: number;
  total_relationships: number;
  successful_queries: number;
  failed_queries: number;
  database_size_bytes: number;
  database_size_mb: number;
}

class ApiClient {
  private baseUrl: string;

  constructor(baseUrl: string = API_URL) {
    this.baseUrl = baseUrl;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`;
    
    try {
      const response = await fetch(url, {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          ...options.headers,
        },
      });

      const contentType = response.headers.get('content-type');
      
      if (!response.ok) {
        let errorMessage = 'Error en la petición';
        
        if (contentType?.includes('application/json')) {
          const error = await response.json();
          errorMessage = error.error || error.message || errorMessage;
        } else {
          errorMessage = await response.text();
        }
        
        throw new Error(errorMessage);
      }

      if (contentType?.includes('application/json')) {
        return await response.json();
      } else {
        throw new Error('Respuesta inválida del servidor');
      }
    } catch (error) {
      console.error('API Error:', error);
      throw error;
    }
  }

  // Health check
  async health() {
    return this.request<{ status: string; timestamp: string; database: boolean }>('/health');
  }

  // Upload file
  async uploadFile(file: File, tableName?: string) {
    const formData = new FormData();
    formData.append('file', file);
    if (tableName) {
      formData.append('table_name', tableName);
    }

    try {
      const response = await fetch(`${this.baseUrl}/upload`, {
        method: 'POST',
        body: formData,
      });

      const contentType = response.headers.get('content-type');
      let data;

      if (contentType?.includes('application/json')) {
        data = await response.json();
      } else {
        throw new Error('Respuesta del servidor inválida (no es JSON)');
      }

      if (!response.ok) {
        throw new Error(data.error || data.message || 'Error al subir archivo');
      }

      return data;
    } catch (error: any) {
      console.error('Upload Error:', error);
      throw error;
    }
  }

  // Datasets
  async getDatasets() {
    return this.request<{ success: boolean; datasets: Dataset[]; count: number }>('/datasets');
  }

  async getDataset(id: number) {
    return this.request<{ success: boolean; dataset: Dataset }>(`/datasets/${id}`);
  }

  async deleteDataset(id: number) {
    return this.request<{ success: boolean; message: string }>(`/datasets/${id}`, {
      method: 'DELETE',
    });
  }

  // Relationships
  async getRelationships() {
    return this.request<{ success: boolean; relationships: Relationship[]; count: number }>('/relationships');
  }

  async detectRelationships(sourceId: number, targetId: number) {
    return this.request<{ success: boolean; message: string; relationships_found: number }>(
      '/relationships/detect',
      {
        method: 'POST',
        body: JSON.stringify({
          source_dataset_id: sourceId,
          target_dataset_id: targetId,
        }),
      }
    );
  }

  // Join
  async generateJoin(sourceId: number, targetId: number, execute: boolean = false) {
    return this.request<{
      success: boolean;
      join_sql: string;
      executed?: boolean;
      results?: any[];
      total_rows?: number;
      execution_time_ms?: number;
    }>('/join', {
      method: 'POST',
      body: JSON.stringify({
        source_dataset_id: sourceId,
        target_dataset_id: targetId,
        execute,
      }),
    });
  }

  // Query
  async executeQuery(query: string): Promise<QueryResult> {
    return this.request<QueryResult>('/query', {
      method: 'POST',
      body: JSON.stringify({ query }),
    });
  }

  async getQueryHistory(limit: number = 50) {
    return this.request<{
      success: boolean;
      history: Array<{
        id: number;
        query: string;
        executed_at: string;
        execution_time_ms: number;
        row_count: number;
        success: boolean;
        error_message: string | null;
      }>;
      count: number;
    }>(`/query/history?limit=${limit}`);
  }

  // Stats
  async getStats() {
    return this.request<{ success: boolean; stats: Stats }>('/stats');
  }
}

export const apiClient = new ApiClient();
export default apiClient;
