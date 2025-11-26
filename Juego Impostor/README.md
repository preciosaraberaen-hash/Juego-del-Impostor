Juego del Impostor - Proyecto completo (React + Socket.io)

Estructura:
- server/server.js         -> Backend (Express + Socket.io)
- client/                  -> Frontend (Vite + React)
- package.json             -> Scripts para desarrollo

Instrucciones rápidas:
1) Instala dependencias raíz:
   npm install

2) Instala dependencias del cliente:
   npm run client-install

3) Levanta el proyecto (servidor + cliente en modo dev):
   npm run dev

- El servidor escuchará en http://localhost:3000
- Vite abrirá el cliente en http://localhost:5173

Para producción: construir client con 'npm run build' dentro de client y configurar el servidor para servir la carpeta dist.