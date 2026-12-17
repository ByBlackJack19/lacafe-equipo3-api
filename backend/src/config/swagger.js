const path = require('path');
const swaggerJsdoc = require('swagger-jsdoc');

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'API La Café - Módulo 3 (Productos, menú y mostrador)',
      version: '1.5.0',
      description: 'Gestión de productos, menú público y pedidos en mostrador cobrados en efectivo.',
      contact: {
        name: 'Equipo 3: Román Zaragoza Ramírez y Javier Emmanuel Contreras Guzmán'
      }
    },
    // En Render, RENDER_EXTERNAL_URL trae la URL pública (https://...onrender.com).
    servers: [
      process.env.RENDER_EXTERNAL_URL
        ? { url: process.env.RENDER_EXTERNAL_URL, description: 'Servidor en Render' }
        : { url: `http://localhost:${process.env.PORT || 3000}`, description: 'Servidor local' }
    ]
  },
  // Ruta absoluta: funciona aunque el servidor se arranque desde otra carpeta.
  apis: [path.join(__dirname, '..', 'productos', '*.routes.js').replace(/\\/g, '/')]
};

module.exports = swaggerJsdoc(options);
