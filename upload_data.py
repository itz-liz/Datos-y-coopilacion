#!/usr/bin/env python3
"""
Script para procesar múltiples tipos de archivos y subirlos a una base de datos SQLite local.
Soporta: CSV, Excel, JSON, XML, Parquet, y archivos de texto delimitados.
Detecta automáticamente relaciones entre tablas basándose en datos comunes.
"""

import sqlite3
import pandas as pd
import os
import sys
import json
import re
from pathlib import Path
from datetime import datetime
from typing import Dict, List, Tuple, Any, Optional
import hashlib


class DataUploader:
    """Clase principal para manejar la subida de datos a SQLite"""
    
    def __init__(self, db_path: str = "database/local_data.db"):
        """
        Inicializa el uploader con la ruta de la base de datos.
        
        Args:
            db_path: Ruta al archivo de base de datos SQLite
        """
        self.db_path = db_path
        self.conn = None
        self.ensure_database_exists()
        
    def ensure_database_exists(self):
        """Crea la base de datos y las tablas si no existen"""
        os.makedirs(os.path.dirname(self.db_path), exist_ok=True)
        
        # Ejecutar el schema
        schema_path = "database/schema.sql"
        if os.path.exists(schema_path):
            self.conn = sqlite3.connect(self.db_path)
            with open(schema_path, 'r', encoding='utf-8') as f:
                schema = f.read()
                self.conn.executescript(schema)
            self.conn.commit()
        else:
            self.conn = sqlite3.connect(self.db_path)
            
    def read_file(self, file_path: str) -> Tuple[pd.DataFrame, str]:
        """
        Lee un archivo y lo convierte en DataFrame de pandas.
        
        Args:
            file_path: Ruta al archivo a leer
            
        Returns:
            Tupla de (DataFrame, tipo_de_archivo)
        """
        file_ext = Path(file_path).suffix.lower()
        
        try:
            if file_ext == '.csv':
                # Intentar diferentes encodings y delimitadores
                for encoding in ['utf-8', 'latin-1', 'iso-8859-1', 'cp1252']:
                    try:
                        df = pd.read_csv(file_path, encoding=encoding)
                        return df, 'csv'
                    except:
                        continue
                # Si falla, intentar con delimitador automático
                df = pd.read_csv(file_path, sep=None, engine='python')
                return df, 'csv'
                
            elif file_ext in ['.xlsx', '.xls']:
                # Leer Excel (puede tener múltiples hojas)
                excel_file = pd.ExcelFile(file_path)
                if len(excel_file.sheet_names) == 1:
                    df = pd.read_excel(file_path)
                else:
                    # Si hay múltiples hojas, leer la primera
                    df = pd.read_excel(file_path, sheet_name=0)
                return df, 'excel'
                
            elif file_ext == '.json':
                # Intentar diferentes formatos de JSON
                try:
                    df = pd.read_json(file_path)
                except:
                    # Si falla, intentar cargar como JSON lines
                    df = pd.read_json(file_path, lines=True)
                return df, 'json'
                
            elif file_ext == '.xml':
                df = pd.read_xml(file_path)
                return df, 'xml'
                
            elif file_ext == '.parquet':
                df = pd.read_parquet(file_path)
                return df, 'parquet'
                
            elif file_ext in ['.txt', '.tsv']:
                # Intentar con tabulador primero
                try:
                    df = pd.read_csv(file_path, sep='\t', encoding='utf-8')
                    if len(df.columns) == 1:
                        # Si solo hay una columna, intentar con otros delimitadores
                        for sep in ['|', ';', ',', ' ']:
                            try:
                                df_test = pd.read_csv(file_path, sep=sep, encoding='utf-8')
                                if len(df_test.columns) > 1:
                                    df = df_test
                                    break
                            except:
                                continue
                except:
                    # Si falla, intentar detectar automáticamente
                    df = pd.read_csv(file_path, sep=None, engine='python')
                return df, 'text'
                
            else:
                raise ValueError(f"Tipo de archivo no soportado: {file_ext}")
                
        except Exception as e:
            raise Exception(f"Error al leer el archivo {file_path}: {str(e)}")
            
    def clean_dataframe(self, df: pd.DataFrame) -> pd.DataFrame:
        """
        Limpia y prepara el DataFrame para inserción en SQL.
        
        Args:
            df: DataFrame a limpiar
            
        Returns:
            DataFrame limpio
        """
        # Limpiar nombres de columnas
        df.columns = [self.sanitize_column_name(col) for col in df.columns]
        
        # Eliminar columnas completamente vacías
        df = df.dropna(axis=1, how='all')
        
        # Convertir tipos de datos problemáticos
        for col in df.columns:
            # Convertir listas y diccionarios a JSON strings
            if df[col].dtype == 'object':
                df[col] = df[col].apply(lambda x: json.dumps(x) if isinstance(x, (list, dict)) else x)
        
        return df
        
    def sanitize_column_name(self, name: str) -> str:
        """
        Limpia un nombre de columna para que sea válido en SQL.
        
        Args:
            name: Nombre original de la columna
            
        Returns:
            Nombre sanitizado
        """
        # Convertir a string y eliminar espacios en blanco
        name = str(name).strip()
        
        # Reemplazar espacios y caracteres especiales con guiones bajos
        name = re.sub(r'[^\w]', '_', name)
        
        # Asegurar que no empiece con número
        if name and name[0].isdigit():
            name = 'col_' + name
            
        # Limitar longitud
        name = name[:64]
        
        return name.lower()
        
    def sanitize_table_name(self, name: str) -> str:
        """
        Limpia un nombre de tabla para que sea válido en SQL.
        
        Args:
            name: Nombre original de la tabla
            
        Returns:
            Nombre sanitizado
        """
        # Obtener solo el nombre del archivo sin extensión
        name = Path(name).stem
        
        # Aplicar la misma limpieza que las columnas
        name = self.sanitize_column_name(name)
        
        # Agregar prefijo si es necesario
        if not name:
            name = 'table'
            
        return name
        
    def detect_data_types(self, df: pd.DataFrame) -> Dict[str, str]:
        """
        Detecta los tipos de datos SQL apropiados para cada columna.
        
        Args:
            df: DataFrame a analizar
            
        Returns:
            Diccionario con tipos de datos SQL
        """
        type_mapping = {}
        
        for col in df.columns:
            # Obtener el tipo de pandas
            dtype = df[col].dtype
            
            if pd.api.types.is_integer_dtype(dtype):
                type_mapping[col] = 'INTEGER'
            elif pd.api.types.is_float_dtype(dtype):
                type_mapping[col] = 'REAL'
            elif pd.api.types.is_bool_dtype(dtype):
                type_mapping[col] = 'BOOLEAN'
            elif pd.api.types.is_datetime64_any_dtype(dtype):
                type_mapping[col] = 'TIMESTAMP'
            else:
                # Para texto, verificar longitud máxima
                max_len = df[col].astype(str).str.len().max()
                if max_len > 255:
                    type_mapping[col] = 'TEXT'
                else:
                    type_mapping[col] = 'TEXT'
                    
        return type_mapping
        
    def generate_create_table_sql(self, table_name: str, df: pd.DataFrame) -> str:
        """
        Genera el SQL para crear una tabla.
        
        Args:
            table_name: Nombre de la tabla
            df: DataFrame con los datos
            
        Returns:
            SQL de CREATE TABLE
        """
        type_mapping = self.detect_data_types(df)
        
        columns = []
        has_id = False
        
        # Verificar si ya existe una columna 'id'
        for col in df.columns:
            if col.lower() == 'id':
                has_id = True
                break
        
        # Si no existe 'id', añadirlo como PK
        if not has_id:
            columns.append("    id INTEGER PRIMARY KEY AUTOINCREMENT")
        
        # Añadir las demás columnas
        for col, dtype in type_mapping.items():
            # Marcar 'id' como PRIMARY KEY si ya existe
            if col.lower() == 'id' and has_id:
                columns.append(f"    {col} {dtype} PRIMARY KEY")
            else:
                columns.append(f"    {col} {dtype}")
            
        columns_sql = ",\n".join(columns)
        
        create_sql = f"""CREATE TABLE IF NOT EXISTS {table_name} (
{columns_sql}
);"""
        
        return create_sql
        
    def upload_file(self, file_path: str, custom_table_name: Optional[str] = None) -> Dict[str, Any]:
        """
        Sube un archivo a la base de datos.
        
        Args:
            file_path: Ruta al archivo
            custom_table_name: Nombre personalizado para la tabla (opcional)
            
        Returns:
            Diccionario con información sobre la subida
        """
        start_time = datetime.now()
        
        try:
            # Leer el archivo
            df, file_type = self.read_file(file_path)
            
            # Limpiar DataFrame
            df = self.clean_dataframe(df)
            
            # Determinar nombre de tabla
            if custom_table_name:
                table_name = self.sanitize_table_name(custom_table_name)
            else:
                table_name = self.sanitize_table_name(file_path)
                
            # Generar SQL de creación
            create_sql = self.generate_create_table_sql(table_name, df)
            
            # Ejecutar creación de tabla
            cursor = self.conn.cursor()
            cursor.execute(f"DROP TABLE IF EXISTS {table_name}")
            cursor.execute(create_sql)
            
            # Insertar datos
            df.to_sql(table_name, self.conn, if_exists='append', index=False)
            
            # Registrar metadata del dataset
            cursor.execute("""
                INSERT OR REPLACE INTO datasets 
                (name, description, file_type, original_filename, table_name, row_count, column_count, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
            """, (
                table_name,
                f"Dataset importado desde {file_path}",
                file_type,
                os.path.basename(file_path),
                table_name,
                len(df),
                len(df.columns)
            ))
            
            dataset_id = cursor.lastrowid
            
            # Registrar metadata de columnas
            type_mapping = self.detect_data_types(df)
            for col in df.columns:
                unique_count = df[col].nunique()
                null_count = df[col].isna().sum()
                sample_values = json.dumps(df[col].dropna().head(5).tolist())
                
                cursor.execute("""
                    INSERT OR REPLACE INTO columns_metadata 
                    (dataset_id, column_name, data_type, unique_count, null_count, sample_values)
                    VALUES (?, ?, ?, ?, ?, ?)
                """, (
                    dataset_id,
                    col,
                    type_mapping[col],
                    int(unique_count),
                    int(null_count),
                    sample_values
                ))
            
            self.conn.commit()
            
            # Detectar relaciones automáticamente con todas las tablas existentes
            relationships_detected = []
            try:
                cursor.execute("SELECT id FROM datasets WHERE id != ?", (dataset_id,))
                existing_datasets = [row[0] for row in cursor.fetchall()]
                
                for other_dataset_id in existing_datasets:
                    # Detectar relaciones bidireccionales
                    self.save_relationships(dataset_id, other_dataset_id)
                    rels = self.find_common_columns(dataset_id, other_dataset_id)
                    if rels:
                        relationships_detected.extend(rels)
            except Exception as e:
                print(f"⚠️  Advertencia: Error al detectar relaciones: {e}")
            
            end_time = datetime.now()
            execution_time = (end_time - start_time).total_seconds() * 1000
            
            return {
                'success': True,
                'table_name': table_name,
                'dataset_id': dataset_id,
                'rows': len(df),
                'columns': len(df.columns),
                'execution_time_ms': execution_time,
                'create_sql': create_sql,
                'relationships_found': len(relationships_detected)
            }
            
        except Exception as e:
            return {
                'success': False,
                'error': str(e),
                'file_path': file_path
            }
            
    def find_common_columns(self, table1_id: int, table2_id: int) -> List[Tuple[str, str, float]]:
        """
        Encuentra columnas comunes entre dos tablas basándose en datos.
        Mejorado para detectar relaciones en archivos de texto y otros formatos.
        
        Args:
            table1_id: ID del primer dataset
            table2_id: ID del segundo dataset
            
        Returns:
            Lista de tuplas (columna_tabla1, columna_tabla2, porcentaje_coincidencia, valores_comunes)
        """
        cursor = self.conn.cursor()
        
        # Obtener información de las tablas
        cursor.execute("SELECT table_name FROM datasets WHERE id = ?", (table1_id,))
        result1 = cursor.fetchone()
        if not result1:
            return []
        table1_name = result1[0]
        
        cursor.execute("SELECT table_name FROM datasets WHERE id = ?", (table2_id,))
        result2 = cursor.fetchone()
        if not result2:
            return []
        table2_name = result2[0]
        
        # Obtener columnas de ambas tablas
        cursor.execute("SELECT column_name FROM columns_metadata WHERE dataset_id = ?", (table1_id,))
        cols1 = [row[0] for row in cursor.fetchall()]
        
        cursor.execute("SELECT column_name FROM columns_metadata WHERE dataset_id = ?", (table2_id,))
        cols2 = [row[0] for row in cursor.fetchall()]
        
        relationships = []
        
        # Comparar cada par de columnas
        for col1 in cols1:
            for col2 in cols2:
                try:
                    # Obtener valores únicos de ambas columnas
                    query1 = f"SELECT DISTINCT TRIM(LOWER(CAST({col1} AS TEXT))) as val FROM {table1_name} WHERE {col1} IS NOT NULL AND TRIM(CAST({col1} AS TEXT)) != ''"
                    query2 = f"SELECT DISTINCT TRIM(LOWER(CAST({col2} AS TEXT))) as val FROM {table2_name} WHERE {col2} IS NOT NULL AND TRIM(CAST({col2} AS TEXT)) != ''"
                    
                    df1 = pd.read_sql_query(query1, self.conn)
                    df2 = pd.read_sql_query(query2, self.conn)
                    
                    if len(df1) == 0 or len(df2) == 0:
                        continue
                    
                    set1 = set(df1['val'].astype(str).str.strip().str.lower())
                    set2 = set(df2['val'].astype(str).str.strip().str.lower())
                    
                    # Eliminar valores vacíos
                    set1 = {v for v in set1 if v and v != 'nan' and v != 'none'}
                    set2 = {v for v in set2 if v and v != 'nan' and v != 'none'}
                    
                    if not set1 or not set2:
                        continue
                    
                    # Calcular intersección
                    common = set1.intersection(set2)
                    
                    if len(common) > 0:
                        # Calcular porcentaje de coincidencia
                        match_percentage = len(common) / min(len(set1), len(set2)) * 100
                        
                        # Reducir umbral a 5% para detectar más relaciones
                        if match_percentage >= 5:
                            relationships.append((col1, col2, match_percentage, len(common)))
                            
                except Exception as e:
                    # Ignorar errores en comparaciones individuales
                    continue
                    
        # Ordenar por porcentaje de coincidencia
        relationships.sort(key=lambda x: x[2], reverse=True)
        
        return relationships
        
    def save_relationships(self, table1_id: int, table2_id: int):
        """
        Detecta y guarda relaciones entre dos tablas.
        
        Args:
            table1_id: ID del primer dataset
            table2_id: ID del segundo dataset
        """
        relationships = self.find_common_columns(table1_id, table2_id)
        
        cursor = self.conn.cursor()
        
        for col1, col2, match_pct, common_count in relationships:
            # Determinar tipo de relación basándose en cardinalidad
            relationship_type = self._determine_relationship_type(
                table1_id, col1, table2_id, col2
            )
            
            cursor.execute("""
                INSERT INTO table_relationships 
                (source_dataset_id, target_dataset_id, source_column, target_column, 
                 relationship_type, match_percentage, common_values_count)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            """, (
                table1_id, table2_id, col1, col2,
                relationship_type, match_pct, common_count
            ))
            
        self.conn.commit()
        
    def _determine_relationship_type(self, table1_id: int, col1: str, 
                                     table2_id: int, col2: str) -> str:
        """
        Determina el tipo de relación entre dos columnas.
        
        Returns:
            'one-to-one', 'one-to-many', o 'many-to-many'
        """
        cursor = self.conn.cursor()
        
        # Obtener nombres de tablas
        cursor.execute("SELECT table_name FROM datasets WHERE id = ?", (table1_id,))
        table1 = cursor.fetchone()[0]
        
        cursor.execute("SELECT table_name FROM datasets WHERE id = ?", (table2_id,))
        table2 = cursor.fetchone()[0]
        
        # Verificar si hay duplicados en cada columna
        cursor.execute(f"""
            SELECT COUNT(*) as total, COUNT(DISTINCT {col1}) as unique_count
            FROM {table1}
            WHERE {col1} IS NOT NULL
        """)
        total1, unique1 = cursor.fetchone()
        
        cursor.execute(f"""
            SELECT COUNT(*) as total, COUNT(DISTINCT {col2}) as unique_count
            FROM {table2}
            WHERE {col2} IS NOT NULL
        """)
        total2, unique2 = cursor.fetchone()
        
        # Determinar cardinalidad
        is_unique1 = total1 == unique1
        is_unique2 = total2 == unique2
        
        if is_unique1 and is_unique2:
            return 'one-to-one'
        elif is_unique1 or is_unique2:
            return 'one-to-many'
        else:
            return 'many-to-many'
            
    def generate_join_query(self, table1_id: int, table2_id: int) -> str:
        """
        Genera una consulta SQL que une dos tablas basándose en sus relaciones.
        
        Args:
            table1_id: ID del primer dataset
            table2_id: ID del segundo dataset
            
        Returns:
            SQL de JOIN
        """
        cursor = self.conn.cursor()
        
        # Obtener información de las tablas
        cursor.execute("SELECT name, table_name FROM datasets WHERE id = ?", (table1_id,))
        name1, table1 = cursor.fetchone()
        
        cursor.execute("SELECT name, table_name FROM datasets WHERE id = ?", (table2_id,))
        name2, table2 = cursor.fetchone()
        
        # Buscar la mejor relación
        cursor.execute("""
            SELECT source_column, target_column, relationship_type, match_percentage
            FROM table_relationships
            WHERE source_dataset_id = ? AND target_dataset_id = ?
            ORDER BY match_percentage DESC
            LIMIT 1
        """, (table1_id, table2_id))
        
        result = cursor.fetchone()
        
        if not result:
            return f"-- No se encontraron relaciones entre {name1} y {name2}"
            
        col1, col2, rel_type, match_pct = result
        
        # Generar el JOIN
        join_sql = f"""-- JOIN entre {name1} y {name2}
-- Relación: {rel_type} ({match_pct:.1f}% de coincidencia)
SELECT 
    t1.*,
    t2.*
FROM {table1} t1
INNER JOIN {table2} t2 
    ON t1.{col1} = t2.{col2};"""
        
        return join_sql
        
    def get_all_datasets(self) -> List[Dict[str, Any]]:
        """
        Obtiene información de todos los datasets.
        
        Returns:
            Lista de diccionarios con información de datasets
        """
        cursor = self.conn.cursor()
        cursor.execute("""
            SELECT id, name, file_type, original_filename, table_name, 
                   row_count, column_count, created_at
            FROM datasets
            ORDER BY created_at DESC
        """)
        
        datasets = []
        for row in cursor.fetchall():
            datasets.append({
                'id': row[0],
                'name': row[1],
                'file_type': row[2],
                'original_filename': row[3],
                'table_name': row[4],
                'row_count': row[5],
                'column_count': row[6],
                'created_at': row[7]
            })
            
        return datasets
        
    def close(self):
        """Cierra la conexión a la base de datos"""
        if self.conn:
            self.conn.close()


