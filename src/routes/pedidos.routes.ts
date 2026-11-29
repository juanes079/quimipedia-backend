import { Router } from 'express';
import { listar, crear, actualizarEstado, eliminar, listarBloqueados, bloquear, desbloquear } from '../controllers/pedidos.controller';
import { verificarToken } from '../middleware/auth.middleware';

const router = Router();

router.use(verificarToken);

router.get('/',                       listar);
router.post('/',                      crear);
router.get('/bloqueados',             listarBloqueados);
router.post('/bloqueados',            bloquear);
router.delete('/bloqueados/:telefono', desbloquear);
router.patch('/:id/estado',           actualizarEstado);
router.delete('/:id',                 eliminar);

export default router;
