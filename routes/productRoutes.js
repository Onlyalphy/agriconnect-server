import express from 'express';
import Product from '../models/Product.js';
import { getPriceSuggestion } from '../services/geminiService.js';

const router = express.Router();

// GET /api/products
// Get all product listings
router.get('/', async (req, res) => {
  try {
    const products = await Product.find()
      .populate('supplierId', 'profile.name')
      .sort({ createdAt: -1 });
    res.json(products);
  } catch (err) {
    res.status(500).json({ message: "Error fetching products." });
  }
});

// GET /api/products/:id
// Get a single product by ID
router.get('/:id', async (req, res) => {
  try {
    const product = await Product.findById(req.params.id)
      .populate('supplierId', 'profile.name email');
    
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }
    
    res.json(product);
  } catch (err) {
    res.status(500).json({ message: "Error fetching product.", error: err.message });
  }
});

// POST /api/products
// (Your existing code for this route is fine)
router.post('/', async (req, res) => {
  if (req.user.role !== 'SUPPLIER') {
    return res.status(403).json({ message: 'Only suppliers can create products.' });
  }
  const { name, description, quantity, unit, askingPrice, county, imageUrl, aiSuggestedPrice } = req.body;
  const supplierId = req.user._id;
  try {
    console.log('📝 Creating product:', { name, quantity, unit, county });
    let aiSuggestion = aiSuggestedPrice || null;
    if (!aiSuggestion && name && quantity && unit && county) {
      try {
        console.log('🔍 Calculating AI price suggestion...');
        const aiPromise = getPriceSuggestion(name, `${quantity} ${unit}`, county, description);
        const timeoutPromise = new Promise((_, reject) => 
          setTimeout(() => reject(new Error('AI timeout')), 20000)
        );
        aiSuggestion = await Promise.race([aiPromise, timeoutPromise]);
        console.log('✅ Got AI suggestion:', aiSuggestion);
      } catch (aiError) {
        console.warn('⚠️ AI suggestion failed:', aiError.message);
        aiSuggestion = {
          min: null,
          max: null,
          explanation: 'AI pricing was unavailable at this time. Product listed with supplier price only.'
        };
      }
    }
    const newProduct = new Product({
      supplierId, name, description, quantity, unit, askingPrice, county, imageUrl,
      aiSuggestedPrice: aiSuggestion,
    });
    const savedProduct = await newProduct.save();
    console.log('✅ Product saved successfully:', savedProduct._id);
    res.status(201).json(savedProduct);
  } catch (dbError) {
    console.error('❌ Error saving product:', dbError);
    res.status(400).json({ message: "Error saving product.", error: dbError.message });
  }
});

// --- UPDATED PUT ROUTE ---
// PUT /api/products/:id
// Update a product (only by the owner/supplier)
router.put('/:id', async (req, res) => {
  // 1. Check for role first
  if (req.user.role !== 'SUPPLIER') {
    return res.status(403).json({ message: 'You must be a supplier to update products' });
  }

  try {
    let product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    // 2. Check for ownership
    if (product.supplierId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'You can only update your own products' });
    }

    // 3. Use findByIdAndUpdate for a clean, atomic update
    const updatedProduct = await Product.findByIdAndUpdate(
      req.params.id,
      { $set: req.body }, // $set updates only the fields provided in the body
      { new: true, runValidators: true } // 'new: true' returns the updated doc
    );

    res.json(updatedProduct);

  } catch (err) {
    console.error("Error updating product:", err);
    res.status(500).json({ message: "Error updating product.", error: err.message });
  }
});

// --- UPDATED DELETE ROUTE ---
// DELETE /api/products/:id
// Delete a product (only by the owner/supplier)
router.delete('/:id', async (req, res) => {
  // 1. Check for role first
  if (req.user.role !== 'SUPPLIER') {
    return res.status(403).json({ message: 'You must be a supplier to delete products' });
  }

  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    // 2. Check for ownership
    if (product.supplierId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'You can only delete your own products' });
  T }

    // 3. Delete the product
    await Product.findByIdAndDelete(req.params.id);
    res.json({ message: 'Product deleted successfully' });

  } catch (err) {
    console.error("Error deleting product:", err);
    res.status(500).json({ message: "Error deleting product.", error: err.message });
  }
});

export default router;