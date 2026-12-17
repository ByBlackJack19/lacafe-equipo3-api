const mongoose = require('mongoose');
const Producto = require('./producto.model');
const Pedido = require('../pedidos/pedido.model');
const { obtenerSiguienteTurno } = require('../pedidos/turno.service');
const { obtenerIO } = require('../socket');

const CAMPOS_PRODUCTO = ['nombre', 'descripcion', 'precio', 'categoria', 'imagenUrl', 'disponible', 'ingredientes'];
const MAX_INGREDIENTES = 12;

const normalizarTexto = (t) => t.trim().toLocaleLowerCase('es');

/** Valida una lista de ingredientes quitables: textos no vacíos, sin repetir, máximo 12. */
const validarIngredientes = (lista) => {
  if (!Array.isArray(lista)) return { error: 'El campo ingredientes debe ser una lista de textos' };
  const limpios = [];
  const vistos = new Set();
  for (const ing of lista) {
    if (typeof ing !== 'string' || ing.trim() === '' || ing.trim().length > 30) {
      return { error: 'Cada ingrediente debe ser un texto de 1 a 30 caracteres' };
    }
    const clave = normalizarTexto(ing);
    if (!vistos.has(clave)) {
      vistos.add(clave);
      limpios.push(ing.trim());
    }
  }
  if (limpios.length > MAX_INGREDIENTES) return { error: `Máximo ${MAX_INGREDIENTES} ingredientes por producto` };
  return { ingredientes: limpios };
};
const CAMPOS_TEXTO = ['nombre', 'descripcion', 'categoria', 'imagenUrl'];

const redondear = (v) => Math.round(v * 100) / 100;

const errorInterno = (res, mensaje, error) => {
  console.error(`[productos] ${mensaje}:`, error);
  return res.status(500).json({ mensaje });
};

/**
 * Valida los campos de producto que vienen en el cuerpo.
 * @param {object} body
 * @param {boolean} parcial true en PUT: solo valida los campos enviados.
 * @returns {{ error?: string, datos?: object }}
 */
const validarProducto = (body = {}, parcial = false) => {
  const datos = {};

  for (const campo of CAMPOS_TEXTO) {
    if (body[campo] === undefined) {
      if (!parcial) return { error: `El campo ${campo} es obligatorio` };
      continue;
    }
    if (typeof body[campo] !== 'string' || body[campo].trim() === '') {
      return { error: `El campo ${campo} debe ser un texto no vacío` };
    }
    datos[campo] = body[campo].trim();
  }

  if (body.precio === undefined) {
    if (!parcial) return { error: 'El campo precio es obligatorio' };
  } else {
    const precio = typeof body.precio === 'string' && body.precio.trim() !== '' ? Number(body.precio) : body.precio;
    if (typeof precio !== 'number' || !Number.isFinite(precio) || precio <= 0) {
      return { error: 'El precio debe ser un número mayor a cero' };
    }
    datos.precio = redondear(precio);
  }

  if (body.disponible !== undefined) {
    if (typeof body.disponible !== 'boolean') {
      return { error: 'El campo disponible debe ser true o false' };
    }
    datos.disponible = body.disponible;
  } else if (!parcial) {
    datos.disponible = true;
  }

  if (body.ingredientes !== undefined) {
    const { error, ingredientes } = validarIngredientes(body.ingredientes);
    if (error) return { error };
    datos.ingredientes = ingredientes;
  }

  return { datos };
};

const agruparPorCategoria = (productos) =>
  productos.reduce((acc, prod) => {
    (acc[prod.categoria] ||= []).push(prod);
    return acc;
  }, {});

/** GET /api/productos — público: solo disponibles. ?todos=true exige admin (lo verifica la ruta). */
const obtenerProductos = async (req, res) => {
  try {
    const { todos, categoria, agrupar } = req.query;
    const filtro = {};

    if (todos !== 'true') filtro.disponible = true;
    if (typeof categoria === 'string' && categoria.trim() !== '') filtro.categoria = categoria.trim();

    const productos = await Producto.find(filtro).sort({ categoria: 1, nombre: 1 }).lean();

    if (agrupar === 'true') return res.status(200).json(agruparPorCategoria(productos));
    return res.status(200).json(productos);
  } catch (error) {
    return errorInterno(res, 'Error al consultar los productos', error);
  }
};

