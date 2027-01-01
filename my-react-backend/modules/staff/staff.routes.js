const express = require('express');
const requireAuth = require('../../middleware/requireAuth');
const { handleSpreadsheetUpload } = require('../../middleware/upload');
const controller = require('./staff.controller');

const router = express.Router();

router.get('/staff/export', requireAuth, controller.exportStaff);
router.post('/staff/import/preview', requireAuth, handleSpreadsheetUpload, controller.previewImport);
router.post('/staff/import', requireAuth, handleSpreadsheetUpload, controller.importStaff);
router.get('/staff', requireAuth, controller.listStaff);
router.post('/staff', requireAuth, controller.createStaff);
router.put('/staff/:id', requireAuth, controller.updateStaff);
router.delete('/staff/:id', requireAuth, controller.deleteStaff);

module.exports = router;
