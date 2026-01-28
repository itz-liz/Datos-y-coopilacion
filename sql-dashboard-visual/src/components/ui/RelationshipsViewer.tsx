import React, { useEffect, useState } from 'react';
import { Network, Link2, Database, TrendingUp } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './card';
import { Badge } from './badge';
import { ScrollArea } from './scroll-area';
import { Separator } from './separator';
import apiClient, { Relationship } from '@/lib/api';

interface RelationshipsViewerProps {
  refreshTrigger?: number;
}

export const RelationshipsViewer: React.FC<RelationshipsViewerProps> = ({ refreshTrigger }) => {
  const [relationships, setRelationships] = useState<Relationship[]>([]);
  const [loading, setLoading] = useState(true);

  const loadRelationships = async () => {
    try {
      setLoading(true);
      const response = await apiClient.getRelationships();
      if (response.success) {
        setRelationships(response.relationships);
      }
    } catch (error) {
      console.error('Error al cargar relaciones:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRelationships();
  }, [refreshTrigger]);

  const getRelationshipColor = (type: string) => {
    switch (type) {
      case 'one-to-one':
        return 'bg-green-500/10 text-green-700 border-green-500/20';
      case 'one-to-many':
        return 'bg-blue-500/10 text-blue-700 border-blue-500/20';
      case 'many-to-many':
        return 'bg-purple-500/10 text-purple-700 border-purple-500/20';
      default:
        return 'bg-gray-500/10 text-gray-700 border-gray-500/20';
    }
  };

  const getMatchColor = (percentage: number) => {
    if (percentage >= 90) return 'text-green-600 font-semibold';
    if (percentage >= 70) return 'text-blue-600 font-semibold';
    if (percentage >= 50) return 'text-yellow-600 font-semibold';
    return 'text-orange-600';
  };

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Network className="h-5 w-5" />
            Relaciones Detectadas
          </CardTitle>
          <CardDescription>
            Cargando relaciones entre tablas...
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (relationships.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Network className="h-5 w-5" />
            Relaciones Detectadas
          </CardTitle>
          <CardDescription>
            No se han detectado relaciones entre tablas
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
            <Link2 className="h-12 w-12 mb-4 opacity-50" />
            <p className="text-sm">Sube al menos 2 archivos con datos comunes</p>
            <p className="text-xs mt-1">para detectar relaciones automáticamente</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Network className="h-5 w-5" />
          Relaciones Detectadas
          <Badge variant="secondary" className="ml-auto">
            {relationships.length}
          </Badge>
        </CardTitle>
        <CardDescription>
          Relaciones encontradas automáticamente entre tus datasets
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ScrollArea className="h-[400px] pr-4">
          <div className="space-y-4">
            {relationships.map((rel, index) => (
              <div key={rel.id}>
                <div className="flex items-start gap-4 p-4 rounded-lg border bg-card hover:bg-accent/50 transition-colors">
                  <div className="flex-shrink-0 mt-1">
                    <Database className="h-5 w-5 text-muted-foreground" />
                  </div>
                  
                  <div className="flex-1 space-y-2">
                    {/* Source */}
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium">{rel.source_dataset}</span>
                      <code className="px-2 py-0.5 text-xs bg-muted rounded">
                        {rel.source_column}
                      </code>
                    </div>

                    {/* Arrow */}
                    <div className="flex items-center gap-2 ml-4">
                      <div className="h-px flex-1 bg-border" />
                      <Badge 
                        variant="outline" 
                        className={getRelationshipColor(rel.relationship_type)}
                      >
                        {rel.relationship_type}
                      </Badge>
                      <div className="h-px flex-1 bg-border" />
                    </div>

                    {/* Target */}
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium">{rel.target_dataset}</span>
                      <code className="px-2 py-0.5 text-xs bg-muted rounded">
                        {rel.target_column}
                      </code>
                    </div>

                    {/* Stats */}
                    <div className="flex items-center gap-4 mt-3 text-xs text-muted-foreground">
                      <div className="flex items-center gap-1">
                        <TrendingUp className="h-3 w-3" />
                        <span className={getMatchColor(rel.match_percentage)}>
                          {rel.match_percentage.toFixed(1)}% coincidencia
                        </span>
                      </div>
                      <Separator orientation="vertical" className="h-3" />
                      <span>
                        {rel.common_values_count} valores comunes
                      </span>
                    </div>
                  </div>
                </div>
                
                {index < relationships.length - 1 && (
                  <Separator className="my-4" />
                )}
              </div>
            ))}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
};

export default RelationshipsViewer;
