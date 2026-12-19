import { Router } from 'express';
import {
  listIncidents,
  getIncident,
  createIncident,
  updateIncident,
  deleteIncident,
  addIncidentUpdate,
} from '../controllers/incidentController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  idParamSchema,
  createIncidentSchema,
  updateIncidentSchema,
  listIncidentsQuerySchema,
  createIncidentUpdateSchema,
} from '../validators/schemas.js';

const router = Router();

router.use(requireAuth);

router
  .route('/')
  .get(validate(listIncidentsQuerySchema, 'query'), listIncidents)
  .post(validate(createIncidentSchema), createIncident);

router
  .route('/:id')
  .get(validate(idParamSchema, 'params'), getIncident)
  .patch(
    validate(idParamSchema, 'params'),
    validate(updateIncidentSchema),
    updateIncident
  )
  .delete(validate(idParamSchema, 'params'), deleteIncident);

router.post(
  '/:id/updates',
  validate(idParamSchema, 'params'),
  validate(createIncidentUpdateSchema),
  addIncidentUpdate
);

export default router;
