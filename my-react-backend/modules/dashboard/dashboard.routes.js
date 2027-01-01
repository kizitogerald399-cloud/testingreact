const express = require('express');
const requireAuth = require('../../middleware/requireAuth');
const controller = require('./dashboard.controller');

const router = express.Router();

router.get('/users', requireAuth, controller.listUsers);

module.exports = router;
