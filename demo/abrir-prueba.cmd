@echo off
title Prueba local de Alma Esencial
cd /d "%~dp0.."
echo Encendiendo la tienda de prueba. Deja esta ventana abierta mientras la uses.
node demo\iniciar.mjs --abrir %*
pause
