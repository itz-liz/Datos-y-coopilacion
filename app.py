#!/usr/bin/env python3
"""
Aplicación principal - Backend API REST para Datos y Cooperación
Servidor Flask que maneja subida de archivos, detección de relaciones y queries SQL
"""

from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
from werkzeug.utils import secure_filename
import os
import json
import sqlite3
from datetime import datetime
from upload_data import DataUploader
import tempfile
import traceback

app = Flask(__name__, static_folder='sql-dashboard-visual/dist')
CORS(app)

# Configuración
UPLOAD_FOLDER = 'uploads'
DATABASE_PATH = 'database/local_data.db'
MAX_CONTENT_LENGTH = 100 * 1024 * 1024  # 100MB max

app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER
app.config['MAX_CONTENT_LENGTH'] = MAX_CONTENT_LENGTH

# Crear carpeta de uploads si no existe
os.makedirs(UPLOAD_FOLDER, exist_ok=True)

# Extensiones permitidas
ALLOWED_EXTENSIONS = {
    'csv', 'xlsx', 'xls', 'json', 'xml', 'parquet', 'txt', 'tsv'
}

def allowed_file(filename):
    """Verifica si el archivo tiene una extensión permitida"""
    return '.' in filename and \
           filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS


# Manejadores de error global
@app.errorhandler(400)
def bad_request(error):
    return jsonify({'success': False, 'error': 'Solicitud inválida'}), 400

@app.errorhandler(404)
def not_found(error):
    return jsonify({'success': False, 'error': 'Recurso no encontrado'}), 404

@app.errorhandler(500)
def internal_error(error):
    return jsonify({'success': False, 'error': 'Error interno del servidor'}), 500


@app.route('/api/health', methods=['GET'])
def health_check():
    """Endpoint de verificación de salud del servidor"""
    return jsonify({
        'status': 'healthy',
        'timestamp': datetime.now().isoformat(),
        'database': os.path.exists(DATABASE_PATH)
    })


@app.route('/api/upload', methods=['POST'])
def upload_file():
    """
    Endpoint para subir archivos y procesarlos.
    
    Acepta:
    - file: archivo a subir
    - table_name: nombre personalizado de tabla (opcional)
    """
    try:
        if 'file' not in request.files:
            return jsonify({'error': 'No se proporcionó ningún archivo'}), 400
        
        file = request.files['file']
        
        if file.filename == '':
            return jsonify({'error': 'No se seleccionó ningún archivo'}), 400
        
        if not allowed_file(file.filename):
            return jsonify({
                'error': f'Tipo de archivo no permitido. Extensiones permitidas: {", ".join(ALLOWED_EXTENSIONS)}'
            }), 400
        
        # Guardar archivo temporalmente
        filename = secure_filename(file.filename)
        filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
        file.save(filepath)
        
        # Procesar archivo
        uploader = DataUploader(DATABASE_PATH)
        custom_name = request.form.get('table_name', None)
        
        result = uploader.upload_file(filepath, custom_name)
        uploader.close()
        
        # Limpiar archivo temporal
        os.remove(filepath)
        
        if result['success']:
            return jsonify({
                'success': True,
                'message': 'Archivo subido y procesado exitosamente',
                'data': {
                    'table_name': result['table_name'],
                    'dataset_id': result['dataset_id'],
                    'rows': result['rows'],
                    'columns': result['columns'],
                    'execution_time_ms': result['execution_time_ms'],
                    'create_sql': result['create_sql'],
                    'relationships_found': result.get('relationships_found', 0)
                }
            }), 200
        else:
            return jsonify({
                'success': False,
                'error': result['error']
            }), 500
            
    except Exception as e:
        print(f'Error en upload: {str(e)}')
        traceback.print_exc()
        return jsonify({
            'success': False,
            'error': f'Error al procesar archivo: {str(e)}'
        }), 500


@app.route('/api/datasets', methods=['GET'])
def get_datasets():
    """Obtiene la lista de todos los datasets"""
    try:
        uploader = DataUploader(DATABASE_PATH)
        datasets = uploader.get_all_datasets()
        uploader.close()
        
        return jsonify({
            'success': True,
            'datasets': datasets,
            'count': len(datasets)
        }), 200
        
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500


