# 🚀 Inicio Rápido - Datos y Cooperación

## Aplicación Completa Ejecutándose

### URLs de Acceso

- **🌐 Aplicación Web (Frontend)**: http://localhost:8080
- **📊 API Backend**: http://localhost:5000/api
- **📋 Health Check**: http://localhost:5000/api/health

### Estado Actual

✅ **Backend (Flask API)** - Corriendo en puerto 5000  
✅ **Frontend (React + Vite)** - Corriendo en puerto 8080  
✅ **Base de Datos SQLite** - `database/local_data.db`

---

## 📖 Guía de Uso

### 1. Subir Archivos

1. Abre http://localhost:8080
2. Arrastra y suelta archivos (CSV, Excel, JSON, XML, Parquet)
3. Los archivos se procesan automáticamente
4. Las tablas se crean en la base de datos local

### 2. Ver Datasets

- Ve a la sección "Mis Datasets"
- Explora los datos subidos
- Ve las columnas y tipos de datos detectados
- Revisa datos de muestra

### 3. Detectar Relaciones

- Sube 2 o más archivos
- El sistema detecta automáticamente columnas con datos comunes
- Ve el porcentaje de coincidencia
- Tipo de relación (one-to-one, one-to-many, many-to-many)

### 4. Ejecutar Queries

- Genera JOINs automáticos
- Ejecuta consultas SQL personalizadas
- Ve los resultados en tiempo real
- Exporta resultados

---

## 🎯 Endpoints API Disponibles

### Datasets
- `GET /api/datasets` - Listar todos los datasets
- `GET /api/datasets/<id>` - Ver detalles de un dataset
- `POST /api/upload` - Subir nuevo archivo
- `DELETE /api/datasets/<id>` - Eliminar dataset

### Relaciones
- `GET /api/relationships` - Ver todas las relaciones
- `POST /api/relationships/detect` - Detectar relaciones entre 2 datasets

### Queries
- `POST /api/query` - Ejecutar consulta SQL
- `GET /api/query/history` - Ver historial de queries
- `POST /api/join` - Generar JOIN entre datasets

### Estadísticas
- `GET /api/stats` - Estadísticas generales del sistema
- `GET /api/health` - Estado del servidor

---

## 📦 Archivos de Ejemplo

En el directorio raíz hay 2 archivos CSV de ejemplo:

1. **ejemplo_personas.csv** - Datos de personas con ciudades
2. **ejemplo_ciudades.csv** - Datos de ciudades con población

### Probar con ejemplos:

```bash
# Opción 1: Usando la interfaz web
# Arrastra los archivos en http://localhost:8080

# Opción 2: Usando el script Python
python upload_data.py ejemplo_personas.csv ejemplo_ciudades.csv
```

El sistema detectará automáticamente que ambas tablas comparten la columna "ciudad" y sugerirá un JOIN.

---

## 🛠️ Comandos Útiles

### Ver la base de datos:
```bash
sqlite3 database/local_data.db
```

### Consultas SQL directas:
```sql
-- Ver todos los datasets
SELECT * FROM datasets;

-- Ver relaciones detectadas
SELECT * FROM relationships_view;

-- Ver datos de una tabla
SELECT * FROM ejemplo_personas;
```

### Detener los servicios:
```bash
# Presiona Ctrl+C en la terminal donde iniciaste la app
```

### Reiniciar:
```bash
./start.sh           # Linux/Mac
start.bat            # Windows
```

---

## 💡 Características

✅ **Multi-formato**: CSV, Excel, JSON, XML, Parquet, TSV  
✅ **Detección automática**: Tipos de datos y estructura  
✅ **Relaciones inteligentes**: Detecta conexiones entre tablas  
✅ **Generación de SQL**: Scripts automáticos de creación  
✅ **Queries visuales**: Constructor de consultas  
✅ **API REST**: Integración fácil con otros sistemas  
✅ **Base de datos local**: SQLite, sin configuración  
✅ **Interfaz moderna**: React + TypeScript + TailwindCSS  

---

## 🎨 Capturas de Pantalla

1. **Subida de Archivos**: Drag & drop de múltiples formatos
2. **Vista de Datasets**: Tabla con metadatos y preview
3. **Relaciones**: Visualización de conexiones automáticas
4. **Query Builder**: Constructor visual de consultas
5. **Exportación**: Resultados en CSV, JSON, SQL

---

## 📝 Notas

- Los archivos se almacenan en `uploads/` temporalmente
- La base de datos está en `database/local_data.db`
- Los logs se muestran en la consola del servidor
- El frontend se recarga automáticamente al hacer cambios

---

## 🆘 Solución de Problemas

### El backend no inicia:
```bash
pip install -r requirements.txt
python3 app.py
```

### El frontend no inicia:
```bash
cd sql-dashboard-visual
npm install
npm run dev
```

### Puerto en uso:
```bash
# Cambiar el puerto del backend en app.py
# O establecer variable de entorno:
PORT=5001 python3 app.py
```

---

¡Disfruta usando Datos y Cooperación! 🎉
