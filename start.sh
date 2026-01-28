#!/bin/bash

# Script de inicio para la aplicación Datos y Cooperación

echo "🚀 Iniciando Datos y Cooperación..."
echo ""

# Verificar si Python está instalado
if ! command -v python3 &> /dev/null; then
    echo "❌ Error: Python 3 no está instalado"
    exit 1
fi

# Verificar si Node está instalado
if ! command -v node &> /dev/null; then
    echo "❌ Error: Node.js no está instalado"
    exit 1
fi

# Verificar si las dependencias de Python están instaladas
echo "📦 Verificando dependencias de Python..."
if ! python3 -c "import flask" 2>/dev/null; then
    echo "📥 Instalando dependencias de Python..."
    pip install -r requirements.txt
fi

# Verificar si las dependencias de Node están instaladas
if [ ! -d "sql-dashboard-visual/node_modules" ]; then
    echo "📥 Instalando dependencias de Node..."
    cd sql-dashboard-visual
    npm install
    cd ..
fi

echo ""
echo "✅ Dependencias verificadas"
echo ""

# Iniciar el backend en segundo plano
echo "🔧 Iniciando backend (Flask API)..."
python3 app.py &
BACKEND_PID=$!

# Esperar a que el backend esté listo
sleep 3

# Iniciar el frontend
echo "🎨 Iniciando frontend (React)..."
cd sql-dashboard-visual
npm run dev &
FRONTEND_PID=$!

cd ..

echo ""
echo "✅ Aplicación iniciada!"
echo ""
echo "📊 Backend API: http://localhost:5000"
echo "🌐 Frontend: http://localhost:5173"
echo ""
echo "🎯 Presiona Ctrl+C para detener todos los servicios"
echo ""

# Función para limpiar al salir
cleanup() {
    echo ""
    echo "🛑 Deteniendo servicios..."
    kill $BACKEND_PID 2>/dev/null
    kill $FRONTEND_PID 2>/dev/null
    exit 0
}

trap cleanup SIGINT SIGTERM

# Esperar indefinidamente
wait
