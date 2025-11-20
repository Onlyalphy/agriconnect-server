import express from 'express';
import User from '../models/User.js';

const router = express.Router();

router.post('/signup', async (req, res) => {
  const { 
    email, 
    role, 
    supabaseUserId, // ✅ FIXED: Changed from supabaseId
    fullName, 
    location, 
    vehicleDetails 
  } = req.body;

  // Validation
  if (!email || !role || !supabaseUserId) {
    return res.status(400).json({ 
      message: 'Email, role, and supabaseUserId are required.' 
    });
  }

  try {
    console.log('📝 Creating user profile for:', email);
    
    // Check if user already exists
    let user = await User.findOne({ supabaseUserId }); // ✅ FIXED
    
    if (user) {
      console.log('⚠️ User already exists, returning existing profile');
      return res.status(200).json({ 
        message: 'User profile already exists',
        user 
      });
    }

    // Create new user with complete profile
    user = new User({
      supabaseUserId, // ✅ FIXED: Must match middleware field
      email,
      role,
      profile: {
        name: fullName || email.split('@')[0],
        location: location || '',
        vehicleDetails: vehicleDetails || ''
      },
      // Initialize financial fields
      transactionVolume: 0,
      verifiedReserveValue: 0,
      creditScore: 0,
      loanLimit: 0,
      createdAt: new Date()
    });

    await user.save();
    
    console.log('✅ User profile created successfully:', user._id);
    
    res.status(201).json({
      message: 'User profile created successfully',
      user: {
        id: user._id,
        supabaseUserId: user.supabaseUserId,
        email: user.email,
        role: user.role,
        profile: user.profile
      }
    });

  } catch (error) {
    console.error('❌ Error creating user profile:', error);
    res.status(500).json({ 
      message: 'Error creating user profile', 
      error: error.message 
    });
  }
});

export default router;