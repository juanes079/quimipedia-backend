import { Request, Response, NextFunction } from 'express';
import prisma from '../lib/prisma';
import { normalizarTelefono } from '../lib/telefono';

const METODOS_PAGO = ['Efectivo', 'Nequi o transferencia'];
const MAX_ITEMS = 30;
const MAX_CANTIDAD = 100;

const texto = (v: unknown, max: number): string | null => {
  if (typeof v !== 'string') return null;
  const t = v.trim();
  return t.length <= max ? t : null;
};

// Solo nombre y precio: los ingredientes (las fórmulas) nunca salen por aquí.
export async function listarProductos(_req: Request, res: Response, next: NextFunction) {
  try {
    const productos = await prisma.producto.findMany({
      where: { precioVenta: { gt: 0 }, visibleEnPedidos: true },
      select: { id: true, nombre: true, tipo: true, color: true, precioVenta: true },
      orderBy: { nombre: 'asc' },
    });
    res.json(productos);
  } catch (e) { next(e); }
}

async function verificarTurnstile(token: unknown, ip: string | undefined): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET;
  if (!secret) return true; // shortcut: sin TURNSTILE_SECRET no hay captcha, solo límite por IP; configurarlo en Railway
  if (typeof token !== 'string' || !token) return false;
  try {
    const body = new URLSearchParams({ secret, response: token, ...(ip ? { remoteip: ip } : {}) });
    const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body });
    const data = await r.json() as { success?: boolean };
    return data.success === true;
  } catch {
    return false;
  }
}

export async function crearPedido(req: Request, res: Response, next: NextFunction) {
  try {
    const b = req.body ?? {};
    const nombre    = texto(b.clienteNombre, 100);
    const telefono  = texto(b.clienteTelefono, 20);
    const direccion = texto(b.direccion, 200);
    const barrio    = texto(b.barrio, 100);
    const notas     = b.notas === undefined || b.notas === null ? '' : texto(b.notas, 300);
    const telNorm   = telefono ? normalizarTelefono(telefono) : '';

    if (!nombre || !direccion || !barrio || notas === null || !/^\d{10}$/.test(telNorm)) {
      res.status(400).json({ error: 'Revisa tus datos: nombre, WhatsApp de 10 dígitos, dirección y barrio son obligatorios.' }); return;
    }
    if (!METODOS_PAGO.includes(b.metodoPago)) {
      res.status(400).json({ error: 'Elige cómo vas a pagar.' }); return;
    }
    if (!Array.isArray(b.items) || b.items.length === 0 || b.items.length > MAX_ITEMS) {
      res.status(400).json({ error: 'Agrega al menos un producto.' }); return;
    }
    const pedidos = b.items.map((i: any) => ({ productoId: Number(i?.productoId), cantidad: Number(i?.cantidad) }));
    if (pedidos.some((i: any) => !Number.isInteger(i.productoId) || !Number.isInteger(i.cantidad) || i.cantidad < 1 || i.cantidad > MAX_CANTIDAD)) {
      res.status(400).json({ error: 'Cantidad no válida.' }); return;
    }

    if (!(await verificarTurnstile(b.turnstileToken, req.ip))) {
      res.status(400).json({ error: 'No pudimos verificar que no eres un robot. Recarga la página e inténtalo de nuevo.' }); return;
    }

    if (await prisma.numeroBloqueado.findUnique({ where: { telefono: telNorm } })) {
      res.status(403).json({ error: 'No pudimos recibir tu pedido. Escríbenos por WhatsApp.' }); return;
    }

    // El precio sale de la base de datos, nunca del navegador.
    const ids = [...new Set(pedidos.map((i: any) => i.productoId))] as number[];
    const productos = await prisma.producto.findMany({ where: { id: { in: ids }, precioVenta: { gt: 0 }, visibleEnPedidos: true } });
    if (productos.length !== ids.length) {
      res.status(400).json({ error: 'Algún producto ya no está disponible. Recarga la página.' }); return;
    }
    const porId = new Map(productos.map(p => [p.id, p]));

    const pedido = await prisma.pedido.create({
      data: {
        clienteNombre: nombre,
        clienteTelefono: telNorm,
        direccion,
        barrio,
        notas: notas || null,
        metodoPago: b.metodoPago,
        domicilio: 0,
        estado: 'Por confirmar',
        origen: 'web',
        items: { create: pedidos.map((i: any) => ({ nombre: porId.get(i.productoId)!.nombre, cantidad: i.cantidad, precio: porId.get(i.productoId)!.precioVenta! })) },
      },
      select: { id: true },
    });
    res.status(201).json({ id: pedido.id });
  } catch (e) { next(e); }
}
