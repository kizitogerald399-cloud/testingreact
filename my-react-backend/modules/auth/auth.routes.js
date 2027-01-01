const express = require('express');
const requireAuth = require('../../middleware/requireAuth');
const { handleAvatarUpload } = require('../../middleware/upload');
const controller = require('./auth.controller');

const router = express.Router();

router.post('/register', controller.register);
router.post('/login', controller.login);
router.post('/auth/forgot-password', controller.forgotPassword);
router.post('/auth/reset-password', controller.resetPassword);
router.get('/session', requireAuth, controller.getSession);
router.put('/profile', requireAuth, controller.updateProfile);
router.post('/profile/avatar', requireAuth, handleAvatarUpload, controller.uploadAvatar);
router.delete('/profile/avatar', requireAuth, controller.removeAvatar);
router.post('/logout', controller.logout);

module.exports = router;