@app.route('/api/datasets/<int:dataset_id>', methods=['GET'])
def get_dataset(dataset_id):
    """Obtiene información detallada de un dataset específico"""
    try:
        conn = sqlite3.connect(DATABASE_PATH)
        cursor = conn.cursor()
        
        # Obtener info del dataset
        cursor.execute("""
            SELECT id, name, file_type, original_filename, table_name, 
                   row_count, column_count, created_at, updated_at
            FROM datasets
            WHERE id = ?
        """, (dataset_id,))
        
        row = cursor.fetchone()
        if not row:
            return jsonify({'error': 'Dataset no encontrado'}), 404
        
        dataset = {
            'id': row[0],
            'name': row[1],
            'file_type': row[2],
            'original_filename': row[3],
            'table_name': row[4],
            'row_count': row[5],
            'column_count': row[6],
            'created_at': row[7],
            'updated_at': row[8]
        }
        
        # Obtener columnas
        cursor.execute("""
            SELECT column_name, data_type, unique_count, null_count, sample_values
            FROM columns_metadata
            WHERE dataset_id = ?
        """, (dataset_id,))
        
        columns = []
        for col_row in cursor.fetchall():
            columns.append({
                'name': col_row[0],
                'type': col_row[1],
                'unique_count': col_row[2],
                'null_count': col_row[3],
                'sample_values': json.loads(col_row[4]) if col_row[4] else []
            })
        
        dataset['columns'] = columns
        
        # Obtener datos de muestra
        cursor.execute(f"SELECT * FROM {dataset['table_name']} LIMIT 10")
        sample_data = []
        col_names = [description[0] for description in cursor.description]
        
        for data_row in cursor.fetchall():
            sample_data.append(dict(zip(col_names, data_row)))
        
        dataset['sample_data'] = sample_data
        
        conn.close()
        
        return jsonify({
            'success': True,
            'dataset': dataset
        }), 200
        
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500


@app.route('/api/datasets/<int:dataset_id>', methods=['DELETE'])
def delete_dataset(dataset_id):
    """Elimina un dataset y su tabla asociada"""
    try:
        conn = sqlite3.connect(DATABASE_PATH)
        cursor = conn.cursor()
        
        # Obtener nombre de tabla antes de eliminar
        cursor.execute("SELECT table_name FROM datasets WHERE id = ?", (dataset_id,))
        row = cursor.fetchone()
        
        if not row:
            return jsonify({'error': 'Dataset no encontrado'}), 404
        
        table_name = row[0]
        
        # Eliminar tabla de datos
        cursor.execute(f"DROP TABLE IF EXISTS {table_name}")
        
        # Eliminar dataset (las relaciones se eliminan por CASCADE)
        cursor.execute("DELETE FROM datasets WHERE id = ?", (dataset_id,))
        
        conn.commit()
        conn.close()
        
        return jsonify({
            'success': True,
            'message': f'Dataset {table_name} eliminado exitosamente'
        }), 200
        
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500


@app.route('/api/relationships', methods=['GET'])
def get_relationships():
    """Obtiene todas las relaciones detectadas"""
    try:
        conn = sqlite3.connect(DATABASE_PATH)
        cursor = conn.cursor()
        
        cursor.execute("""
            SELECT id, source_dataset, source_table, source_column,
                   target_dataset, target_table, target_column,
                   relationship_type, match_percentage, common_values_count,
                   created_at
            FROM relationships_view
            ORDER BY match_percentage DESC
        """)
        
        relationships = []
        for row in cursor.fetchall():
            relationships.append({
                'id': row[0],
                'source_dataset': row[1],
                'source_table': row[2],
                'source_column': row[3],
                'target_dataset': row[4],
                'target_table': row[5],
                'target_column': row[6],
                'relationship_type': row[7],
                'match_percentage': row[8],
                'common_values_count': row[9],
                'created_at': row[10]
            })
        
        conn.close()
        
        return jsonify({
            'success': True,
            'relationships': relationships,
            'count': len(relationships)
        }), 200
        
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500


@app.route('/api/relationships/detect', methods=['POST'])
def detect_relationships():
    """
    Detecta relaciones entre dos datasets.
    
    Body:
    {
        "source_dataset_id": 1,
        "target_dataset_id": 2
    }
    """
    try:
        data = request.get_json()
        source_id = data.get('source_dataset_id')
        target_id = data.get('target_dataset_id')
        
        if not source_id or not target_id:
            return jsonify({
                'error': 'Se requieren source_dataset_id y target_dataset_id'
            }), 400
        
        uploader = DataUploader(DATABASE_PATH)
        uploader.save_relationships(source_id, target_id)
        
        # Obtener las relaciones detectadas
        relationships = uploader.find_common_columns(source_id, target_id)
        
        uploader.close()
        
        return jsonify({
            'success': True,
            'message': f'Se detectaron {len(relationships)} relaciones',
            'relationships_found': len(relationships)
        }), 200
        
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500


