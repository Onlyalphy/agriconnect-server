import mongoose from 'mongoose';

const productSchema = new mongoose.Schema({
  // This links the product to a user in our User collection
  supplierId: {
    type: mongoose.Schema.Types.ObjectId, // This is MongoDB's unique ID
    ref: 'User', // This tells Mongoose to link to the 'User' model
    required: true,
  },
  name: {
    type: String,
    required: true,
  },
  description: {
    type: String,
    required: true,
  },
  quantity: {
    type: Number,
    required: true,
  },
  unit: {
    type: String, // e.g., 'kg', 'bundle', 'crate'
    required: true,
  },
  askingPrice: {
    type: Number, // Price per unit
    required: true,
  },
  county: {
    type: String, // e.g., 'Kiambu'
    required: true,
  },
  imageUrl: {
    type: String,
    default: '',
  },
  // This stores the AI-suggested price, as per your plan
  aiSuggestedPrice: {
    min: Number,
    max: Number,
    explanation: String,
  },
}, { timestamps: true }); // Automatically adds createdAt and updatedAt

const Product = mongoose.model('Product', productSchema);

export default Product;