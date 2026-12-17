const mongoose = require('mongoose');

const productoSchema = new mongoose.Schema(
  {
    nombre: {
      type: String,
      required: [true, 'El nombre del producto es obligatorio'],
      trim: true
    },
    descripcion: {
      type: String,
      required: [true, 'La descripción es obligatoria'],
      trim: true
    },
    precio: {
      type: Number,
      required: [true, 'El precio es obligatorio'],
      min: [0.01, 'El precio debe ser mayor a cero'],
      set: (v) => Math.round(v * 100) / 100
    },
    categoria: {
      type: String,
      required: [true, 'La categoría es obligatoria'],
      trim: true
    },
    imagenUrl: {
      type: String,
      required: [true, 'La URL de la imagen es obligatoria'],
      trim: true
    },
    disponible: {
      type: Boolean,
      default: true
    },
    // Campo nuevo (aditivo): ingredientes que el cliente puede pedir quitar, p. ej. ["Cebolla", "Jitomate"]
    ingredientes: {
      type: [{ type: String, trim: true }],
      default: []
    }
  },
  {
    timestamps: true,
    versionKey: false
  }
);

module.exports = mongoose.models.Producto || mongoose.model('Producto', productoSchema, 'productos');
