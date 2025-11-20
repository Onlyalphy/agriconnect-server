//server.js
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import mongoose from 'mongoose';

// --- Import Middleware & Routes ---
import authMiddleware from './middleware/authMiddleware.js';
import productRoutes from './routes/productRoutes.js';
import aiRoutes from './routes/aiRoutes.js';
import userRoutes from './routes/userRoutes.js';
import authRoutes from './routes/authRoutes.js';
import transporterRoutes from './routes/transporterRoutes.js';
import orderRoutes from './routes/orderRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';  

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// --- 1. Middleware ---
app.use(cors({
  origin: [
    'http://localhost:5173',
    'https://agriconnect-client-4vxu-git-main-onlyalphys-projects.vercel.app',
    'https://agriconnect-client.vercel.app', // production domain
  ],
  credentials: true,
}));
app.use(express.json());

// Add request logging
app.use((req, res, next) => {
  console.log(`${req.method} ${req.path}`);
  next();
});

// --- 2. Database Connection ---
const mongoUri = process.env.MONGO_URI;
if (!mongoUri) {
  console.error("FATAL ERROR: MONGO_URI is not defined.");
  process.exit(1);
}

mongoose.connect(mongoUri)
  .then(() => console.log("MongoDB connected successfully. Sharp✅"))
  .catch(err => {
    console.error("MongoDB connection error: ", err.message);
    process.exit(1);
  });

// --- 3. API Routes ---
app.get('/', (req, res) => {
  res.send('Welcome to the AgriConnect KE API Server!');
});

// --- PUBLIC CALLBACK ROUTE (Safaricom)
app.use('/api/payments/callback', paymentRoutes);

// --- PUBLIC ROUTES ---
app.use('/api/auth', authRoutes);  

// --- PROTECTED ROUTES ---
app.use('/api/users', authMiddleware, userRoutes);
app.use('/api/products', authMiddleware, productRoutes);
app.use('/api/ai', authMiddleware, aiRoutes);
app.use('/api/transporters', authMiddleware, transporterRoutes);
app.use('/api/orders', authMiddleware, orderRoutes);  
app.use('/api/payments', authMiddleware, paymentRoutes);  

// --- 4. Start the Server ---
app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});