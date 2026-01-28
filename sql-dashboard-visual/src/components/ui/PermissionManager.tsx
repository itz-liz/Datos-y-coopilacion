import React, { useState } from 'react';
import { Shield, UserPlus, Trash2, Check, X, Users, Database, Edit3, Eye, Plus, AlertCircle } from 'lucide-react';

interface Permission {
  id: string;
  email: string;
  type: 'read' | 'write' | 'admin' | 'create_table' | 'insert_data';
  grantedAt: string;
  expiresAt?: string;
}

interface PermissionManagerProps {
  onPermissionChange?: (permissions: Permission[]) => void;
}

const permissionLabels: Record<string, { label: string; icon: React.ReactNode; color: string }> = {
  read: { label: 'Lectura', icon: <Eye className="w-4 h-4" />, color: 'bg-slate-100 text-slate-700' },
  write: { label: 'Escritura', icon: <Edit3 className="w-4 h-4" />, color: 'bg-blue-100 text-blue-700' },
  admin: { label: 'Admin', icon: <Shield className="w-4 h-4" />, color: 'bg-purple-100 text-purple-700' },
  create_table: { label: 'Crear Tablas', icon: <Database className="w-4 h-4" />, color: 'bg-emerald-100 text-emerald-700' },
  insert_data: { label: 'Insertar Datos', icon: <Plus className="w-4 h-4" />, color: 'bg-amber-100 text-amber-700' },
};

export const PermissionManager: React.FC<PermissionManagerProps> = ({ onPermissionChange }) => {
  const [permissions, setPermissions] = useState<Permission[]>([
    { id: '1', email: 'admin@empresa.com', type: 'admin', grantedAt: '2024-01-15' },
    { id: '2', email: 'analista@empresa.com', type: 'read', grantedAt: '2024-01-20' },
    { id: '3', email: 'dev@empresa.com', type: 'create_table', grantedAt: '2024-01-22' },
    { id: '4', email: 'data@empresa.com', type: 'insert_data', grantedAt: '2024-01-25' },
  ]);
  
  const [showAddModal, setShowAddModal] = useState(false);
  const [newPermission, setNewPermission] = useState({ email: '', type: 'read' as Permission['type'] });
  const [error, setError] = useState('');

  const handleAddPermission = () => {
    if (!newPermission.email) {
      setError('El email es requerido');
      return;
    }
    if (!newPermission.email.includes('@')) {
      setError('Email inválido');
      return;
    }
    
    const newPerm: Permission = {
      id: Date.now().toString(),
      email: newPermission.email,
      type: newPermission.type,
      grantedAt: new Date().toISOString().split('T')[0],
    };
    
    const updated = [...permissions, newPerm];
    setPermissions(updated);
    onPermissionChange?.(updated);
    setShowAddModal(false);
    setNewPermission({ email: '', type: 'read' });
    setError('');
  };

  const handleRemovePermission = (id: string) => {
    const updated = permissions.filter(p => p.id !== id);
    setPermissions(updated);
    onPermissionChange?.(updated);
  };

  const handleUpdatePermission = (id: string, type: Permission['type']) => {
    const updated = permissions.map(p => p.id === id ? { ...p, type } : p);
    setPermissions(updated);
    onPermissionChange?.(updated);
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      <div className="bg-gradient-to-r from-slate-700 to-slate-800 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-white/10 flex items-center justify-center">
              <Shield className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="font-semibold text-white">Gestión de Permisos</h3>
              <p className="text-slate-300 text-sm">{permissions.length} usuarios con acceso</p>
            </div>
          </div>
          <button
            onClick={() => setShowAddModal(true)}
            className="px-4 py-2 bg-white/20 hover:bg-white/30 text-white rounded-lg transition-colors flex items-center gap-2"
          >
            <UserPlus className="w-4 h-4" />
            Agregar Usuario
          </button>
        </div>
      </div>

      <div className="p-4">
        <div className="grid grid-cols-5 gap-2 mb-4">
          {Object.entries(permissionLabels).map(([key, { label, icon, color }]) => (
            <div key={key} className={`${color} rounded-lg p-3 text-center`}>
              <div className="flex items-center justify-center gap-2">
                {icon}
                <span className="text-sm font-medium">{label}</span>
              </div>
              <p className="text-2xl font-bold mt-1">
                {permissions.filter(p => p.type === key).length}
              </p>
            </div>
          ))}
        </div>

        <div className="border border-slate-200 rounded-lg overflow-hidden">
          <table className="w-full">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-4 py-3 text-left text-sm font-medium text-slate-600">Usuario</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-slate-600">Permiso</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-slate-600">Otorgado</th>
                <th className="px-4 py-3 text-right text-sm font-medium text-slate-600">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {permissions.map((perm) => {
                const permInfo = permissionLabels[perm.type];
                return (
                  <tr key={perm.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-400 to-purple-500 flex items-center justify-center text-white font-medium text-sm">
                          {perm.email[0].toUpperCase()}
                        </div>
                        <span className="text-slate-700">{perm.email}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={perm.type}
                        onChange={(e) => handleUpdatePermission(perm.id, e.target.value as Permission['type'])}
                        className={`${permInfo.color} px-3 py-1 rounded-full text-sm font-medium border-0 cursor-pointer`}
                      >
                        {Object.entries(permissionLabels).map(([key, { label }]) => (
                          <option key={key} value={key}>{label}</option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-500">{perm.grantedAt}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => handleRemovePermission(perm.id)}
                        className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Permission Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md shadow-2xl">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-semibold text-slate-800">Agregar Nuevo Usuario</h3>
              <button
                onClick={() => {
                  setShowAddModal(false);
                  setError('');
                }}
                className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
              >
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Email del Usuario</label>
                <input
                  type="email"
                  value={newPermission.email}
                  onChange={(e) => setNewPermission({ ...newPermission, email: e.target.value })}
                  placeholder="usuario@empresa.com"
                  className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Tipo de Permiso</label>
                <select
                  value={newPermission.type}
                  onChange={(e) => setNewPermission({ ...newPermission, type: e.target.value as Permission['type'] })}
                  className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                >
                  {Object.entries(permissionLabels).map(([key, { label }]) => (
                    <option key={key} value={key}>{label}</option>
                  ))}
                </select>
              </div>

              {error && (
                <div className="flex items-center gap-2 text-red-600 text-sm">
                  <AlertCircle className="w-4 h-4" />
                  {error}
                </div>
              )}

              <div className="flex gap-3 pt-4">
                <button
                  onClick={() => {
                    setShowAddModal(false);
                    setError('');
                  }}
                  className="flex-1 px-4 py-2 border border-slate-200 text-slate-600 rounded-lg hover:bg-slate-50 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleAddPermission}
                  className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors flex items-center justify-center gap-2"
                >
                  <Check className="w-4 h-4" />
                  Agregar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PermissionManager;
