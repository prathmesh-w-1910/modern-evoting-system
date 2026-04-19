const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const User = require('../models/User');
const Admin = require('../models/Admin');
const VoterRollEntry = require('../models/VoterRollEntry');
const { sendOTPEmail } = require('../utils/sendOTP');
const { logAudit } = require('../utils/audit');
const { authenticateUser } = require('../middleware/auth');
const { runPythonFace } = require('../utils/pythonFaceService');

const USE_PYTHON_FACE = process.env.USE_PYTHON_FACE === 'true';
const FACE_MAX_FAILS = Number(process.env.FACE_MAX_FAILS || 5);
const FACE_BLOCK_MINUTES = Number(process.env.FACE_BLOCK_MINUTES || 30);
const INDIAN_STATES = new Set([
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat',
  'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh',
  'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab',
  'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh',
  'Uttarakhand', 'West Bengal', 'Andaman and Nicobar Islands', 'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Jammu and Kashmir', 'Ladakh',
  'Lakshadweep', 'Puducherry'
]);

// Generate JWT Token
const generateToken = (id, type = 'user') => {
  return jwt.sign({ id, type }, process.env.JWT_SECRET, {
    expiresIn: '24h'
  });
};

async function markFaceFailure(user, reason = 'FACE_VERIFY_FAILED') {
  user.faceFailCount = (user.faceFailCount || 0) + 1;
  user.lastFaceFailAt = new Date();

  let blocked = false;
  if (user.faceFailCount >= FACE_MAX_FAILS) {
    user.faceBlockedUntil = new Date(Date.now() + FACE_BLOCK_MINUTES * 60 * 1000);
    user.faceFailCount = 0;
    blocked = true;
  }

  await user.save();
  return { blocked, reason };
}

