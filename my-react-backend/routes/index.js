const express = require('express');
const authRoutes = require('../modules/auth/auth.routes');
const dashboardRoutes = require('../modules/dashboard/dashboard.routes');
const staffRoutes = require('../modules/staff/staff.routes');
const stockRoutes = require('../modules/stock/stock.routes');

const router = express.Router();

router.use(authRoutes);
router.use(dashboardRoutes);
router.use(staffRoutes);
router.use(stockRoutes);

module.exports = router;
