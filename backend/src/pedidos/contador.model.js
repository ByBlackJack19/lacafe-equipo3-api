/**
 * Colección auxiliar `contadores` para el turno diario atómico.
 * CONTRATO NUEVO: propuesto en docs/propuestas-contrato.md (pendiente de acuerdo con el Eq. 4).
 * Documento: { _id: "turno-2026-12-05", valor: 13 }
 */
const mongoose = require('mongoose');

const contadorSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    valor: { type: Number, required: true, default: 0 }
  },
  { versionKey: false }
);

module.exports = mongoose.models.Contador || mongoose.model('Contador', contadorSchema, 'contadores');
