# Datos y Cooperación

Sistema completo para procesar, analizar y visualizar datos de múltiples fuentes con detección automática de relaciones entre tablas.

## 🚀 Inicio Rápido

### Iniciar la aplicación completa:

```bash
# Linux/Mac
./start.sh

# Windows
start.bat

# Manual
python3 app.py          # Backend en puerto 5000
cd sql-dashboard-visual && npm run dev  # Frontend en puerto 8080
```

### Acceder a la aplicación:

- **🌐 Aplicación Web**: http://localhost:8080
- **📊 API Backend**: http://localhost:5000/api
- **📋 Documentación API**: http://localhost:5000

---

## Características

- ✅ Sube cualquier tipo de archivo (CSV, Excel, JSON, XML, Parquet, TSV, TXT)
- 🔍 Detecta automáticamente relaciones entre tablas basándose en datos comunes
- 🔗 Genera consultas JOIN automáticas
- 📊 Base de datos SQLite local para almacenamiento
- 🎯 Genera scripts SQL para creación de tablas
- 📈 Interfaz web para visualización (React + TypeScript)

## Instalación

### Requisitos previos

- Python 3.8+
- Node.js 16+ (para la interfaz web)

### Configuración del backend

```bash
# Instalar dependencias de Python
pip install -r requirements.txt
```

### Configuración del frontend

```bash
cd sql-dashboard-visual
npm install
```

## Uso

### Subir archivos a la base de datos

```bash
# Subir un solo archivo
python upload_data.py datos.csv

# Subir múltiples archivos (detecta relaciones automáticamente)
python upload_data.py ventas.xlsx clientes.json productos.csv
```

El script:
1. Lee el archivo (soporta CSV, Excel, JSON, XML, Parquet, etc.)
2. Limpia y normaliza los datos
3. Genera el SQL de creación de tabla automáticamente
4. Crea la tabla en la base de datos local
5. Inserta los datos
6. Si hay 2+ tablas, detecta relaciones automáticamente
7. Genera consultas JOIN sugeridas

### Ejemplo de salida

```
📁 Procesando: ventas.xlsx
✅ Subida exitosa!
   Tabla: ventas
   Filas: 1250
   Columnas: 8
   Tiempo: 345.23ms

   SQL generado:
   CREATE TABLE IF NOT EXISTS ventas (
       id INTEGER PRIMARY KEY AUTOINCREMENT,
       fecha TIMESTAMP,
       producto_id INTEGER,
       cantidad INTEGER,
       precio REAL,
       total REAL
   );

🔍 Buscando relaciones entre tablas...

-- JOIN entre ventas y productos
-- Relación: one-to-many (95.3% de coincidencia)
SELECT 
    t1.*,
    t2.*
FROM ventas t1
INNER JOIN productos t2 
    ON t1.producto_id = t2.id;
```

### Iniciar la interfaz web

```bash
cd sql-dashboard-visual
npm run dev
```

## Estructura del proyecto

```
.
├── database/
│   ├── schema.sql          # Esquema de la base de datos
│   └── local_data.db       # Base de datos SQLite (se crea automáticamente)
├── sql-dashboard-visual/   # Interfaz web React
│   ├── src/
│   │   ├── components/     # Componentes UI
│   │   ├── pages/          # Páginas
│   │   └── lib/            # Utilidades
│   └── package.json
├── upload_data.py          # Script principal de subida
└── requirements.txt        # Dependencias Python
```

## Tipos de archivos soportados

| Formato | Extensión | Notas |
|---------|-----------|-------|
| CSV | `.csv` | Detecta delimitadores automáticamente |
| Excel | `.xlsx`, `.xls` | Soporta múltiples hojas |
| JSON | `.json` | Soporta JSON lines |
| XML | `.xml` | - |
| Parquet | `.parquet` | - |
| Texto delimitado | `.txt`, `.tsv` | Detecta tabuladores |

## Detección de relaciones

El sistema analiza automáticamente:
- **Valores comunes** entre columnas de diferentes tablas
- **Cardinalidad** (one-to-one, one-to-many, many-to-many)
- **Porcentaje de coincidencia** de valores
- **Nombres similares** de columnas

Genera:
- Consultas JOIN optimizadas
- Visualización de relaciones
- Metadatos de calidad de relación

## Base de datos

La base de datos SQLite local incluye:

### Tablas de sistema

- `datasets` - Metadatos de tablas subidas
- `columns_metadata` - Información de columnas
- `table_relationships` - Relaciones detectadas
- `query_history` - Historial de consultas

### Tablas de datos

Cada archivo subido crea su propia tabla con:
- ID autoincremental
- Columnas según el archivo original
- Tipos de datos detectados automáticamente

## API del script

```python
from upload_data import DataUploader

# Crear uploader
uploader = DataUploader("database/local_data.db")

# Subir archivo
result = uploader.upload_file("datos.csv")

# Detectar relaciones entre dos tablas
uploader.save_relationships(table1_id=1, table2_id=2)

# Generar query JOIN
join_sql = uploader.generate_join_query(table1_id=1, table2_id=2)

# Obtener todos los datasets
datasets = uploader.get_all_datasets()

uploader.close()
```

## Licencia

Ver archivo [LICENSE](LICENSE)