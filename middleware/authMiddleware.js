import { supabase } from '../services/supabaseClient.js';
import User from '../models/User.js';

// Cache verified tokens AND users to avoid repeated database calls
const tokenCache = new Map();
const userCache = new Map(); // ADD THIS!
const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

const authMiddleware = async (req, res, next) => {
  const startTime = Date.now();
  
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'No authorization token provided.' });
  }
  
  const token = authHeader.split(' ')[1];

  try {
    let supabaseUserId;
    
    // Check token cache first
    const cachedData = tokenCache.get(token);
    if (cachedData && Date.now() - cachedData.timestamp < CACHE_DURATION) {
      console.log('Using cached token (fast path)');
      supabaseUserId = cachedData.userId;
    } else {
      // Verify token with Supabase
      console.log('Verifying token with Supabase...');
      const verifyStart = Date.now();
      const { data: { user: supabaseUser }, error } = await supabase.auth.getUser(token);
      
      if (error) {
        console.error('❌ Supabase auth error:', error.message);
        tokenCache.delete(token);
        return res.status(401).json({ message: 'Invalid or expired token.' });
      }
      
      if (!supabaseUser) {
        return res.status(401).json({ message: 'User not found.' });
      }
      
      supabaseUserId = supabaseUser.id;
      
      // Cache the token
      tokenCache.set(token, {
        userId: supabaseUserId,
        timestamp: Date.now()
      });
      
      const verifyDuration = Date.now() - verifyStart;
      console.log(`Token verified in ${verifyDuration}ms. User ID:`, supabaseUserId);
    }

    // ==================== ADD USER CACHING HERE ====================
    // Check if user is cached
    const cachedUser = userCache.get(supabaseUserId);
    if (cachedUser && Date.now() - cachedUser.timestamp < CACHE_DURATION) {
      console.log('Using cached user (ultra-fast)');
      req.user = cachedUser.user;
      const duration = Date.now() - startTime;
      console.log(`Auth successful in ${duration}ms (cached)`);
      return next();
    }

    // Only fetch from MongoDB if not cached
    console.log('Fetching user from MongoDB...');
    const dbStart = Date.now();
    const mongoUser = await User.findOne({ supabaseUserId }).lean();
    
    if (!mongoUser) {
      console.log('User profile not found in database for ID:', supabaseUserId);
      return res.status(404).json({ 
        message: 'User profile not found in database.',
        supabaseUserId
      });
    }
    
    // Cache the user!
    userCache.set(supabaseUserId, {
      user: mongoUser,
      timestamp: Date.now()
    });
    
    const dbDuration = Date.now() - dbStart;
    console.log(`User fetched from DB in ${dbDuration}ms`);
    // ================================================================
    
    req.user = mongoUser;
    
    const duration = Date.now() - startTime;
    console.log(`Auth successful in ${duration}ms`);
    
    next();

  } catch (error) {
    const duration = Date.now() - startTime;
    console.error(`Auth middleware error after ${duration}ms:`, error.message);
    res.status(500).json({ message: 'Auth middleware error.', error: error.message });
  }
};

// Cleanup BOTH caches periodically
setInterval(() => {
  const now = Date.now();
  
  // Clean token cache
  let tokensCleaned = 0;
  for (const [token, data] of tokenCache.entries()) {
    if (now - data.timestamp > CACHE_DURATION) {
      tokenCache.delete(token);
      tokensCleaned++;
    }
  }
  
  // Clean user cache
  let usersCleaned = 0;
  for (const [userId, data] of userCache.entries()) {
    if (now - data.timestamp > CACHE_DURATION) {
      userCache.delete(userId);
      usersCleaned++;
    }
  }
  
  console.log(`🧹 Cache cleanup: ${tokensCleaned} tokens, ${usersCleaned} users removed. Remaining: ${tokenCache.size} tokens, ${userCache.size} users`);
}, 10 * 60 * 1000);

export default authMiddleware;