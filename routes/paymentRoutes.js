// backend/routes/paymentRoutes.js - PRODUCTION READY WITH AUTO-VERIFICATION
import express from 'express';
import { triggerSTKPush } from '../services/mpesaService.js';
import Order from '../models/Order.js';

const router = express.Router();

/**
 * @route   POST /api/payments/stk-push
 * @desc    Initiate REAL M-Pesa STK Push
 * @access  Protected
 */
router.post('/stk-push', async (req, res) => {
  const { amount, phoneNumber, orderId } = req.body;
  const userId = req.user._id;

  console.log('📱 STK Push Request:', { orderId, amount, phoneNumber, userId: userId.toString() });

  try {
    // 1. Verify order
    const order = await Order.findById(orderId);
    
    if (!order) {
      console.error('❌ Order not found:', orderId);
      return res.status(404).json({ message: 'Order not found.' });
    }
    
    console.log('✅ Order found:', order._id);
    
    if (order.buyerId.toString() !== userId.toString()) {
      console.error('❌ Unauthorized');
      return res.status(403).json({ message: 'Not authorized to pay for this order.' });
    }
    
    if (order.totalPrice !== Number(amount)) {
      console.error('❌ Amount mismatch');
      return res.status(400).json({ message: 'Amount mismatch.' });
    }

    // 2. Trigger REAL M-Pesa STK Push
    console.log('📤 Sending REAL M-Pesa STK Push...');
    const mpesaResponse = await triggerSTKPush(phoneNumber, amount, orderId);

    // 3. Save CheckoutRequestID to order
    order.mpesaCheckoutRequestID = mpesaResponse.CheckoutRequestID;
    order.status = 'Awaiting Payment Confirmation';
    await order.save();

    console.log('✅ STK Push sent successfully');
    console.log('CheckoutRequestID:', mpesaResponse.CheckoutRequestID);

    res.json(mpesaResponse);

  } catch (error) {
    console.error('❌ STK Push error:', error);
    res.status(500).json({ 
      message: error.message || 'Payment initiation failed'
    });
  }
});

/**
 * @route   POST /api/payments/callback
 * @desc    M-Pesa callback (Called by Safaricom)
 * @access  Public (No auth - Safaricom calls this)
 */
router.post('/callback', async (req, res) => {
  console.log('📥 ===== M-PESA CALLBACK RECEIVED =====');
  console.log(JSON.stringify(req.body, null, 2));

  try {
    const callbackData = req.body.Body?.stkCallback;
    
    if (!callbackData) {
      console.error('❌ Invalid callback data');
      return res.json({ ResultCode: 1, ResultDesc: 'Invalid callback data' });
    }

    const resultCode = callbackData.ResultCode;
    const checkoutRequestID = callbackData.CheckoutRequestID;
    const resultDesc = callbackData.ResultDesc;

    // Find order by CheckoutRequestID
    const order = await Order.findOne({ mpesaCheckoutRequestID: checkoutRequestID });
    
    if (!order) {
      console.error('❌ Order not found for CheckoutRequestID:', checkoutRequestID);
      return res.json({ ResultCode: 1, ResultDesc: 'Order not found' });
    }

    // Check transaction result
    if (resultCode === 0) {
      // SUCCESS - Payment confirmed
      const metadata = callbackData.CallbackMetadata?.Item || [];
      const receiptNumber = metadata.find(item => item.Name === 'MpesaReceiptNumber')?.Value;
      const amountPaid = metadata.find(item => item.Name === 'Amount')?.Value;
      const transactionDate = metadata.find(item => item.Name === 'TransactionDate')?.Value;
      const phoneNumber = metadata.find(item => item.Name === 'PhoneNumber')?.Value;

      // Update order to PAID
      order.status = 'Paid';
      order.mpesaReceiptNumber = receiptNumber;
      order.paymentDetails = {
        amount: amountPaid,
        phoneNumber: phoneNumber,
        transactionDate: transactionDate,
        receiptNumber: receiptNumber
      };
      await order.save();

      console.log('✅ Payment SUCCESSFUL!');
      console.log(`Order ${order._id} marked as PAID`);
      console.log(`Receipt: ${receiptNumber}`);

    } else {
      // FAILED - User cancelled or insufficient funds
      order.status = 'Payment Failed';
      order.paymentFailureReason = resultDesc;
      await order.save();

      console.log('❌ Payment FAILED');
      console.log(`ResultCode: ${resultCode}`);
      console.log(`Reason: ${resultDesc}`);
    }

    // Acknowledge to Safaricom
    res.json({ ResultCode: 0, ResultDesc: 'Callback processed successfully' });

  } catch (error) {
    console.error('❌ Callback processing error:', error);
    res.json({ ResultCode: 1, ResultDesc: 'Internal server error' });
  }
});

/**
 * @route   GET /api/payments/status/:orderId
 * @desc    Check payment status for auto-verification
 * @access  Protected
 */
router.get('/status/:orderId', async (req, res) => {
  try {
    const order = await Order.findById(req.params.orderId);
    
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    // Check authorization
    const userId = req.user._id.toString();
    if (order.buyerId.toString() !== userId && order.supplierId.toString() !== userId) {
      return res.status(403).json({ message: 'Unauthorized' });
    }

    res.json({
      orderId: order._id,
      status: order.status,
      isPaid: order.status === 'Paid',
      mpesaReceiptNumber: order.mpesaReceiptNumber,
      paymentDetails: order.paymentDetails,
      paymentFailureReason: order.paymentFailureReason
    });

  } catch (error) {
    console.error('❌ Error checking status:', error);
    res.status(500).json({ message: 'Error checking status' });
  }
});

export default router;