import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  supabaseUserId: {
    type: String,
    required: true,
    unique: true,
  },
  email: {
    type: String,
    required: true,
    unique: true,
  },
  role: {
    type: String,
    enum: ['SUPPLIER', 'BUYER', 'TRANSPORTER'],
    required: true,
  },
  profile: {
    name: String,
    phone: String,
    location: String,
    vehicleDetails: String, // e.g "5-tone truck" For transporters
  },
  // Add loan-related fields
  transactionVolume: {
    type: Number,
    default: 0,
    description: 'Total transaction volume in the last 6 months'
  },
  verifiedReserveValue: {
    type: Number,
    default: 0,
    description: 'Total value of verified crop reserves'
  },
}, { timestamps: true });

export default mongoose.model('User', userSchema);