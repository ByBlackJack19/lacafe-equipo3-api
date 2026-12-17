/**
 * Orígenes permitidos para CORS y Socket.io, desde CORS_ORIGIN.
 * - Vacío o "*": cualquier origen (útil mientras los demás equipos prueban contra esta API).
 * - Lista separada por comas: solo esos frontends, p. ej.
 *   CORS_ORIGIN=https://lacafe-eq4.onrender.com,http://localhost:5173
 */
const origenesPermitidos = () => {
  const valor = (process.env.CORS_ORIGIN || '*').trim();
  if (valor === '' || valor === '*') return '*';
  const lista = valor.split(',').map((o) => o.trim().replace(/\/$/, '')).filter(Boolean);
  return lista.length === 1 ? lista[0] : lista;
};

module.exports = { origenesPermitidos };
