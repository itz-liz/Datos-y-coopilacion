@echo off
REM Script de inicio para Windows

echo 🚀 Iniciando Datos y Cooperación...
echo.

REM Verificar si Python está instalado
python --version >nul 2>&1
if errorlevel 1 (
    echo ❌ Error: Python no está instalado
    pause
    exit /b 1
)

REM Verificar dependencias
echo 📦 Verificando dependencias...
python -c "import flask" >nul 2>&1
if errorlevel 1 (
    echo 📥 Instalando dependencias de Python...
    pip install -r requirements.txt
)

echo.
echo ✅ Dependencias verificadas
echo.

REM Iniciar el servidor
python app.py
