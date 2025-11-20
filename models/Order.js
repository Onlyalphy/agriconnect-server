// backend/models/Order.js
import mongoose from 'mongoose';

const orderSchema = new mongoose.Schema({
  buyerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },

  supplierId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },

  product: {
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
    name: { type: String, required: true },
    quantity: { type: Number, required: true },
    unit: { type: String, required: true },
    pricePerUnit: { type: Number, required: true },
  },

  totalPrice: {
    type: Number,
    required: true,
  },

  transportId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },

  pickupLocation: {
    type: String,
    required: true,
  },

  deliveryLocation: {
    type: String,
    required: true,
  },

  mpesaCheckoutRequestId: {
    type: String,
    default: null,
  },

  mpesaReceiptNumber: {
    type: String,
    default: null,
  },

  paymentDetails: {
    amount: Number,
    phoneNumber: String,
    transactionDate: Date,
    receiptNumber: String,
  },

  paymentFailureReason: {
    type: String,
    default: null,
  },

  status: {
    type: String,
    required: true,
    enum: [
      'Pending Payment',
      'Awaiting Payment Confirmation',
      'Paid',
      'Awaiting Shipment',
      'Shipped',
      'Delivered',
      'Cancelled',
      'Payment Failed'
    ],
    default: 'Pending Payment',
  },

}, { timestamps: true });

const Order = mongoose.model('Order', orderSchema);

export default Order;
