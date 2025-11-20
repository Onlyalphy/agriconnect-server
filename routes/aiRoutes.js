import express from 'express';
import { calculateLoanOffer } from '../services/geminiService.js';

const router = express.Router();

// POST /api/ai/calculate-loan
// Calculate AI-powered loan offer for current user
router.post('/calculate-loan', async (req, res) => {
  try {
    const user = req.user; // From auth middleware
    
    console.log('💰 Calculating loan for user:', user.email);
    console.log('Transaction volume:', user.transactionVolume);
    console.log('Reserve value:', user.verifiedReserveValue);

    // Get AI-powered loan calculation
    const loanOffer = await calculateLoanOffer(
      user.transactionVolume || 0,
      user.verifiedReserveValue || 0,
      user.email
    );

    console.log('✅ Loan offer calculated:', loanOffer);

    res.json(loanOffer);
  } catch (error) {
    console.error('❌ Error calculating loan:', error);
    res.status(500).json({ 
      message: 'Failed to calculate loan offer', 
      error: error.message 
    });
  }
});

export default router;