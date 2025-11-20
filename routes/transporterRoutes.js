import express from 'express';
import User from '../models/User.js';

const router = express.Router();

/**
 * @route   GET /api/transporters
 * @desc    Get all users with the role 'TRANSPORTER'
 * @access  Protected
 */
router.get('/', async (req, res) => {
  try {
    // Find all users who are transporters
    // We only select their profile and email, not sensitive data
    const transporters = await User.find({ role: 'TRANSPORTER' })
                                   .select('profile email location'); // 'location' will be key

    // TODO: In a real app, you'd fetch their *live* GPS location
    // from a different collection. For now, we'll use their
    // static profile location (e.g., "Kiambu County").
    // We'll need to geocode this on the frontend.

    res.json(transporters);
  } catch (error) {
    console.error("Error fetching transporters:", error);
    res.status(500).json({ message: 'Error fetching transporters.' });
  }
});

export default router;