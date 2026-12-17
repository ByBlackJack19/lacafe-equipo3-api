/**
 * Middleware de autenticación y roles.
 *
 * IMPORTANTE: el dueño del middleware real es el Equipo 1 (RF-1.6). Este archivo expone la misma
 * interfaz (`req.usuario = { id, rol }`) para que el día de la integración solo se cambie el import
 * por el del Eq. 1 sin tocar las rutas.
 *
 * - Modo normal: valida un JWT (encabezado `Authorization: Bearer <token>`) firmado con JWT_SECRET.
 * - Modo simulado: SOLO si `AUTH_MOCK=true` en `.env` acepta además los tokens de prueba
 *   `mock-admin`, `mock-estudiante` y `mock-cocina`. Nunca está activo por defecto.
 */
const jwt = require('jsonwebtoken');

const ROLES_MOCK = ['admin', 'estudiante', 'cocina'];
const ID_MOCK = '000000000000000000000001';

const mockActivo = () => process.env.AUTH_MOCK === 'true';

const extraerToken = (req) => {
  const encabezado = req.headers.authorization || '';
  const [tipo, token] = encabezado.split(' ');
  if (tipo !== 'Bearer' || !token) return null;
  return token.trim();
};

const decodificarToken = (token) => {
  if (mockActivo()) {
    const coincidencia = /^mock-(\w+)$/.exec(token);
    if (coincidencia && ROLES_MOCK.includes(coincidencia[1])) {
      return { id: ID_MOCK, rol: coincidencia[1] };
    }
  }

  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET no configurado');
  }
  const datos = jwt.verify(token, process.env.JWT_SECRET);
  return { id: datos.id || datos._id || datos.sub, rol: datos.rol };
};

/** 401 si no hay sesión válida. Deja `req.usuario = { id, rol }`. */
const verificarToken = (req, res, next) => {
  const token = extraerToken(req);
  if (!token) {
    return res.status(401).json({ mensaje: 'Debes iniciar sesión para realizar esta acción' });
  }
  try {
    req.usuario = decodificarToken(token);
    if (!req.usuario.rol) {
      return res.status(401).json({ mensaje: 'La sesión no es válida. Vuelve a iniciar sesión' });
    }
    return next();
  } catch {
    return res.status(401).json({ mensaje: 'La sesión expiró o no es válida. Vuelve a iniciar sesión' });
  }
};

/** 403 si el rol de la sesión no está en la lista. Usar después de verificarToken. */
const verificarRol = (...roles) => (req, res, next) => {
  if (!req.usuario || !roles.includes(req.usuario.rol)) {
    return res.status(403).json({ mensaje: 'No tienes permiso para realizar esta acción' });
  }
  return next();
};

const soloAdmin = [verificarToken, verificarRol('admin')];

module.exports = { verificarToken, verificarRol, soloAdmin };
