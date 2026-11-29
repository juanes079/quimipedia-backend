import { Router } from 'express';
import { listar, crear, actualizarEstado, eliminar } from '../controllers/pedidos.controller';
import { verificarToken } from '../middleware/auth.middleware';

const router = Router();

router.use(verificarToken);

router.get('/',             listar);
router.post('/',            crear);
router.patch('/:id/estado', actualizarEstado);
router.delete('/:id',       eliminar);

export default router;