/** POST /api/productos */
const crearProducto = async (req, res) => {
  try {
    const { error, datos } = validarProducto(req.body, false);
    if (error) return res.status(400).json({ mensaje: error });

    const nuevoProducto = await Producto.create(datos);
    return res.status(201).json(nuevoProducto);
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ mensaje: Object.values(error.errors)[0].message });
    }
    return errorInterno(res, 'Error al crear el producto', error);
  }
};

/** PUT /api/productos/:id — solo actualiza los campos enviados. */
const actualizarProducto = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ mensaje: 'El identificador del producto no es válido' });
    }

    const { error, datos } = validarProducto(req.body, true);
    if (error) return res.status(400).json({ mensaje: error });
    if (Object.keys(datos).length === 0) {
      return res.status(400).json({
        mensaje: `Envía al menos un campo para actualizar: ${CAMPOS_PRODUCTO.join(', ')}`
      });
    }

    const productoActualizado = await Producto.findByIdAndUpdate(
      id,
      { $set: datos },
      { returnDocument: 'after', runValidators: true }
    );

    if (!productoActualizado) return res.status(404).json({ mensaje: 'Producto no encontrado' });
    return res.status(200).json(productoActualizado);
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ mensaje: Object.values(error.errors)[0].message });
    }
    return errorInterno(res, 'Error al actualizar el producto', error);
  }
};

/**
 * DELETE /api/productos/:id — baja lógica (disponible: false).
 * Con ?fisico=true borra el documento, pero solo si ningún pedido lo usa (si no, 409).
 */
const eliminarProducto = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ mensaje: 'El identificador del producto no es válido' });
    }

    if (req.query.fisico === 'true') {
      const existe = await Producto.exists({ _id: id });
      if (!existe) return res.status(404).json({ mensaje: 'Producto no encontrado' });

      const usadoEnPedidos = await Pedido.exists({ 'items.productoId': id });
      if (usadoEnPedidos) {
        return res.status(409).json({
          mensaje: 'No se puede borrar: el producto aparece en pedidos. Márcalo como no disponible'
        });
      }

      const eliminado = await Producto.findByIdAndDelete(id);
      return res.status(200).json({ mensaje: 'Producto eliminado permanentemente del catálogo', producto: eliminado });
    }

    const productoDesactivado = await Producto.findByIdAndUpdate(
      id,
      { $set: { disponible: false } },
      { returnDocument: 'after' }
    );
    if (!productoDesactivado) return res.status(404).json({ mensaje: 'Producto no encontrado' });

    return res.status(200).json({ mensaje: 'Producto marcado como no disponible', producto: productoDesactivado });
  } catch (error) {
    return errorInterno(res, 'Error al desactivar el producto', error);
  }
};

/**
 * POST /api/pedidos/mostrador — pedido para público externo sin cuenta, cobrado en efectivo.
 * No toca saldo ni crea movimientos.
 */