// @route   POST /api/auth/register
// @desc    Register new user
// @access  Public
router.post('/register', async (req, res) => {
  try {
    const {
      username,
      password,
      voterId,
      aadhar,
      email,
      age,
      addressLine1,
      addressLine2,
      landmark,
      city,
      district,
      state,
      pincode,
      declarationAccepted,
      faceHash,
      faceImage
    } = req.body;

    // Validation
    if (!username || !password || !voterId || !aadhar || !email) {
      return res.status(400).json({ 
        success: false, 
        message: 'All fields are required'
      });
    }

    const parsedAge = Number(age);
    if (!Number.isFinite(parsedAge) || parsedAge < 18 || parsedAge > 120) {
      return res.status(400).json({
        success: false,
        message: 'Valid age is required (18-120)'
      });
    }

    if (!addressLine1 || !city || !district || !state || !pincode) {
      return res.status(400).json({
        success: false,
        message: 'Complete address is required'
      });
    }

    if (!/^\d{6}$/.test(String(pincode).trim())) {
      return res.status(400).json({
        success: false,
        message: 'Pincode must be 6 digits'
      });
    }

    if (!INDIAN_STATES.has(String(state).trim())) {
      return res.status(400).json({
        success: false,
        message: 'Please select a valid Indian state/UT'
      });
    }

    const normalizedVoterId = String(voterId).trim().toUpperCase();
    const rollEntry = await VoterRollEntry.findOne({
      voterId: normalizedVoterId,
      aadhar: String(aadhar).trim(),
      state: String(state).trim(),
      isActive: true
    }).lean();

    if (!rollEntry) {
      return res.status(403).json({
        success: false,
        message: 'Not eligible: voter record not found in official voter roll'
      });
    }

    if (declarationAccepted !== true && declarationAccepted !== 'true') {
      return res.status(400).json({
        success: false,
        message: 'You must confirm that submitted details are real and correct'
      });
    }

    if (USE_PYTHON_FACE && !faceImage) {
      return res.status(400).json({
        success: false,
        message: 'Face image is required for enrollment'
      });
    }

    if (!USE_PYTHON_FACE && !faceHash) {
      return res.status(400).json({
        success: false,
        message: 'Face enrollment is required'
      });
    }

    // Check if user already exists
    const existingUser = await User.findOne({
      $or: [{ username }, { voterId: normalizedVoterId }, { aadhar }, { email }]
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
      if (existingUser.voterId === normalizedVoterId) {
        return res.status(400).json({
          success: false,
          message: 'Voter ID already registered'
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
    let enrolledEmbedding = null;
    if (USE_PYTHON_FACE) {
      try {
        const py = await runPythonFace('enroll', { image: faceImage });
        enrolledEmbedding = py.embedding;
      } catch (pyError) {
        return res.status(400).json({
          success: false,
          message: pyError.message
        });
      }
    }

    const user = new User({
      username,
      voterId: normalizedVoterId,
      password,
      aadhar,
      email,
      age: parsedAge,
      addressLine1: String(addressLine1).trim(),
      addressLine2: String(addressLine2 || '').trim(),
      landmark: String(landmark || '').trim(),
      city: String(city).trim(),
      district: String(district).trim(),
      state: String(state).trim(),
      constituency: String(rollEntry.constituency || '').trim(),
      eligibilityStatus: 'in_roll_unverified',
      pincode: String(pincode).trim(),
      isApproved: false,
      faceHash: faceHash || null,
      faceEmbedding: enrolledEmbedding || undefined,
      faceModel: USE_PYTHON_FACE ? 'python-opencv-sface-v1' : 'js-hash-v2',
      faceEnrolled: true
    });

    await user.save();

    res.status(201).json({
      success: true,
      message: 'Registration submitted. Await admin approval.',
      data: {
        userId: user._id,
        username: user.username,
        email: user.email,
        constituency: user.constituency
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
// @desc    User login step 1 (password + face challenge)
// @access  Public
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    // Validation
    if (!username || !password) {
      return res.status(400).json({ 
        success: false, 
        message: 'Username and password are required'
      });
    }

    // Find user
    const user = await User.findOne({ username });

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

    if (!user.isApproved) {
      return res.status(403).json({
        success: false,
        message: 'Your account is pending admin approval'
      });
    }

    if (user.faceBlockedUntil && new Date() < user.faceBlockedUntil) {
      return res.status(423).json({
        success: false,
        message: `Face verification temporarily blocked. Try again after ${new Date(user.faceBlockedUntil).toLocaleString()}.`
      });
    }

    const hasPythonFace = Array.isArray(user.faceEmbedding) && user.faceEmbedding.length >= 128;
    const hasFallbackFace = !!user.faceHash;
    if (!user.faceEnrolled || (USE_PYTHON_FACE ? !hasPythonFace : !hasFallbackFace)) {
      return res.status(403).json({
        success: false,
        message: 'Face enrollment missing. Please contact admin.'
      });
    }

    const challenge = crypto.randomBytes(16).toString('hex');
    user.pendingFaceChallenge = challenge;
    user.pendingFaceChallengeExpiry = new Date(Date.now() + 5 * 60 * 1000);
    user.faceVerifiedUntil = null;
    await user.save();

    res.json({
      success: true,
      message: 'Password verified. Complete face verification.',
      data: {
        userId: user._id,
        challenge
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

// @route   POST /api/auth/face-verify
// @desc    User login step 2 (face + liveness demo) and send OTP
// @access  Public
router.post('/face-verify', async (req, res) => {
  try {
    const { userId, challenge, faceHash, frameHashes, frameImages } = req.body;

    if (!userId || !challenge) {
      return res.status(400).json({
        success: false,
        message: 'Face verification payload is incomplete'
      });
    }

    if (USE_PYTHON_FACE) {
      if (!Array.isArray(frameImages) || frameImages.length < 3) {
        return res.status(400).json({
          success: false,
          message: '3 liveness face frames are required'
        });
      }
    } else if (!faceHash || !Array.isArray(frameHashes) || frameHashes.length < 3) {
      return res.status(400).json({
        success: false,
        message: 'Face verification payload is incomplete'
      });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    if (!user.pendingFaceChallenge || !user.pendingFaceChallengeExpiry || new Date() > user.pendingFaceChallengeExpiry) {
      return res.status(401).json({
        success: false,
        message: 'Face challenge expired. Please login again.'
      });
    }

    if (challenge !== user.pendingFaceChallenge) {
      return res.status(401).json({
        success: false,
        message: 'Invalid face challenge'
      });
    }

    if (USE_PYTHON_FACE) {
      try {
        await runPythonFace('verify', {
          enrolled_embedding: user.faceEmbedding,
          probe_images: frameImages
        });
      } catch (pyError) {
        const fail = await markFaceFailure(user, 'PYTHON_FACE_VERIFY_FAILED');
        return res.status(401).json({
          success: false,
          message: fail.blocked
            ? `Too many failed face attempts. Account locked for ${FACE_BLOCK_MINUTES} minutes.`
            : pyError.message
        });
      }
    } else {
      // Demo liveness check: require visible movement between captured frames.
      const uniqueFrames = new Set(frameHashes.map((h) => String(h).slice(0, 120)));
      if (uniqueFrames.size < 3) {
        const fail = await markFaceFailure(user, 'LIVENESS_FAILED');
        return res.status(401).json({
          success: false,
          message: fail.blocked
            ? `Too many failed face attempts. Account locked for ${FACE_BLOCK_MINUTES} minutes.`
            : 'Liveness check failed. Please move slightly and try again.'
        });
      }

      // Demo face match (fallback): bitwise Hamming similarity against enrolled face hash.
      const enrolled = String(user.faceHash || '');
      const sanitize = (v) => String(v || '').replace(/[^01]/g, '');

      const bitSimilarity = (aRaw, bRaw) => {
        const a = sanitize(aRaw);
        const b = sanitize(bRaw);
        const len = Math.min(a.length, b.length);
        if (len < 512) return 0;
        let same = 0;
        for (let i = 0; i < len; i++) {
          if (a[i] === b[i]) same++;
        }
        return same / len;
      };

      const frameSimilarities = frameHashes.map((h) => bitSimilarity(enrolled, h));
      const directSimilarity = bitSimilarity(enrolled, faceHash);
      const bestFrameSimilarity = frameSimilarities.length > 0 ? Math.max(...frameSimilarities) : 0;
      const worstFrameSimilarity = frameSimilarities.length > 0 ? Math.min(...frameSimilarities) : 0;
      const avgFrameSimilarity =
        frameSimilarities.length > 0
          ? frameSimilarities.reduce((a, b) => a + b, 0) / frameSimilarities.length
          : 0;

      if (bestFrameSimilarity < 0.92 || worstFrameSimilarity < 0.86 || avgFrameSimilarity < 0.89 || directSimilarity < 0.90) {
        const fail = await markFaceFailure(user, 'HASH_FACE_MATCH_FAILED');
        return res.status(401).json({
          success: false,
          message: fail.blocked
            ? `Too many failed face attempts. Account locked for ${FACE_BLOCK_MINUTES} minutes.`
            : 'Face match failed. Please retry in better lighting and camera angle. If this account was enrolled before today, re-register face once.'
        });
      }
    }

    user.pendingFaceChallenge = null;
    user.pendingFaceChallengeExpiry = null;
    user.faceVerifiedUntil = new Date(Date.now() + 10 * 60 * 1000);
    user.faceFailCount = 0;
    user.faceBlockedUntil = null;

    const otp = user.generateOTP();
    await user.save();
    await sendOTPEmail(user.email, otp, user.username);

    res.json({
      success: true,
      message: 'Face verification successful. OTP sent to your email.',
      data: {
        userId: user._id,
        email: user.email.replace(/(.{2})(.*)(@.*)/, '$1***$3')
      }
    });
  } catch (error) {
    console.error('Face Verify Error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during face verification',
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

    if (!user.isApproved) {
      return res.status(403).json({
        success: false,
        message: 'Your account is pending admin approval'
      });
    }

    if (!user.faceVerifiedUntil || new Date() > user.faceVerifiedUntil) {
      return res.status(401).json({
        success: false,
        message: 'Face verification required before OTP validation'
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
    user.faceVerifiedUntil = null;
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

    if (!user.faceVerifiedUntil || new Date() > user.faceVerifiedUntil) {
      return res.status(401).json({
        success: false,
        message: 'Complete face verification first to receive OTP'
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
        voterId: req.user.voterId,
        email: req.user.email,
        aadhar: req.user.aadhar,
        constituency: req.user.constituency,
        eligibilityStatus: req.user.eligibilityStatus,
        hasVoted: req.user.hasVoted,
        walletAddress: req.user.walletAddress,
        isApproved: req.user.isApproved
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

    logAudit({
      actorId: admin._id,
      actorRole: admin.role,
      action: 'ADMIN_LOGIN',
      entity: 'Admin',
      entityId: admin._id.toString(),
      metadata: { username: admin.username },
      ip: req.ip,
      userAgent: req.headers['user-agent'] || ''
    }).catch((err) => console.error('Audit log error:', err));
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
