const express = require('express');
const router = express.Router();
const { ethers } = require('ethers');
const User = require('../models/User');
const Candidate = require('../models/Candidate');
const Notice = require('../models/Notice');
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

async function fetchCandidatesFromChain() {
  const contract = new ethers.Contract(contractAddress, contractABI, provider);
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

  return candidates;
}

// @route   GET /api/voting/candidates
// @desc    Get all candidates from blockchain
// @access  Public
router.get('/candidates', async (req, res) => {
  try {
    const candidates = await fetchCandidatesFromChain();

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

    if (!req.user.isApproved || req.user.eligibilityStatus !== 'in_roll_verified') {
      return res.status(403).json({
        success: false,
        message: 'You are not eligible to vote. Approval and voter-roll verification required.'
      });
    }

    const candidateDoc = await Candidate.findOne({ candidateId: Number(candidateId), isActive: true }).lean();
    if (!candidateDoc) {
      return res.status(404).json({
        success: false,
        message: 'Candidate not found in election roster'
      });
    }

    const userConstituency = String(req.user.constituency || '').trim().toLowerCase();
    const candidateConstituency = String(candidateDoc.constituency || '').trim().toLowerCase();
    if (userConstituency && candidateConstituency && userConstituency !== candidateConstituency) {
      return res.status(403).json({
        success: false,
        message: 'You can only vote for candidates from your assigned constituency'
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
    req.user.eligibilityStatus = 'voted';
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

// @route   GET /api/voting/candidates/eligible
// @desc    Get candidates eligible for logged-in voter constituency
// @access  Private
router.get('/candidates/eligible', authenticateUser, async (req, res) => {
  try {
    const userConstituency = String(req.user.constituency || '').trim().toLowerCase();
    const chainResponse = await fetchCandidatesFromChain();

    if (!userConstituency) {
      return res.json({
        success: true,
        data: chainResponse
      });
    }

    const activeCandidates = await Candidate.find({ isActive: true })
      .select('candidateId constituency')
      .lean();

    const eligibleIds = new Set(
      activeCandidates
        .filter((c) => {
          const cc = String(c.constituency || '').trim().toLowerCase();
          // Backward compatibility: old candidates may not have constituency mapped.
          // Keep them visible so voters don't get blocked by empty metadata.
          return !cc || cc === userConstituency;
        })
        .map((c) => Number(c.candidateId))
    );

    const filtered = chainResponse.filter((c) => eligibleIds.has(Number(c.id)));
    if (filtered.length === 0) {
      // Safe fallback: if mapping is missing/mismatched, do not hide all candidates.
      return res.json({
        success: true,
        data: chainResponse
      });
    }

    res.json({
      success: true,
      data: filtered
    });
  } catch (error) {
    console.error('Eligible Candidates Error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch eligible candidates',
      error: error.message
    });
  }
});

// @route   GET /api/voting/candidate-profiles
// @desc    Get detailed candidate profiles from database
// @access  Public
router.get('/candidate-profiles', async (req, res) => {
  try {
    const candidates = await Candidate.find({ isActive: true })
      .select('-_id candidateId name party motto imageUrl dob details criminalCases workDone agenda assets constituency')
      .sort({ candidateId: 1 });

    res.json({
      success: true,
      data: candidates
    });
  } catch (error) {
    console.error('Get Candidate Profiles Error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to fetch candidate profiles',
      error: error.message 
    });
  }
});

// @route   GET /api/voting/nota-analytics
// @desc    Get NOTA vote analytics
// @access  Public
router.get('/nota-analytics', async (req, res) => {
  try {
    const contract = new ethers.Contract(contractAddress, contractABI, provider);
    const results = await contract.getResults();
    const totalVotes = Number(await contract.totalVotes());

    let notaVotes = 0;
    let notaName = '';

    for (let i = 0; i < results[0].length; i++) {
      const candidateName = results[1][i];
      if (!candidateName) continue;
      const normalized = candidateName.toString().trim().toLowerCase();
      if (normalized === 'nota' || normalized === 'none of the above') {
        notaVotes += Number(results[2][i]);
        notaName = candidateName;
      }
    }

    const notaPercent = totalVotes > 0 ? Number(((notaVotes / totalVotes) * 100).toFixed(2)) : 0;

    res.json({
      success: true,
      data: {
        notaExists: notaName !== '',
        notaName: notaName || 'NOTA',
        notaVotes,
        notaPercent,
        totalVotes
      }
    });
  } catch (error) {
    console.error('NOTA Analytics Error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to fetch NOTA analytics',
      error: error.message 
    });
  }
});

// @route   GET /api/voting/turnout-timeline
// @desc    Get turnout timeline (last 24 hours)
// @access  Public
router.get('/turnout-timeline', async (req, res) => {
  try {
    const now = Date.now();
    const start = new Date(now - 24 * 60 * 60 * 1000);

    const votes = await User.find({ votedAt: { $gte: start } })
      .select('votedAt')
      .lean();

    const buckets = Array(24).fill(0);
    const labels = [];

    for (let i = 23; i >= 0; i--) {
      const d = new Date(now - i * 60 * 60 * 1000);
      labels.push(`${d.getHours().toString().padStart(2, '0')}:00`);
    }

    votes.forEach((v) => {
      if (!v.votedAt) return;
      const diffHours = Math.floor((now - new Date(v.votedAt).getTime()) / (60 * 60 * 1000));
      if (diffHours >= 0 && diffHours < 24) {
        const idx = 23 - diffHours;
        buckets[idx] += 1;
      }
    });

    res.json({
      success: true,
      data: {
        labels,
        counts: buckets
      }
    });
  } catch (error) {
    console.error('Turnout Timeline Error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to fetch turnout timeline',
      error: error.message 
    });
  }
});

// @route   GET /api/voting/notices
// @desc    Get active public notices
// @access  Public
router.get('/notices', async (req, res) => {
  try {
    const now = new Date();
    const notices = await Notice.find({
      isActive: true,
      publishAt: { $lte: now },
      $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }]
    })
      .select('title message type publishAt expiresAt createdAt')
      .sort({ publishAt: -1, createdAt: -1 })
      .limit(20)
      .lean();

    res.json({
      success: true,
      data: notices
    });
  } catch (error) {
    console.error('Get Notices Error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch notices',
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

// @route   GET /api/voting/transaction-public/:hash
// @desc    Get transaction details (public verification)
// @access  Public
router.get('/transaction-public/:hash', async (req, res) => {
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
        blockNumber: receipt.blockNumber,
        gasUsed: receipt.gasUsed.toString(),
        status: receipt.status === 1 ? 'Success' : 'Failed'
      }
    });
  } catch (error) {
    console.error('Get Public Transaction Error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to fetch transaction details',
      error: error.message 
    });
  }
});

module.exports = router;
