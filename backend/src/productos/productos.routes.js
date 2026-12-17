const express = require('express');
const {
  obtenerProductos,
  crearProducto,
  actualizarProducto,
  eliminarProducto,
  crearPedidoMostrador
} = require('./productos.controller');
// Al integrar: cambiar este import por el middleware compartido del Equipo 1 (misma interfaz).
const { soloAdmin } = require('../middleware/auth');

const router = express.Router();

/** `?todos=true` incluye no disponibles: solo la administradora. Sin ese parámetro es público. */
const adminSiPideTodos = (req, res, next) => {
  if (req.query.todos !== 'true') return next();
  const [verificarToken, verificarRolAdmin] = soloAdmin;
  return verificarToken(req, res, (err) => (err ? next(err) : verificarRolAdmin(req, res, next)));
};

/**
 * @swagger
 * components:
 *   securitySchemes:
 *     bearerAuth:
 *       type: http
 *       scheme: bearer
 *       bearerFormat: JWT
 *       description: >
 *         Token JWT emitido por el login del Equipo 1. En desarrollo, con AUTH_MOCK=true en .env,
 *         se aceptan los tokens de prueba mock-admin, mock-estudiante y mock-cocina.
 *   responses:
 *     NoAutenticado:
 *       description: Sin sesión o token inválido
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/Error' }
 *           example: { mensaje: "Debes iniciar sesión para realizar esta acción" }
 *     SinPermiso:
 *       description: El rol de la sesión no es admin
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/Error' }
 *           example: { mensaje: "No tienes permiso para realizar esta acción" }
 *     IdInvalido:
 *       description: Identificador mal formado o datos inválidos
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/Error' }
 *           example: { mensaje: "El identificador del producto no es válido" }
 *     NoEncontrado:
 *       description: El producto no existe
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/Error' }
 *           example: { mensaje: "Producto no encontrado" }
 *   schemas:
 *     Error:
 *       type: object
 *       properties:
 *         mensaje: { type: string }
 *     Producto:
 *       type: object
 *       required: [nombre, descripcion, precio, categoria, imagenUrl]
 *       properties:
 *         _id: { type: string, readOnly: true, description: ID autogenerado en MongoDB }
 *         nombre: { type: string }
 *         descripcion: { type: string }
 *         precio: { type: number, format: float, minimum: 0.01, description: Pesos con dos decimales }
 *         categoria: { type: string, description: "Tortas, Bebidas, Desayunos, Postres, Snacks..." }
 *         imagenUrl: { type: string }
 *         disponible: { type: boolean, default: true }
 *         ingredientes:
 *           type: array
 *           items: { type: string }
 *           description: Ingredientes que el cliente puede pedir quitar (campo aditivo, propuesta P-4)
 *         createdAt: { type: string, format: date-time, readOnly: true }
 *         updatedAt: { type: string, format: date-time, readOnly: true }
 *       example:
 *         _id: "6750f1c2a1b2c3d4e5f60718"
 *         nombre: "Torta de Jamón con Queso"
 *         descripcion: "Telera artesanal con jamón de pavo, queso panela, aguacate y jitomate"
 *         precio: 45.00
 *         categoria: "Tortas"
 *         imagenUrl: "https://lacafe.itspa.edu.mx/img/torta-jamon.jpg"
 *         disponible: true
 *         ingredientes: ["Cebolla", "Jitomate", "Mayonesa", "Aguacate"]
 *     ProductoInput:
 *       type: object
 *       properties:
 *         nombre: { type: string }
 *         descripcion: { type: string }
 *         precio: { type: number, format: float, minimum: 0.01 }
 *         categoria: { type: string }
 *         imagenUrl: { type: string }
 *         disponible: { type: boolean }
 *         ingredientes:
 *           type: array
 *           maxItems: 12
 *           items: { type: string, maxLength: 30 }
 *       example:
 *         nombre: "Agua de Jamaica"
 *         descripcion: "Vaso de 500 ml, natural"
 *         precio: 18.00
 *         categoria: "Bebidas"
 *         imagenUrl: "https://lacafe.itspa.edu.mx/img/jamaica.jpg"
 *         disponible: true
 *     PedidoMostradorInput:
 *       type: object
 *       required: [items]
 *       properties:
 *         nombreCliente:
 *           type: string
 *           maxLength: 60
 *           description: Nombre opcional del cliente externo para llamarlo al entregar
 *         items:
 *           type: array
 *           minItems: 1
 *           items:
 *             type: object
 *             required: [productoId, cantidad]
 *             properties:
 *               productoId: { type: string }
 *               cantidad: { type: integer, minimum: 1 }
 *               sin:
 *                 type: array
 *                 items: { type: string }
 *                 description: Ingredientes a quitar; deben estar en ingredientes del producto (si no, 400)
 *       example:
 *         nombreCliente: "Maestro Roberto"
 *         items:
 *           - productoId: "6750f1c2a1b2c3d4e5f60718"
 *             cantidad: 1
 *             sin: ["Cebolla"]
 *           - productoId: "6750f1c2a1b2c3d4e5f6071a"
 *             cantidad: 1
 *     PedidoMostradorRespuesta:
 *       type: object
 *       properties:
 *         id: { type: string }
 *         turno: { type: integer }
 *         canal: { type: string, enum: [mostrador] }
 *         metodoPago: { type: string, enum: [efectivo] }
 *         total: { type: number, format: float }
 *         estado: { type: string, enum: [recibido] }
 *         saldoDespues: { type: number, nullable: true }
 *         nombreCliente: { type: string, nullable: true }
 *         items:
 *           type: array
 *           items:
 *             type: object
 *             properties:
 *               productoId: { type: string }
 *               nombre: { type: string }
 *               precioUnitario: { type: number }
 *               cantidad: { type: integer }
 *               sin: { type: array, items: { type: string } }
 *         createdAt: { type: string, format: date-time }
 *       example:
 *         id: "6750f2d9a1b2c3d4e5f60801"
 *         turno: 13
 *         canal: "mostrador"
 *         metodoPago: "efectivo"
 *         total: 65.00
 *         estado: "recibido"
 *         saldoDespues: null
 *         nombreCliente: "Maestro Roberto"
 *         items:
 *           - { productoId: "6750f1c2a1b2c3d4e5f60718", nombre: "Torta de Jamón con Queso", precioUnitario: 45.00, cantidad: 1, sin: ["Cebolla"] }
 *           - { productoId: "6750f1c2a1b2c3d4e5f6071a", nombre: "Café de Olla", precioUnitario: 20.00, cantidad: 1, sin: [] }
 *         createdAt: "2026-12-05T17:32:10.000Z"
 */

