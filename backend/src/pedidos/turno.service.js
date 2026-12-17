/**
 * Servicio común de turno diario (propuesta para el Eq. 4, dueño de `pedidos`).
 *
 * Debe ser LA MISMA función para el pedido de la app y el de mostrador, para que los dos canales
 * compartan el consecutivo. Usa un contador atómico (findOneAndUpdate + $inc + upsert), así dos
 * pedidos simultáneos nunca reciben el mismo número.
 *
 * El día se calcula en America/Mexico_City para que el turno no se reinicie a las 18:00 si el
 * servidor o Atlas corren en UTC.
 */
const Contador = require('./contador.model');

const ZONA_HORARIA = 'America/Mexico_City';

const formatoDia = new Intl.DateTimeFormat('en-CA', {
  timeZone: ZONA_HORARIA,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit'
});

/** Devuelve "AAAA-MM-DD" del día en la Ciudad de México. */
const claveDelDia = (fecha = new Date()) => formatoDia.format(fecha);

/** Siguiente turno del día (1, 2, 3...). Se reinicia solo al cambiar la fecha. */
const obtenerSiguienteTurno = async (fecha = new Date()) => {
  const _id = `turno-${claveDelDia(fecha)}`;
  for (let intento = 0; intento < 3; intento += 1) {
    try {
      const contador = await Contador.findOneAndUpdate(
        { _id },
        { $inc: { valor: 1 } },
        { upsert: true, returnDocument: 'after' }
      ).lean();
      return contador.valor;
    } catch (error) {
      // Dos upserts simultáneos del primer pedido del día pueden chocar (E11000): se reintenta.
      if (error.code !== 11000) throw error;
    }
  }
  throw new Error('No se pudo asignar el turno');
};

module.exports = { obtenerSiguienteTurno, claveDelDia, ZONA_HORARIA };
