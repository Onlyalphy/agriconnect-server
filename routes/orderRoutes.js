import express from 'express';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import User from '../models/User.js';

const router = express.Router();

/**
 * @route   POST /api/orders
 * @desc    Create a new order
 * @access  Protected
 */
router.post('/', async (req, res) => {
  const { productId, quantity } = req.body;
  const buyerId = req.user._id;

  console.log('📝 Creating order:', { productId, quantity, buyerId: buyerId.toString() });

  if (!productId || !quantity || quantity <= 0) {
    return res.status(400).json({ message: 'Product ID and valid quantity are required.' });
  }

  try {
    const product = await Product.findById(productId).lean();
    if (!product) {
      console.error('❌ Product not found:', productId);
      return res.status(404).json({ message: 'Product not found.' });
    }

    const supplier = await User.findById(product.supplierId).lean();
    if (!supplier) {
      console.error('❌ Supplier not found:', product.supplierId);
      return res.status(404).json({ message: 'Supplier not found.' });
    }

    if (product.quantity < quantity) {
      return res.status(400).json({ 
        message: `Only ${product.quantity} ${product.unit} available in stock.` 
      });
    }

    if (!req.user.profile?.location) {
      return res.status(400).json({ 
        message: 'Please add your location to your profile before placing an order.' 
      });
    }

    const totalPrice = product.askingPrice * quantity;

    const newOrder = new Order({
      buyerId,
      supplierId: product.supplierId,
      product: {
        productId: product._id,
        name: product.name,
        quantity: quantity,
        unit: product.unit,
        pricePerUnit: product.askingPrice,
      },
      totalPrice,
      pickupLocation: supplier.profile?.location || product.county || 'Not specified',
      deliveryLocation: req.user.profile.location,
      status: 'Pending Payment',
    });

    await newOrder.save();
    console.log('✅ Order created successfully:', newOrder._id);

    await Product.findByIdAndUpdate(productId, {
      $inc: { quantity: -quantity }
    });

    console.log('✅ Product stock updated');

    const populatedOrder = await Order.findById(newOrder._id)
      .populate('supplierId', 'profile.name email')
      .populate('buyerId', 'profile.name email');

    res.status(201).json({
      message: 'Order created successfully!',
      order: populatedOrder
    });

  } catch (error) {
    console.error('❌ Order creation error:', error);
    res.status(500).json({ 
      message: 'Server error creating order.', 
      error: error.message 
    });
  }
});

/**
 * @route   POST /api/orders/book/:orderId
 * @desc    Assigns a transporter to a paid order
 * @access  Protected (Buyer/Supplier who owns the order)
 */
router.post('/book-transport/:orderId', async (req, res) => {
  const { transporterId } = req.body;
  const { orderId } = req.params;
  const userId = req.user._id;

  try {
    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({ message: 'Order not found.' });
    }

    // Security Check: Only the buyer/supplier associated with the order can book
    if (order.buyerId.toString() !== userId.toString() && order.supplierId.toString() !== userId.toString()) {
      return res.status(403).json({ message: 'Not authorized to book transport for this order.' });
    }

    // Status Check: Must be Paid
    if (order.status !== 'Paid') {
      return res.status(400).json({ message: `Order status is ${order.status}. Must be 'Paid' to book transport.` });
    }
    
    // Transporter Check: Ensure the target is actually a Transporter
    const transporter = await User.findById(transporterId).select('role');
    if (!transporter || transporter.role !== 'TRANSPORTER') {
        return res.status(400).json({ message: 'Invalid Transporter ID provided.' });
    }

    // Update the order
    order.transportId = transporterId;
    order.status = 'Awaiting Shipment'; // Final status update before pickup

    await order.save();

    console.log(`✅ Order ${orderId} assigned to Transporter ${transporterId}. Status: Awaiting Shipment.`);

    res.json({ message: 'Transport successfully booked.', order });

  } catch (error) {
    console.error("Booking error:", error);
    res.status(500).json({ message: 'Server error during transport booking.' });
  }
});

/**
 * @route   GET /api/orders or /api/orders/my-orders
 * @desc    Get all orders for the logged-in user
 * @access  Protected
 */