/**
 * @swagger
 * tags:
 *   - name: Productos
 *     description: Catálogo de productos y menú de estudiantes (Equipo 3)
 *   - name: Pedidos en Mostrador
 *     description: Pedidos para público externo sin cuenta, cobrados en efectivo (Equipo 3)
 */

/**
 * @swagger
 * /api/productos:
 *   get:
 *     summary: Menú público (solo disponibles) o catálogo completo para la administradora
 *     description: >
 *       Sin token devuelve solo productos disponibles (RF-3.3). Con `todos=true` incluye los no
 *       disponibles y exige sesión de administradora.
 *     tags: [Productos]
 *     security: [{}, { bearerAuth: [] }]
 *     parameters:
 *       - in: query
 *         name: todos
 *         schema: { type: boolean }
 *         description: true para incluir no disponibles (solo admin)
 *       - in: query
 *         name: categoria
 *         schema: { type: string }
 *         description: Filtrar por categoría (ej. Tortas, Bebidas)
 *       - in: query
 *         name: agrupar
 *         schema: { type: boolean }
 *         description: true para agrupar por categoría
 *     responses:
 *       200:
 *         description: Lista de productos, o un objeto { categoria → productos[] } si agrupar=true
 *         content:
 *           application/json:
 *             schema:
 *               oneOf:
 *                 - type: array
 *                   items: { $ref: '#/components/schemas/Producto' }
 *                 - type: object
 *                   additionalProperties:
 *                     type: array
 *                     items: { $ref: '#/components/schemas/Producto' }
 *       401: { $ref: '#/components/responses/NoAutenticado' }
 *       403: { $ref: '#/components/responses/SinPermiso' }
 */
router.get('/productos', adminSiPideTodos, obtenerProductos);

/**
 * @swagger
 * /api/productos:
 *   post:
 *     summary: Crea un producto (solo administradora)
 *     tags: [Productos]
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/ProductoInput' }
 *     responses:
 *       201:
 *         description: Producto creado
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Producto' }
 *       400:
 *         description: Datos inválidos o incompletos
 *         content:
 *           application/json:
 *             example: { mensaje: "El precio debe ser un número mayor a cero" }
 *       401: { $ref: '#/components/responses/NoAutenticado' }
 *       403: { $ref: '#/components/responses/SinPermiso' }
 */
