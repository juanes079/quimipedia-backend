import { Request, Response, NextFunction } from 'express';

// shortcut: contador en memoria, se reinicia al reiniciar el servidor y no sirve con varias instancias; pasar a Redis si se escala.
export function limitePorIp(maximo: number, ventanaMs: number) {
  const golpes = new Map<string, number[]>();
  return (req: Request, res: Response, next: NextFunction): void => {
    const ahora = Date.now();
    const ip = req.ip ?? 'desconocida';
    const recientes = (golpes.get(ip) ?? []).filter(t => ahora - t < ventanaMs);
    if (recientes.length >= maximo) {
      res.status(429).json({ error: 'Has enviado muchos pedidos seguidos. Espera unos minutos o escríbenos por WhatsApp.' });
      return;
    }
    recientes.push(ahora);
    golpes.set(ip, recientes);
    if (golpes.size > 10000) golpes.clear(); // evita que la memoria crezca sin límite
    next();
  };
}