const crearPedidoMostrador = async (req, res) => {
  try {
    const { items, nombreCliente, canal, metodoPago, usuarioId } = req.body || {};

    // Reglas canal/pago (spec §8): cualquier otra combinación es 400.
    if (canal !== undefined && canal !== 'mostrador') {
      return res.status(400).json({ mensaje: 'El canal para esta ruta debe ser exclusivamente mostrador' });
    }
    if (metodoPago !== undefined && metodoPago !== 'efectivo') {
      return res.status(400).json({ mensaje: 'Los pedidos en mostrador se cobran únicamente en efectivo' });
    }
    if (usuarioId !== undefined && usuarioId !== null) {
      return res.status(400).json({
        mensaje: 'Un pedido en mostrador es para público externo sin cuenta (usuarioId debe ser null)'
      });
    }
    if (nombreCliente !== undefined && nombreCliente !== null && typeof nombreCliente !== 'string') {
      return res.status(400).json({ mensaje: 'El nombre del cliente debe ser texto' });
    }
    if (typeof nombreCliente === 'string' && nombreCliente.trim().length > 60) {
      return res.status(400).json({ mensaje: 'El nombre del cliente admite máximo 60 caracteres' });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ mensaje: 'El pedido debe incluir al menos un producto en items' });
    }

    for (const item of items) {
      if (!item || !mongoose.isValidObjectId(item.productoId)) {
        return res.status(400).json({ mensaje: 'Cada producto del pedido necesita un identificador válido' });
      }
      if (!Number.isInteger(item.cantidad) || item.cantidad < 1) {
        return res.status(400).json({ mensaje: 'La cantidad de cada producto debe ser un número entero mayor o igual a 1' });
      }
      if (item.sin !== undefined && (!Array.isArray(item.sin) || item.sin.some((s) => typeof s !== 'string'))) {
        return res.status(400).json({ mensaje: 'El campo sin debe ser una lista de ingredientes' });
      }
    }

    // Una sola consulta para todos los productos; nombre y precio se copian del servidor (RF-3.4).
    const ids = [...new Set(items.map((i) => String(i.productoId)))];
    const productosBD = await Producto.find({ _id: { $in: ids } }).lean();
    const porId = new Map(productosBD.map((p) => [String(p._id), p]));

    const itemsProcesados = [];
    let total = 0;

    for (const item of items) {
      const producto = porId.get(String(item.productoId));
      if (!producto) {
        return res.status(404).json({ mensaje: `El producto con ID ${item.productoId} no existe` });
      }
      if (!producto.disponible) {
        return res.status(409).json({ mensaje: `El producto "${producto.nombre}" no está disponible en este momento` });
      }
      // Personalización: solo se puede quitar lo que el producto declara en `ingredientes`.
      const permitidos = new Map((producto.ingredientes || []).map((ing) => [normalizarTexto(ing), ing]));
      const sin = [];
      for (const s of item.sin || []) {
        const canonico = permitidos.get(normalizarTexto(s));
        if (!canonico) {
          return res.status(400).json({ mensaje: `"${producto.nombre}" no permite quitar "${s.trim()}"` });
        }
        if (!sin.includes(canonico)) sin.push(canonico);
      }

      total += producto.precio * item.cantidad;
      itemsProcesados.push({
        productoId: producto._id,
        nombre: producto.nombre,
        precioUnitario: producto.precio,
        cantidad: item.cantidad,
        sin
      });
    }

    const turno = await obtenerSiguienteTurno();
    const nombre = typeof nombreCliente === 'string' && nombreCliente.trim() !== '' ? nombreCliente.trim() : null;

    const nuevoPedido = await Pedido.create({
      turno,
      canal: 'mostrador',
      metodoPago: 'efectivo',
      usuarioId: null,
      nombreCliente: nombre,
      items: itemsProcesados,
      total: redondear(total),
      estado: 'recibido'
    });

    // Mismo evento y misma carga que los pedidos de la app (Eq. 4): Cocina y TV lo escuchan.
    const io = obtenerIO() || req.app.get('io');
    if (io) io.emit('pedido:nuevo', nuevoPedido.toObject());

    return res.status(201).json({
      id: nuevoPedido._id,
      turno: nuevoPedido.turno,
      canal: nuevoPedido.canal,
      metodoPago: nuevoPedido.metodoPago,
      total: nuevoPedido.total,
      estado: nuevoPedido.estado,
      saldoDespues: null,
      nombreCliente: nuevoPedido.nombreCliente,
      items: nuevoPedido.items,
      createdAt: nuevoPedido.createdAt
    });
  } catch (error) {
    return errorInterno(res, 'Error al registrar el pedido en mostrador', error);
  }
};

module.exports = {
  obtenerProductos,
  crearProducto,
  actualizarProducto,
  eliminarProducto,
  crearPedidoMostrador
};
