// API client para comunicación con el backend local Flask
// Este archivo mantiene compatibilidad con el código existente
import apiClient from './api';

// Re-exportar el cliente API con el nombre 'supabase' para compatibilidad
export const supabase = apiClient;
export { apiClient };
export default apiClient;