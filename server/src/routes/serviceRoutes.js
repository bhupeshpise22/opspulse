import { Router } from 'express';
import {
  listServices,
  getService,
  createService,
  updateService,
  deleteService,
} from '../controllers/serviceController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  idParamSchema,
  createServiceSchema,
  updateServiceSchema,
} from '../validators/schemas.js';

const router = Router();

router.use(requireAuth);

router
  .route('/')
  .get(listServices)
  .post(validate(createServiceSchema), createService);

router
  .route('/:id')
  .get(validate(idParamSchema, 'params'), getService)
  .patch(
    validate(idParamSchema, 'params'),
    validate(updateServiceSchema),
    updateService
  )
  .delete(validate(idParamSchema, 'params'), deleteService);

export default router;
