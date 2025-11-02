const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Admin = require('../models/Admin');
const { sendOTPEmail } = require('../utils/sendOTP');
const { authenticateUser } = require('../middleware/auth');

// Generate JWT Token
const generateToken = (id, type = 'user') => {
  return jwt.sign({ id, type }, process.env.JWT_SECRET, {
    expiresIn: '24h'
  });
};

// @route   POST /api/auth/register
// @desc    Register new user
// @access  Public
router.post('/register', async (req, res) => {
  try {
    const { username, password, aadhar, email } = req.body;

    // Validation
    if (!username || !password || !aadhar || !email) {
      return res.status(400).json({ 
        success: false, 
        message: 'All fields are required' 
      });
    }

    // Check if user already exists
    const existingUser = await User.findOne({
      $or: [{ username }, { aadhar }, { email }]
    });

    if (existingUser) {
      if (existingUser.username === username) {
        return res.status(400).json({ 
          success: false, 
          message: 'Username already exists' 
        });
      }
      if (existingUser.aadhar === aadhar) {
        return res.status(400).json({ 
          success: false, 
          message: 'Aadhar number already registered' 
        });
      }
      if (existingUser.email === email) {
        return res.status(400).json({ 
          success: false, 
          message: 'Email already registered' 
        });
      }
    }

    // Create new user
    const user = new User({
      username,
      password,
      aadhar,
      email
    });

    await user.save();

    res.status(201).json({
      success: true,
      message: 'User registered successfully',
      data: {
        userId: user._id,
        username: user.username,
        email: user.email
      }
    });
  } catch (error) {
    console.error('Registration Error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error during registration',
      error: error.message 
    });
  }
});

// @route   POST /api/auth/login
// @desc    User login and send OTP
// @access  Public
router.post('/login', async (req, res) => {
  try {
    const { username, password, aadhar, email } = req.body;

    // Validation
    if (!username || !password || !aadhar || !email) {
      return res.status(400).json({ 
        success: false, 
        message: 'All fields are required' 
      });
    }

    // Find user
    const user = await User.findOne({ username, aadhar, email });

    if (!user) {
      return res.status(401).json({ 
        success: false, 
        message: 'Invalid credentials' 
      });
    }

    // Check password
    const isMatch = await user.comparePassword(password);

    if (!isMatch) {
      return res.status(401).json({ 
        success: false, 
        message: 'Invalid credentials' 
      });
    }

    // Generate and send OTP
    const otp = user.generateOTP();
    await user.save();

    await sendOTPEmail(user.email, otp, user.username);

    res.json({
      success: true,
      message: 'OTP sent to your email',
      data: {
        userId: user._id,
        email: user.email.replace(/(.{2})(.*)(@.*)/, '$1***$3')
      }
    });
  } catch (error) {
    console.error('Login Error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error during login',
      error: error.message 
    });
  }
});

// @route   POST /api/auth/verify-otp
// @desc    Verify OTP and issue token
// @access  Public
router.post('/verify-otp', async (req, res) => {
  try {
    const { userId, otp } = req.body;

    if (!userId || !otp) {
      return res.status(400).json({ 
        success: false, 
        message: 'User ID and OTP are required' 
      });
    }

    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({ 
        success: false, 
        message: 'User not found' 
      });
    }

    // Verify OTP
    const isValid = user.verifyOTP(otp);

    if (!isValid) {
      return res.status(401).json({ 
        success: false, 
        message: 'Invalid or expired OTP' 
      });
    }

    // Clear OTP and mark as verified
    user.otp = null;
    user.otpExpiry = null;
    user.isVerified = true;
    await user.save();

    // Generate token
    const token = generateToken(user._id, 'user');

    res.json({
      success: true,
      message: 'OTP verified successfully',
      data: {
        token,
        user: {
          id: user._id,
          username: user.username,
          email: user.email,
          aadhar: user.aadhar,
          hasVoted: user.hasVoted
        }
      }
    });
  } catch (error) {
    console.error('OTP Verification Error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error during OTP verification',
      error: error.message 
    });
  }
});

// @route   POST /api/auth/resend-otp
// @desc    Resend OTP
// @access  Public
router.post('/resend-otp', async (req, res) => {
  try {
    const { userId } = req.body;

    if (!userId) {
      return res.status(400).json({ 
        success: false, 
        message: 'User ID is required' 
      });
    }

    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({ 
        success: false, 
        message: 'User not found' 
      });
    }

    // Generate new OTP
    const otp = user.generateOTP();
    await user.save();

    await sendOTPEmail(user.email, otp, user.username);

    res.json({
      success: true,
      message: 'New OTP sent to your email'
    });
  } catch (error) {
    console.error('Resend OTP Error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to resend OTP',
      error: error.message 
    });
  }
});

// @route   GET /api/auth/user
// @desc    Get current user info
// @access  Private
router.get('/user', authenticateUser, async (req, res) => {
  try {
    res.json({
      success: true,
      data: {
        id: req.user._id,
        username: req.user.username,
        email: req.user.email,
        aadhar: req.user.aadhar,
        hasVoted: req.user.hasVoted,
        walletAddress: req.user.walletAddress
      }
    });
  } catch (error) {
    console.error('Get User Error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to fetch user data',
      error: error.message 
    });
  }
});

// @route   POST /api/auth/admin/login
// @desc    Admin login
// @access  Public
router.post('/admin/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ 
        success: false, 
        message: 'Username and password are required' 
      });
    }

    // Find admin
    const admin = await Admin.findOne({ username });

    if (!admin) {
      return res.status(401).json({ 
        success: false, 
        message: 'Invalid credentials' 
      });
    }

    // Check password
    const isMatch = await admin.comparePassword(password);

    if (!isMatch) {
      return res.status(401).json({ 
        success: false, 
        message: 'Invalid credentials' 
      });
    }

    // Update last login
    admin.lastLogin = new Date();
    await admin.save();

    // Generate token
    const token = generateToken(admin._id, 'admin');

    res.json({
      success: true,
      message: 'Admin login successful',
      data: {
        token,
        admin: {
          id: admin._id,
          username: admin.username,
          role: admin.role
        }
      }
    });
  } catch (error) {
    console.error('Admin Login Error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error during admin login',
      error: error.message 
    });
  }
});

module.exports = router;
