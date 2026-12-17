require('dotenv').config();
const http = require('http');
const mongoose = require('mongoose');
const { crearApp } = require('./src/app');
const { iniciarSocket } = require('./src/socket');

const PORT = process.env.PORT || 3000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/cafeteria_itspa';

if (process.env.AUTH_MOCK === 'true') {
  console.warn('AVISO: AUTH_MOCK=true, se aceptan tokens de prueba (mock-admin...). No usar en producción.');
}
if (!process.env.JWT_SECRET && process.env.AUTH_MOCK !== 'true') {
  console.warn('AVISO: JWT_SECRET no está definido; ninguna ruta protegida aceptará sesiones.');
}

const app = crearApp();
const server = http.createServer(app);
const io = iniciarSocket(server); // instancia única compartida
app.set('io', io);

mongoose
  .connect(MONGO_URI)
  .then(() => {
    console.log('Conectado a MongoDB correctamente');
    server.listen(PORT, () => {
      console.log(`Servidor corriendo en http://localhost:${PORT}`);
      console.log(`Swagger UI listo en http://localhost:${PORT}/api-docs`);
    });
  })
  .catch((error) => {
    console.error('Error al conectar a MongoDB:', error.message);
    process.exit(1);
  });
