@echo off
chcp 65001 >nul
title Installation KNX virtuelle - Maison Schneider

:: Vérifier que Node.js est installé
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  Node.js n'est pas installe sur cet ordinateur.
  echo  Telechargez-le depuis https://nodejs.org - version LTS recommandee
  echo  puis relancez ce fichier.
  echo.
  pause
  exit /b 1
)

cd /d "%~dp005_Simulateur"
echo Installation KNX virtuelle : elle joue le role des 19 vrais appareils sur le reseau KNX/IP.
echo Lancez aussi Lancer_interface.bat, puis choisissez "Bus KNX reel" dans l'interface.
echo.
node installation_virtuelle.js
pause
