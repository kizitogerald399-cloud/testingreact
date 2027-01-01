const express = require('express');
const requireAuth = require('../../middleware/requireAuth');
const { handleSpreadsheetUpload } = require('../../middleware/upload');
const controller = require('./stock.controller');

const router = express.Router();

router.get('/stock', requireAuth, controller.listItems);
router.get('/stock/export', requireAuth, controller.exportItems);
router.post('/stock/import/preview', requireAuth, handleSpreadsheetUpload, controller.previewImport);
router.post('/stock/import', requireAuth, handleSpreadsheetUpload, controller.importItems);
router.post('/stock', requireAuth, controller.createItem);
router.put('/stock/:id', requireAuth, controller.updateItem);

module.exports = router;
