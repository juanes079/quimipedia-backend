import { Router } from 'express';
import { listarProductos, crearPedido } from '../controllers/publico.controller';
import { limitePorIp } from '../middleware/limite.middleware';

// Rutas SIN login: la página donde los clientes hacen sus pedidos.
const router = Router();

router.get('/productos', limitePorIp(60, 60_000), listarProductos);
router.post('/pedidos',  limitePorIp(5, 10 * 60_000), crearPedido);

export default router;