@app.route('/api/join', methods=['POST'])
def generate_join():
    """
    Genera una consulta JOIN entre dos datasets.
    
    Body:
    {
        "source_dataset_id": 1,
        "target_dataset_id": 2,
        "execute": false  // opcional, si es true ejecuta la query
    }
    """
    try:
        data = request.get_json()
        source_id = data.get('source_dataset_id')
        target_id = data.get('target_dataset_id')
        execute = data.get('execute', False)
        
        if not source_id or not target_id:
            return jsonify({
                'error': 'Se requieren source_dataset_id y target_dataset_id'
            }), 400
        
        uploader = DataUploader(DATABASE_PATH)
        join_sql = uploader.generate_join_query(source_id, target_id)
        
        result = {
            'success': True,
            'join_sql': join_sql
        }
        
        if execute and not join_sql.startswith('--'):
            # Ejecutar la query
            conn = sqlite3.connect(DATABASE_PATH)
            cursor = conn.cursor()
            
            start_time = datetime.now()
            cursor.execute(join_sql)
            rows = cursor.fetchall()
            end_time = datetime.now()
            
            col_names = [description[0] for description in cursor.description]
            
            # Convertir resultados a lista de diccionarios
            results = []
            for row in rows[:100]:  # Limitar a 100 filas
                results.append(dict(zip(col_names, row)))
            
            result['executed'] = True
            result['results'] = results
            result['total_rows'] = len(rows)
            result['execution_time_ms'] = (end_time - start_time).total_seconds() * 1000
            
            conn.close()
        
        uploader.close()
        
        return jsonify(result), 200
        
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500


@app.route('/api/query', methods=['POST'])
def execute_query():
    """
    Ejecuta una consulta SQL arbitraria.
    
    Body:
    {
        "query": "SELECT * FROM tabla LIMIT 10"
    }
    """
    try:
        data = request.get_json()
        query = data.get('query', '').strip()
        
        if not query:
            return jsonify({'error': 'Se requiere una consulta SQL'}), 400
        
        # Validación básica de seguridad
        dangerous_keywords = ['DROP', 'DELETE', 'TRUNCATE', 'ALTER', 'CREATE']
        query_upper = query.upper()
        
        for keyword in dangerous_keywords:
            if keyword in query_upper and 'CREATE' not in query_upper.split('TABLE')[0]:
                return jsonify({
                    'error': f'Consulta no permitida: contiene palabra clave peligrosa ({keyword})'
                }), 403
        
        conn = sqlite3.connect(DATABASE_PATH)
        cursor = conn.cursor()
        
        start_time = datetime.now()
        cursor.execute(query)
        end_time = datetime.now()
        
        # Guardar en historial
        execution_time = (end_time - start_time).total_seconds() * 1000
        
        # Si es SELECT, obtener resultados
        if query_upper.startswith('SELECT'):
            rows = cursor.fetchall()
            col_names = [description[0] for description in cursor.description]
            
            results = []
            for row in rows[:1000]:  # Limitar a 1000 filas
                results.append(dict(zip(col_names, row)))
            
            # Guardar en historial
            cursor.execute("""
                INSERT INTO query_history 
                (query_text, execution_time_ms, row_count, success)
                VALUES (?, ?, ?, 1)
            """, (query, execution_time, len(rows)))
            
            conn.commit()
            conn.close()
            
            return jsonify({
                'success': True,
                'results': results,
                'total_rows': len(rows),
                'displayed_rows': len(results),
                'execution_time_ms': execution_time,
                'columns': col_names
            }), 200
        else:
            # Para INSERT, UPDATE, etc.
            conn.commit()
            
            cursor.execute("""
                INSERT INTO query_history 
                (query_text, execution_time_ms, row_count, success)
                VALUES (?, ?, ?, 1)
            """, (query, execution_time, cursor.rowcount))
            
            conn.commit()
            conn.close()
            
            return jsonify({
                'success': True,
                'message': 'Consulta ejecutada exitosamente',
                'rows_affected': cursor.rowcount,
                'execution_time_ms': execution_time
            }), 200
        
    except Exception as e:
        # Guardar error en historial
        try:
            conn = sqlite3.connect(DATABASE_PATH)
            cursor = conn.cursor()
            cursor.execute("""
                INSERT INTO query_history 
                (query_text, success, error_message)
                VALUES (?, 0, ?)
            """, (query, str(e)))
            conn.commit()
            conn.close()
        except:
            pass
        
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500