router.post('/productos', ...soloAdmin, crearProducto);

/**
 * @swagger
 * /api/productos/{id}:
 *   put:
 *     summary: Actualiza datos, precio o disponibilidad (solo administradora)
 *     description: Solo se modifican los campos enviados. Un cambio de precio no altera pedidos anteriores (RF-3.4).
 *     tags: [Productos]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/ProductoInput' }
 *           examples:
 *             cambiarPrecio: { value: { precio: 48.50 } }
 *             reactivar: { value: { disponible: true } }
 *     responses:
 *       200:
 *         description: Producto actualizado
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Producto' }
 *       400: { $ref: '#/components/responses/IdInvalido' }
 *       401: { $ref: '#/components/responses/NoAutenticado' }
 *       403: { $ref: '#/components/responses/SinPermiso' }
 *       404: { $ref: '#/components/responses/NoEncontrado' }
 */
router.put('/productos/:id', ...soloAdmin, actualizarProducto);

/**
 * @swagger
 * /api/productos/{id}:
 *   delete:
 *     summary: Baja lógica de un producto (solo administradora)
 *     description: >
 *       Marca `disponible: false` (RF-3.2). Con `fisico=true` borra el documento solo si ningún
 *       pedido lo contiene; si aparece en pedidos responde 409.
 *     tags: [Productos]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *       - in: query
 *         name: fisico
 *         schema: { type: boolean }
 *     responses:
 *       200:
 *         description: Producto desactivado (o eliminado)
 *         content:
 *           application/json:
 *             example: { mensaje: "Producto marcado como no disponible", producto: { nombre: "Café de Olla", disponible: false } }
 *       400: { $ref: '#/components/responses/IdInvalido' }
 *       401: { $ref: '#/components/responses/NoAutenticado' }
 *       403: { $ref: '#/components/responses/SinPermiso' }
 *       404: { $ref: '#/components/responses/NoEncontrado' }
 *       409:
 *         description: El producto aparece en pedidos y no se puede borrar físicamente
 *         content:
 *           application/json:
 *             example: { mensaje: "No se puede borrar: el producto aparece en pedidos. Márcalo como no disponible" }
 */
router.delete('/productos/:id', ...soloAdmin, eliminarProducto);

/**
 * @swagger
 * /api/pedidos/mostrador:
 *   post:
 *     summary: Pedido en mostrador para público externo, solo efectivo (solo administradora)
 *     description: >
 *       `canal` = mostrador, `metodoPago` = efectivo y `usuarioId` = null los fija el servidor. Si el
 *       cuerpo trae otro canal, otro método de pago o un usuarioId, responde 400. El total y el turno
 *       los calcula el servidor; emite `pedido:nuevo` por Socket.io.
 *     tags: [Pedidos en Mostrador]
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/PedidoMostradorInput' }
 *     responses:
 *       201:
 *         description: Pedido creado en estado recibido con turno asignado
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/PedidoMostradorRespuesta' }
 *       400:
 *         description: Datos inválidos, canal/método de pago no permitido o usuarioId presente
 *         content:
 *           application/json:
 *             examples:
 *               saldo: { value: { mensaje: "Los pedidos en mostrador se cobran únicamente en efectivo" } }
 *               canal: { value: { mensaje: "El canal para esta ruta debe ser exclusivamente mostrador" } }
 *               cantidad: { value: { mensaje: "La cantidad de cada producto debe ser un número entero mayor o igual a 1" } }
 *               sinNoPermitido: { value: { mensaje: "\"Café de Olla\" no permite quitar \"Cebolla\"" } }
 *       401: { $ref: '#/components/responses/NoAutenticado' }
 *       403: { $ref: '#/components/responses/SinPermiso' }
 *       404:
 *         description: Algún producto no existe
 *         content:
 *           application/json:
 *             example: { mensaje: "El producto con ID 6750f1c2a1b2c3d4e5f60799 no existe" }
 *       409:
 *         description: Algún producto no está disponible
 *         content:
 *           application/json:
 *             example: { mensaje: "El producto \"Pay de Queso con Zarzamora\" no está disponible en este momento" }
 */
// Al integrar: registrar esta ruta ANTES de cualquier /api/pedidos/:id del Equipo 4.
router.post('/pedidos/mostrador', ...soloAdmin, crearPedidoMostrador);

module.exports = router;
