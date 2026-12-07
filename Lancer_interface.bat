@echo off
chcp 65001 >nul
title Interface KNX - Maison Schneider

:: Vérifier que Python est installé
where python >nul 2>nul
if errorlevel 1 (
  echo.
  echo  Python n'est pas installe sur cet ordinateur.
  echo  Telechargez-le depuis https://www.python.org/downloads/
  echo  Pendant l'installation, cochez "Add Python to PATH".
  echo.
  pause
  exit /b 1
)

cd /d "%~dp005_Simulateur"
echo Demarrage de l'interface KNX (synchronisee avec ETS5)...
echo Le navigateur va s'ouvrir sur http://localhost:8765
echo.
python serveur_live.py
if errorlevel 1 (
  echo.
  echo Le port 8765 est deja utilise.
  echo Si l'interface est deja ouverte, utilisez simplement http://localhost:8765
)
pause
