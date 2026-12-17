/**
 * Construye la app de Express sin abrir puerto ni conectar a MongoDB,
 * para poder usarla igual en index.js y en las pruebas (Supertest).
 */
const express = require('express');
const cors = require('cors');
const swaggerUi = require('swagger-ui-express');
const swaggerSpecs = require('./config/swagger');
const productosRoutes = require('./productos/productos.routes');
const { origenesPermitidos } = require('./config/cors');

const crearApp = () => {
  const app = express();

  app.use(cors({ origin: origenesPermitidos() }));
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/salud', (req, res) => res.json({ ok: true }));
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpecs));
  app.get('/api-docs.json', (req, res) => res.json(swaggerSpecs));
  app.use('/api', productosRoutes);

  app.use('/api', (req, res) => res.status(404).json({ mensaje: 'Ruta no encontrada' }));

  // JSON mal formado u otro error no controlado
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ mensaje: 'El cuerpo de la petición no es un JSON válido' });
    }
    console.error('[app] Error no controlado:', err);
    return res.status(500).json({ mensaje: 'Ocurrió un error en el servidor' });
  });

  return app;
};

module.exports = { crearApp };