const getOrdersHandler = async (req, res) => {
  try {
    console.log('📦 Fetching orders for user:', req.user._id, 'Role:', req.user.role);

    let orders;
    
    if (req.user.role === 'BUYER') {
      orders = await Order.find({ buyerId: req.user._id })
        .populate('supplierId', 'profile.name email profile.location')
        .populate('transportId', 'profile.name email profile.phone')
        .sort({ createdAt: -1 });
    } else if (req.user.role === 'SUPPLIER') {
      orders = await Order.find({ supplierId: req.user._id })
        .populate('buyerId', 'profile.name email profile.location')
        .populate('transportId', 'profile.name email profile.phone')
        .sort({ createdAt: -1 });
    } else if (req.user.role === 'TRANSPORTER') {
      orders = await Order.find({ 
        $or: [
          { transportId: req.user._id },
          { status: 'Awaiting Shipment', transportId: null }
        ]
      })
        .populate('buyerId', 'profile.name email profile.location')
        .populate('supplierId', 'profile.name email profile.location')
        .sort({ createdAt: -1 });
    } else {
      orders = [];
    }
    
    console.log(`✅ Found ${orders.length} orders`);
    res.json(orders);

  } catch (error) {
    console.error('❌ Error fetching orders:', error);
    res.status(500).json({ message: 'Error fetching orders.', error: error.message });
  }
};

// Register both routes with the same handler
router.get('/', getOrdersHandler);
router.get('/my-orders', getOrdersHandler); // ✅ FIXED: Added this alias

/**
 * @route   GET /api/orders/:id
 * @desc    Get a single order by ID
 * @access  Protected
 */
router.get('/:id', async (req, res) => {
  try {
    const order = await Order.findById(req.params.id)
      .populate('buyerId', 'profile.name email profile.location profile.phone')
      .populate('supplierId', 'profile.name email profile.location profile.phone')
      .populate('transportId', 'profile.name email profile.phone profile.vehicleDetails');

    if (!order) {
      return res.status(404).json({ message: 'Order not found.' });
    }

    const userId = req.user._id.toString();
    if (
      order.buyerId._id.toString() !== userId &&
      order.supplierId._id.toString() !== userId &&
      (!order.transportId || order.transportId._id.toString() !== userId)
    ) {
      return res.status(403).json({ message: 'Unauthorized to view this order.' });
    }

    res.json(order);

  } catch (error) {
    console.error('❌ Error fetching order:', error);
    res.status(500).json({ message: 'Error fetching order.', error: error.message });
  }


/**
 * @route   PUT /api/orders/status/:orderId
 * @desc    Allows Transporter to accept/update order status (In Transit, Delivered)
 * @access  Protected (Transporters only, and must be assigned)
*/

router.put('/status/:orderId', async (req, res) => {
  if (req.user.role !== 'TRANSPORTER') {
    return res.status(403).json({ message: 'Only transporters can update job status.' });
  }

  const { orderId } = req.params;
  const { newStatus } = req.body;
  const validStatuses = ['In Transit', 'Delivered'];
  
  if (!validStatuses.includes(newStatus)) {
    return res.status(400).json({ message: 'Invalid status update.' });
  }

  try {
    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({ message: 'Order not found.' });
    }

    // Security Check: Must be the assigned transporter
    if (order.transportId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized for this shipment.' });
    }
    
    // Update the order status
    order.status = newStatus;
    await order.save();

    console.log(`✅ Transporter ${req.user._id} updated Order ${orderId} to: ${newStatus}`);

    res.json(order);

  } catch (error) {
    console.error("Status update error:", error);
    res.status(500).json({ message: 'Server error updating status.' });
  }});
});

/**
 * @route   GET /api/orders/available-jobs
 * @desc    Get all paid orders NOT yet assigned to a transporter
 * @access  Protected (Transporters should use this primarily)
 */
router.get('/available-jobs', async (req, res) => {
  try {
    const jobs = await Order.find({ 
      status: 'Paid', 
      transportId: null 
    })
    .populate('buyerId', 'profile.location email') // Show where the job is going
    .populate('supplierId', 'profile.location email') // Show where the pickup is
    .sort({ createdAt: -1 });

    res.json(jobs);
  } catch (error) {
    console.error("Error fetching available jobs:", error);
    res.status(500).json({ message: 'Server error fetching available jobs.' });
  }
});

export default router;