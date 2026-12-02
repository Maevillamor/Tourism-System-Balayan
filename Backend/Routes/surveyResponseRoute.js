import { Router } from 'express';
import { requireAuth, requireRole } from '../Middleware/auth.js';
import * as C from '../Controllers/surveyResponseController.js';

const router = Router();

router.use(requireAuth, requireRole('Admin', 'Staff'));

router.get('/', C.getAll);
router.get('/export', C.exportCsv);
router.get('/services', C.getServices);
router.get('/:id', C.getOne);

export default router;
