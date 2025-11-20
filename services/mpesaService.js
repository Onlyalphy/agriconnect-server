import axios from 'axios';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();    

// M-Pesa Daraja API Credentials (Get from https://developer.safaricom.co.ke)
const MPESA_CONSUMER_KEY = process.env.MPESA_CONSUMER_KEY || '';
const MPESA_CONSUMER_SECRET = process.env.MPESA_CONSUMER_SECRET || '';
const MPESA_SHORTCODE = process.env.MPESA_SHORTCODE || '174379'; // Sandbox shortcode
const MPESA_PASSKEY = process.env.MPESA_PASSKEY || 'bfb279f9aa9bdbcf158e97dd71a467cd2e0c893059b10f78e6b72ada1ed2c919'; // Sandbox passkey
const MPESA_CALLBACK_URL = process.env.MPESA_CALLBACK_URL || 'https://your-ngrok-url.ngrok.io/api/payments/callback';
const MPESA_ENV = process.env.MPESA_ENV || 'sandbox'; // 'sandbox' or 'production'

// API URLs
const SANDBOX_BASE_URL = 'https://sandbox.safaricom.co.ke';
const PRODUCTION_BASE_URL = 'https://api.safaricom.co.ke';
const BASE_URL = MPESA_ENV === 'production' ? PRODUCTION_BASE_URL : SANDBOX_BASE_URL;

/**
 * Get OAuth access token from M-Pesa
 */
const getAccessToken = async () => {
  try {
    const auth = Buffer.from(`${MPESA_CONSUMER_KEY}:${MPESA_CONSUMER_SECRET}`).toString('base64');
    
    const response = await axios.get(`${BASE_URL}/oauth/v1/generate?grant_type=client_credentials`, {
      headers: {
        Authorization: `Basic ${auth}`
      }
    });
    
    console.log('✅ M-Pesa access token obtained');
    return response.data.access_token;
    
  } catch (error) {
    console.error('❌ Error getting M-Pesa access token:', error.response?.data || error.message);
    throw new Error('Failed to authenticate with M-Pesa');
  }
};

/**
 * Generate M-Pesa password (Base64 encoded: Shortcode + Passkey + Timestamp)
 */
const generatePassword = (timestamp) => {
  const data = MPESA_SHORTCODE + MPESA_PASSKEY + timestamp;
  return Buffer.from(data).toString('base64');
};

/**
 * Trigger STK Push to customer's phone
 */
export const triggerSTKPush = async (phoneNumber, amount, orderId) => {
  try {
    console.log('📱 Initiating M-Pesa STK Push...');
    console.log('Phone:', phoneNumber, 'Amount:', amount, 'OrderID:', orderId);

    // Validate credentials
    if (!MPESA_CONSUMER_KEY || !MPESA_CONSUMER_SECRET) {
      throw new Error('M-Pesa credentials not configured. Set MPESA_CONSUMER_KEY and MPESA_CONSUMER_SECRET in .env');
    }

    // Format phone number (must be 254XXXXXXXXX)
    let formattedPhone = phoneNumber.toString().replace(/\s/g, '');
    if (formattedPhone.startsWith('0')) {
      formattedPhone = '254' + formattedPhone.substring(1);
    } else if (!formattedPhone.startsWith('254')) {
      formattedPhone = '254' + formattedPhone;
    }

    // Validate phone number
    if (!/^254[17]\d{8}$/.test(formattedPhone)) {
      throw new Error('Invalid Kenyan phone number. Must be in format 254XXXXXXXXX');
    }

    // Get access token
    const accessToken = await getAccessToken();

    // Generate timestamp and password
    const timestamp = new Date().toISOString().replace(/[-:TZ.]/g, '').substring(0, 14);
    const password = generatePassword(timestamp);

    // STK Push request payload
    const stkPushPayload = {
      BusinessShortCode: MPESA_SHORTCODE,
      Password: password,
      Timestamp: timestamp,
      TransactionType: 'CustomerPayBillOnline',
      Amount: Math.round(amount), // Must be integer
      PartyA: formattedPhone, // Customer phone number
      PartyB: MPESA_SHORTCODE, // Your business shortcode
      PhoneNumber: formattedPhone, // Customer phone number
      CallBackURL: MPESA_CALLBACK_URL,
      AccountReference: orderId, // Order ID for tracking
      TransactionDesc: `Payment for Order ${orderId}`
    };

    console.log('📤 Sending STK Push request:', {
      phone: formattedPhone,
      amount: stkPushPayload.Amount,
      orderId
    });

    // Make STK Push request
    const response = await axios.post(
      `${BASE_URL}/mpesa/stkpush/v1/processrequest`,
      stkPushPayload,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json'
        }
      }
    );

    console.log('✅ M-Pesa STK Push initiated successfully');
    console.log('CheckoutRequestID:', response.data.CheckoutRequestID);

    return {
      success: true,
      CheckoutRequestID: response.data.CheckoutRequestID,
      MerchantRequestID: response.data.MerchantRequestID,
      ResponseCode: response.data.ResponseCode,
      ResponseDescription: response.data.ResponseDescription,
      CustomerMessage: response.data.CustomerMessage || 'Please enter your M-Pesa PIN to complete payment'
    };

  } catch (error) {
    console.error('❌ M-Pesa STK Push error:', error.response?.data || error.message);
    
    // Return user-friendly error
    const errorMessage = error.response?.data?.errorMessage 
      || error.response?.data?.ResponseDescription
      || error.message
      || 'Failed to initiate M-Pesa payment';

    throw new Error(errorMessage);
  }
};

/**
 * Query STK Push transaction status
 */
export const querySTKPushStatus = async (checkoutRequestID) => {
  try {
    const accessToken = await getAccessToken();
    const timestamp = new Date().toISOString().replace(/[-:TZ.]/g, '').substring(0, 14);
    const password = generatePassword(timestamp);

    const queryPayload = {
      BusinessShortCode: MPESA_SHORTCODE,
      Password: password,
      Timestamp: timestamp,
      CheckoutRequestID: checkoutRequestID
    };

    const response = await axios.post(
      `${BASE_URL}/mpesa/stkpushquery/v1/query`,
      queryPayload,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json'
        }
      }
    );

    console.log('✅ STK Push query successful:', response.data);
    return response.data;

  } catch (error) {
    console.error('❌ STK Push query error:', error.response?.data || error.message);
    throw error;
  }
};