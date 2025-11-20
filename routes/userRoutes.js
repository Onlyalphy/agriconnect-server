// backend/routes/userRoutes.js
import express from 'express';
import authMiddleware from '../middleware/authMiddleware.js';
import User from '../models/User.js'; 

const router = express.Router();

// GET /api/users/me
// This route is protected by the authMiddleware (in server.js)
// 'req.user' is the full MongoDB user document added by the middleware
router.get('/me', (req, res) => {
  // Simply return the user object that the middleware found
  res.json(req.user);
});

export default router;