@app.route('/api/query/history', methods=['GET'])
def get_query_history():
    """Obtiene el historial de consultas ejecutadas"""
    try:
        limit = request.args.get('limit', 50, type=int)
        
        conn = sqlite3.connect(DATABASE_PATH)
        cursor = conn.cursor()
        
        cursor.execute("""
            SELECT id, query_text, executed_at, execution_time_ms, 
                   row_count, success, error_message
            FROM query_history
            ORDER BY executed_at DESC
            LIMIT ?
        """, (limit,))
        
        history = []
        for row in cursor.fetchall():
            history.append({
                'id': row[0],
                'query': row[1],
                'executed_at': row[2],
                'execution_time_ms': row[3],
                'row_count': row[4],
                'success': bool(row[5]),
                'error_message': row[6]
            })
        
        conn.close()
        
        return jsonify({
            'success': True,
            'history': history,
            'count': len(history)
        }), 200
        
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500


@app.route('/api/stats', methods=['GET'])
def get_stats():
    """Obtiene estadísticas generales del sistema"""
    try:
        conn = sqlite3.connect(DATABASE_PATH)
        cursor = conn.cursor()
        
        # Total de datasets
        cursor.execute("SELECT COUNT(*) FROM datasets")
        total_datasets = cursor.fetchone()[0]
        
        # Total de filas
        cursor.execute("SELECT SUM(row_count) FROM datasets")
        total_rows = cursor.fetchone()[0] or 0
        
        # Total de relaciones
        cursor.execute("SELECT COUNT(*) FROM table_relationships")
        total_relationships = cursor.fetchone()[0]
        
        # Queries ejecutadas
        cursor.execute("SELECT COUNT(*) FROM query_history WHERE success = 1")
        successful_queries = cursor.fetchone()[0]
        
        cursor.execute("SELECT COUNT(*) FROM query_history WHERE success = 0")
        failed_queries = cursor.fetchone()[0]
        
        # Tamaño de la base de datos
        db_size = os.path.getsize(DATABASE_PATH) if os.path.exists(DATABASE_PATH) else 0
        
        conn.close()
        
        return jsonify({
            'success': True,
            'stats': {
                'total_datasets': total_datasets,
                'total_rows': total_rows,
                'total_relationships': total_relationships,
                'successful_queries': successful_queries,
                'failed_queries': failed_queries,
                'database_size_bytes': db_size,
                'database_size_mb': round(db_size / (1024 * 1024), 2)
            }
        }), 200
        
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500


# Servir archivos estáticos del frontend (si existe)
@app.route('/', defaults={'path': ''})
@app.route('/<path:path>')
def serve_frontend(path):
    """Sirve el frontend de React si está compilado"""
    if path and os.path.exists(os.path.join(app.static_folder, path)):
        return send_from_directory(app.static_folder, path)
    else:
        # Si no existe el archivo, servir index.html (para React Router)
        index_path = os.path.join(app.static_folder, 'index.html')
        if os.path.exists(index_path):
            return send_from_directory(app.static_folder, 'index.html')
        else:
            return jsonify({
                'message': 'API de Datos y Cooperación',
                'version': '1.0.0',
                'endpoints': {
                    'health': '/api/health',
                    'upload': '/api/upload',
                    'datasets': '/api/datasets',
                    'relationships': '/api/relationships',
                    'query': '/api/query',
                    'stats': '/api/stats'
                }
            }), 200


def initialize_database():
    """Inicializa la base de datos si no existe"""
    uploader = DataUploader(DATABASE_PATH)
    uploader.close()
    print(f"✅ Base de datos inicializada: {DATABASE_PATH}")


if __name__ == '__main__':
    print("🚀 Iniciando servidor de Datos y Cooperación...")
    print(f"📊 Base de datos: {DATABASE_PATH}")
    
    # Inicializar base de datos
    initialize_database()
    
    # Obtener configuración del entorno
    host = os.environ.get('HOST', '0.0.0.0')
    port = int(os.environ.get('PORT', 5000))
    debug = os.environ.get('DEBUG', 'True').lower() == 'true'
    
    print(f"🌐 Servidor corriendo en http://{host}:{port}")
    print(f"📝 API disponible en http://{host}:{port}/api")
    print("\nEndpoints disponibles:")
    print("  GET  /api/health           - Estado del servidor")
    print("  POST /api/upload           - Subir archivos")
    print("  GET  /api/datasets         - Listar datasets")
    print("  GET  /api/datasets/<id>    - Ver dataset")
    print("  DEL  /api/datasets/<id>    - Eliminar dataset")
    print("  GET  /api/relationships    - Ver relaciones")
    print("  POST /api/relationships/detect - Detectar relaciones")
    print("  POST /api/join             - Generar JOIN")
    print("  POST /api/query            - Ejecutar SQL")
    print("  GET  /api/query/history    - Historial de queries")
    print("  GET  /api/stats            - Estadísticas")
    print("\n🎯 Presiona Ctrl+C para detener el servidor\n")
    
    app.run(host=host, port=port, debug=debug)
