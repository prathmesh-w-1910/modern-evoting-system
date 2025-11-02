const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { ethers } = require('ethers');
const User = require('../models/User');
const Candidate = require('../models/Candidate');
const { authenticateAdmin } = require('../middleware/auth');

// Configure multer for image uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '../../frontend/uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueName = `candidate_${Date.now()}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    
    if (extname && mimetype) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'));
    }
  }
});

// Load contract configuration
const contractConfig = JSON.parse(
  fs.readFileSync(path.join(__dirname, '../config/contract.json'), 'utf8')
);
const contractABI = JSON.parse(
  fs.readFileSync(path.join(__dirname, '../../frontend/js/abi.json'), 'utf8')
);

// Admin wallet setup (use first account from Hardhat)
const provider = new ethers.JsonRpcProvider('http://127.0.0.1:8545');
const adminPrivateKey = '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80'; // Hardhat account #0
const adminWallet = new ethers.Wallet(adminPrivateKey, provider);
const contract = new ethers.Contract(contractConfig.address, contractABI, adminWallet);

// @route   GET /api/admin/dashboard
// @desc    Get dashboard statistics
// @access  Private (Admin)
router.get('/dashboard', authenticateAdmin, async (req, res) => {
  try {
    const totalUsers = await User.countDocuments();
    const votedUsers = await User.countDocuments({ hasVoted: true });
    const totalCandidates = await Candidate.countDocuments({ isActive: true });
    
    const electionActive = await contract.electionActive();
    const totalVotes = await contract.totalVotes();
    
    res.json({
      success: true,
      data: {
        totalVoters: totalUsers,
        votedCount: votedUsers,
        pendingVotes: totalUsers - votedUsers,
        totalCandidates,
        electionActive,
        blockchainVotes: Number(totalVotes)
      }
    });
  } catch (error) {
    console.error('Dashboard Error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to fetch dashboard data',
      error: error.message 
    });
  }
});

// @route   POST /api/admin/candidate/add
// @desc    Add new candidate
// @access  Private (Admin)
router.post('/candidate/add', authenticateAdmin, upload.single('image'), async (req, res) => {
  try {
    const { name, party, motto } = req.body;
    
    if (!name || !party || !motto || !req.file) {
      return res.status(400).json({ 
        success: false, 
        message: 'All fields including image are required' 
      });
    }
    
    const imageUrl = `/uploads/${req.file.filename}`;
    
    // Add candidate to blockchain
    const tx = await contract.addCandidate(name, party, motto, imageUrl);
    await tx.wait();
    
    // Get the candidate ID from blockchain
    const candidateCount = await contract.candidateCount();
    
    // Save to database
    const candidate = new Candidate({
      candidateId: Number(candidateCount),
      name,
      party,
      motto,
      imageUrl,
      addedBy: req.admin._id
    });
    
    await candidate.save();
    
    res.json({
      success: true,
      message: 'Candidate added successfully',
      data: {
        candidate,
        transactionHash: tx.hash
      }
    });
  } catch (error) {
    console.error('Add Candidate Error:', error);
    
    // Delete uploaded file if blockchain transaction fails
    if (req.file) {
      fs.unlinkSync(req.file.path);
    }
    
    res.status(500).json({ 
      success: false, 
      message: 'Failed to add candidate',
      error: error.message 
    });
  }
});

// @route   DELETE /api/admin/candidate/:id
// @desc    Remove candidate
// @access  Private (Admin)
router.delete('/candidate/:id', authenticateAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    
    // Check election status
    const electionActive = await contract.electionActive();
    
    if (electionActive) {
      return res.status(400).json({ 
        success: false, 
        message: 'Cannot remove candidate during active election' 
      });
    }
    
    // Remove from blockchain
    const tx = await contract.removeCandidate(id);
    await tx.wait();
    
    // Remove from database
    const candidate = await Candidate.findOne({ candidateId: id });
    
    if (candidate) {
      // Delete image file
      const imagePath = path.join(__dirname, '../../frontend', candidate.imageUrl);
      if (fs.existsSync(imagePath)) {
        fs.unlinkSync(imagePath);
      }
      
      candidate.isActive = false;
      await candidate.save();
    }
    
    res.json({
      success: true,
      message: 'Candidate removed successfully',
      data: {
        transactionHash: tx.hash
      }
    });
  } catch (error) {
    console.error('Remove Candidate Error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to remove candidate',
      error: error.message 
    });
  }
});

// @route   POST /api/admin/election/start
// @desc    Start election
// @access  Private (Admin)
router.post('/election/start', authenticateAdmin, async (req, res) => {
  try {
    const tx = await contract.startElection();
    await tx.wait();
    
    res.json({
      success: true,
      message: 'Election started successfully',
      data: {
        transactionHash: tx.hash
      }
    });
  } catch (error) {
    console.error('Start Election Error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to start election',
      error: error.message 
    });
  }
});

// @route   POST /api/admin/election/stop
// @desc    Stop election
// @access  Private (Admin)
router.post('/election/stop', authenticateAdmin, async (req, res) => {
  try {
    const tx = await contract.stopElection();
    await tx.wait();
    
    res.json({
      success: true,
      message: 'Election stopped successfully',
      data: {
        transactionHash: tx.hash
      }
    });
  } catch (error) {
    console.error('Stop Election Error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to stop election',
      error: error.message 
    });
  }
});

// @route   POST /api/admin/votes/reset
// @desc    Reset all votes
// @access  Private (Admin)
router.post('/votes/reset', authenticateAdmin, async (req, res) => {
  try {
    // Check election status
    const electionActive = await contract.electionActive();
    
    if (electionActive) {
      return res.status(400).json({ 
        success: false, 
        message: 'Cannot reset votes during active election' 
      });
    }
    
    // Reset votes on blockchain
    const tx = await contract.resetVotes();
    await tx.wait();
    
    // Reset votes in database
    await User.updateMany({}, { hasVoted: false, votedAt: null });
    
    res.json({
      success: true,
      message: 'All votes reset successfully',
      data: {
        transactionHash: tx.hash
      }
    });
  } catch (error) {
    console.error('Reset Votes Error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to reset votes',
      error: error.message 
    });
  }
});

// @route   GET /api/admin/voters
// @desc    Get all voters list
// @access  Private (Admin)
router.get('/voters', authenticateAdmin, async (req, res) => {
  try {
    const voters = await User.find()
      .select('-password -otp -otpExpiry')
      .sort({ createdAt: -1 });
    
    res.json({
      success: true,
      data: voters
    });
  } catch (error) {
    console.error('Get Voters Error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to fetch voters',
      error: error.message 
    });
  }
});

// @route   GET /api/admin/candidates
// @desc    Get all candidates from database
// @access  Private (Admin)
router.get('/candidates', authenticateAdmin, async (req, res) => {
  try {
    const candidates = await Candidate.find({ isActive: true })
      .populate('addedBy', 'username')
      .sort({ candidateId: 1 });
    
    res.json({
      success: true,
      data: candidates
    });
  } catch (error) {
    console.error('Get Candidates Error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to fetch candidates',
      error: error.message 
    });
  }
});

module.exports = router;