def main():
    """Función principal para uso desde línea de comandos"""
    if len(sys.argv) < 2:
        print("Uso: python upload_data.py <archivo1> [archivo2] ...")
        print("\nEjemplos:")
        print("  python upload_data.py datos.csv")
        print("  python upload_data.py ventas.xlsx clientes.json")
        sys.exit(1)
        
    uploader = DataUploader()
    
    uploaded_datasets = []
    
    # Procesar cada archivo
    for file_path in sys.argv[1:]:
        if not os.path.exists(file_path):
            print(f"❌ Error: El archivo {file_path} no existe")
            continue
            
        print(f"\n📁 Procesando: {file_path}")
        result = uploader.upload_file(file_path)
        
        if result['success']:
            print(f"✅ Subida exitosa!")
            print(f"   Tabla: {result['table_name']}")
            print(f"   Filas: {result['rows']}")
            print(f"   Columnas: {result['columns']}")
            print(f"   Tiempo: {result['execution_time_ms']:.2f}ms")
            if result.get('relationships_found', 0) > 0:
                print(f"   🔗 Relaciones detectadas: {result['relationships_found']}")
            print(f"\n   SQL generado:")
            print(f"   {result['create_sql']}")
            uploaded_datasets.append(result['dataset_id'])
        else:
            print(f"❌ Error: {result['error']}")
            
    # Mostrar resumen de relaciones si hay múltiples archivos
    if len(uploaded_datasets) >= 2:
        print("\n\n📊 Resumen de relaciones detectadas:")
        print("-" * 80)
        
        for i in range(len(uploaded_datasets)):
            for j in range(i + 1, len(uploaded_datasets)):
                table1_id = uploaded_datasets[i]
                table2_id = uploaded_datasets[j]
                
                join_sql = uploader.generate_join_query(table1_id, table2_id)
                if not join_sql.startswith('--'):
                    print(f"\n{join_sql}")
                
    # Mostrar resumen
    print("\n\n📊 Resumen de datasets en la base de datos:")
    print("-" * 80)
    datasets = uploader.get_all_datasets()
    for ds in datasets:
        print(f"• {ds['name']} ({ds['file_type']}) - {ds['row_count']} filas, {ds['column_count']} columnas")
        
    print(f"\n💾 Base de datos: {uploader.db_path}")
    
    uploader.close()


if __name__ == "__main__":
    main()
