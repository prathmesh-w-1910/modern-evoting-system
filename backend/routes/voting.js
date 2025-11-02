const express = require('express');
const router = express.Router();
const { ethers } = require('ethers');
const User = require('../models/User');
const Candidate = require('../models/Candidate');
const { authenticateUser } = require('../middleware/auth');
const fs = require('fs');
const path = require('path');

// Load contract configuration
const contractConfig = JSON.parse(
  fs.readFileSync(path.join(__dirname, '../config/contract.json'), 'utf8')
);
const contractABI = JSON.parse(
  fs.readFileSync(path.join(__dirname, '../../frontend/js/abi.json'), 'utf8')
);

// Connect to blockchain
const provider = new ethers.JsonRpcProvider('http://127.0.0.1:8545');
const contractAddress = contractConfig.address;

// @route   GET /api/voting/candidates
// @desc    Get all candidates from blockchain
// @access  Public
router.get('/candidates', async (req, res) => {
  try {
    const contract = new ethers.Contract(contractAddress, contractABI, provider);
    
    // Get all candidate IDs
    const candidateIds = await contract.getAllCandidates();
    
    const candidates = [];
    
    for (let i = 0; i < candidateIds.length; i++) {
      const id = candidateIds[i];
      try {
        const candidate = await contract.getCandidate(id);
        candidates.push({
          id: Number(candidate[0]),
          name: candidate[1],
          party: candidate[2],
          motto: candidate[3],
          imageUrl: candidate[4],
          voteCount: Number(candidate[5])
        });
      } catch (error) {
        console.error(`Error fetching candidate ${id}:`, error.message);
      }
    }
    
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

// @route   GET /api/voting/election-status
// @desc    Check if election is active
// @access  Public
router.get('/election-status', async (req, res) => {
  try {
    const contract = new ethers.Contract(contractAddress, contractABI, provider);
    const isActive = await contract.electionActive();
    const totalVotes = await contract.totalVotes();
    
    res.json({
      success: true,
      data: {
        isActive,
        totalVotes: Number(totalVotes)
      }
    });
  } catch (error) {
    console.error('Election Status Error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to fetch election status',
      error: error.message 
    });
  }
});

// @route   POST /api/voting/cast-vote
// @desc    Record vote in database after blockchain transaction
// @access  Private
router.post('/cast-vote', authenticateUser, async (req, res) => {
  try {
    const { candidateId, transactionHash, walletAddress } = req.body;
    
    if (!candidateId || !transactionHash || !walletAddress) {
      return res.status(400).json({ 
        success: false, 
        message: 'Candidate ID, transaction hash, and wallet address are required' 
      });
    }
    
    // Check if user has already voted
    if (req.user.hasVoted) {
      return res.status(400).json({ 
        success: false, 
        message: 'You have already voted' 
      });
    }
    
    // Verify transaction on blockchain
    const receipt = await provider.getTransactionReceipt(transactionHash);
    
    if (!receipt) {
      return res.status(400).json({ 
        success: false, 
        message: 'Transaction not found on blockchain' 
      });
    }
    
    if (receipt.status !== 1) {
      return res.status(400).json({ 
        success: false, 
        message: 'Transaction failed on blockchain' 
      });
    }
    
    // Update user voting status
    req.user.hasVoted = true;
    req.user.votedAt = new Date();
    req.user.walletAddress = walletAddress;
    await req.user.save();
    
    res.json({
      success: true,
      message: 'Vote recorded successfully',
      data: {
        transactionHash,
        votedAt: req.user.votedAt,
        blockNumber: receipt.blockNumber
      }
    });
  } catch (error) {
    console.error('Cast Vote Error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to record vote',
      error: error.message 
    });
  }
});

// @route   GET /api/voting/check-voted/:userId
// @desc    Check if user has voted on blockchain
// @access  Public
router.get('/check-voted/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    
    const contract = new ethers.Contract(contractAddress, contractABI, provider);
    const hasVoted = await contract.hasVoted(userId);
    
    res.json({
      success: true,
      data: { hasVoted }
    });
  } catch (error) {
    console.error('Check Voted Error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to check voting status',
      error: error.message 
    });
  }
});

// @route   GET /api/voting/results
// @desc    Get election results from blockchain
// @access  Public
router.get('/results', async (req, res) => {
  try {
    const contract = new ethers.Contract(contractAddress, contractABI, provider);
    
    const results = await contract.getResults();
    const totalVotes = await contract.totalVotes();
    
    const formattedResults = [];
    
    for (let i = 0; i < results[0].length; i++) {
      if (Number(results[0][i]) > 0) {
        formattedResults.push({
          id: Number(results[0][i]),
          name: results[1][i],
          voteCount: Number(results[2][i])
        });
      }
    }
    
    res.json({
      success: true,
      data: {
        results: formattedResults,
        totalVotes: Number(totalVotes)
      }
    });
  } catch (error) {
    console.error('Get Results Error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to fetch results',
      error: error.message 
    });
  }
});

// @route   GET /api/voting/transaction/:hash
// @desc    Get transaction details
// @access  Private
router.get('/transaction/:hash', authenticateUser, async (req, res) => {
  try {
    const { hash } = req.params;
    
    const transaction = await provider.getTransaction(hash);
    const receipt = await provider.getTransactionReceipt(hash);
    
    if (!transaction || !receipt) {
      return res.status(404).json({ 
        success: false, 
        message: 'Transaction not found' 
      });
    }
    
    res.json({
      success: true,
      data: {
        hash: transaction.hash,
        from: transaction.from,
        to: transaction.to,
        blockNumber: receipt.blockNumber,
        gasUsed: receipt.gasUsed.toString(),
        status: receipt.status === 1 ? 'Success' : 'Failed',
        timestamp: new Date().toISOString()
      }
    });
  } catch (error) {
    console.error('Get Transaction Error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to fetch transaction details',
      error: error.message 
    });
  }
});

module.exports = router;
