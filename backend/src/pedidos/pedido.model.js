/**
 * COPIA TEMPORAL del esquema de `pedidos`. El dueño es el Equipo 4.
 * Al integrar en el repositorio común: borrar este archivo y cambiar los imports al modelo del Eq. 4.
 * El `mongoose.models.Pedido ||` evita OverwriteModelError si el modelo del Eq. 4 ya se registró.
 */
const mongoose = require('mongoose');

const redondear = (v) => Math.round(v * 100) / 100;

const itemPedidoSchema = new mongoose.Schema(
  {
    productoId: { type: mongoose.Schema.Types.ObjectId, ref: 'Producto', required: true },
    nombre: { type: String, required: true },
    precioUnitario: { type: Number, required: true, set: redondear },
    cantidad: {
      type: Number,
      required: true,
      min: [1, 'La cantidad mínima es 1'],
      validate: { validator: Number.isInteger, message: 'La cantidad debe ser un número entero' }
    },
    // Campo nuevo (aditivo, propuesta P-4): ingredientes que el cliente pidió quitar. Cocina muestra «sin cebolla».
    sin: { type: [String], default: [] }
  },
  { _id: false }
);

const pedidoSchema = new mongoose.Schema(
  {
    turno: { type: Number, required: true },
    canal: { type: String, enum: ['app', 'mostrador'], required: true },
    metodoPago: { type: String, enum: ['saldo', 'efectivo'], required: true },
    usuarioId: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario', default: null },
    nombreCliente: { type: String, trim: true, default: null },
    items: {
      type: [itemPedidoSchema],
      validate: [(val) => val.length > 0, 'El pedido debe tener al menos un producto']
    },
    total: { type: Number, required: true, set: redondear },
    estado: {
      type: String,
      enum: ['recibido', 'en_preparacion', 'listo', 'entregado', 'cancelado'],
      default: 'recibido'
    }
  },
  { timestamps: true, versionKey: false }
);

module.exports = mongoose.models.Pedido || mongoose.model('Pedido', pedidoSchema, 'pedidos');
