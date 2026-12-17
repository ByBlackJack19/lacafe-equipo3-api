/**
 * Instancia ÚNICA de Socket.io para todo el sistema (Cocina, TV, Pedidos y Mostrador emiten por aquí).
 * Al integrar: si el repositorio común ya tiene su propio módulo socket, usar ese y borrar este.
 */
const { Server } = require('socket.io');
const { origenesPermitidos } = require('./config/cors');

let io = null;

const iniciarSocket = (servidorHttp, opciones = {}) => {
  if (io) return io;
  io = new Server(servidorHttp, { cors: { origin: origenesPermitidos() }, ...opciones });
  return io;
};

const obtenerIO = () => io;

module.exports = { iniciarSocket, obtenerIO };
