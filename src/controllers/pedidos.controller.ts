import { Request, Response, NextFunction } from 'express';
import prisma from '../lib/prisma';
import { normalizarTelefono } from '../lib/telefono';

export const ESTADOS = ['Por confirmar', 'Nuevo', 'En preparación', 'En camino', 'Entregado', 'Cancelado'];

const texto = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
const numero = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : NaN);

export async function listar(_req: Request, res: Response, next: NextFunction) {
  try {
    const pedidos = await prisma.pedido.findMany({
      include: { items: true },
      orderBy: { createdAt: 'desc' },
    });
    res.json(pedidos);
  } catch (e) { next(e); }
}

export async function crear(req: Request, res: Response, next: NextFunction) {
  try {
    const { clienteNombre, clienteTelefono, direccion, barrio, notas, domicilio, items } = req.body ?? {};
    if (!texto(clienteNombre) || !texto(clienteTelefono) || !texto(direccion)) {
      res.status(400).json({ error: 'nombre, teléfono y dirección del cliente son requeridos' }); return;
    }
    if (!Array.isArray(items) || items.length === 0) {
      res.status(400).json({ error: 'el pedido debe tener al menos un producto' }); return;
    }
    const itemsLimpios = items.map((i: any) => ({ nombre: texto(i?.nombre), cantidad: numero(i?.cantidad), precio: numero(i?.precio) }));
    if (itemsLimpios.some(i => !i.nombre || !(i.cantidad > 0) || !(i.precio >= 0))) {
      res.status(400).json({ error: 'cada producto necesita nombre, cantidad > 0 y precio >= 0' }); return;
    }
    const dom = domicilio === undefined ? 0 : numero(domicilio);
    if (!(dom >= 0)) { res.status(400).json({ error: 'domicilio debe ser un número >= 0' }); return; }

    const pedido = await prisma.pedido.create({
      data: {
        clienteNombre: texto(clienteNombre),
        clienteTelefono: texto(clienteTelefono),
        direccion: texto(direccion),
        barrio: texto(barrio) || null,
        notas: texto(notas) || null,
        domicilio: dom,
        items: { create: itemsLimpios },
      },
      include: { items: true },
    });
    res.status(201).json(pedido);
  } catch (e) { next(e); }
}

export async function actualizarEstado(req: Request, res: Response, next: NextFunction) {
  try {
    const id = Number(req.params.id);
    const { estado } = req.body ?? {};
    if (!ESTADOS.includes(estado)) {
      res.status(400).json({ error: `estado debe ser uno de: ${ESTADOS.join(', ')}` }); return;
    }
    const existe = await prisma.pedido.findUnique({ where: { id } });
    if (!existe) { res.status(404).json({ error: 'Pedido no encontrado' }); return; }
    const pedido = await prisma.pedido.update({ where: { id }, data: { estado }, include: { items: true } });
    res.json(pedido);
  } catch (e) { next(e); }
}

export async function listarBloqueados(_req: Request, res: Response, next: NextFunction) {
  try {
    const bloqueados = await prisma.numeroBloqueado.findMany({ orderBy: { createdAt: 'desc' } });
    res.json(bloqueados.map(b => b.telefono));
  } catch (e) { next(e); }
}

export async function bloquear(req: Request, res: Response, next: NextFunction) {
  try {
    const tel = normalizarTelefono(texto(req.body?.telefono));
    if (tel.length < 7) { res.status(400).json({ error: 'teléfono no válido' }); return; }
    await prisma.numeroBloqueado.upsert({ where: { telefono: tel }, create: { telefono: tel }, update: {} });
    res.status(201).json({ telefono: tel });
  } catch (e) { next(e); }
}

export async function desbloquear(req: Request, res: Response, next: NextFunction) {
  try {
    await prisma.numeroBloqueado.deleteMany({ where: { telefono: normalizarTelefono(String(req.params.telefono)) } });
    res.status(204).send();
  } catch (e) { next(e); }
}

export async function eliminar(req: Request, res: Response, next: NextFunction) {
  try {
    const id = Number(req.params.id);
    const existe = await prisma.pedido.findUnique({ where: { id } });
    if (!existe) { res.status(404).json({ error: 'Pedido no encontrado' }); return; }
    await prisma.pedido.delete({ where: { id } });
    res.status(204).send();
  } catch (e) { next(e); }
}
