const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { ethers } = require('ethers');
const User = require('../models/User');
const Candidate = require('../models/Candidate');
const Admin = require('../models/Admin');
const AuditLog = require('../models/AuditLog');
const Notice = require('../models/Notice');
const VoterRollEntry = require('../models/VoterRollEntry');
const VoterRollProposal = require('../models/VoterRollProposal');
const { authenticateAdmin, authorizeAdminRoles } = require('../middleware/auth');
const { logAudit } = require('../utils/audit');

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
const VOTER_ROLL_MIN_APPROVALS = Number(process.env.VOTER_ROLL_MIN_APPROVALS || 2);

function parseCsvRows(csvText = '') {
  const lines = String(csvText)
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];
  const header = lines[0].split(',').map((h) => h.trim().toLowerCase());
  const idx = (name) => header.indexOf(name);

  return lines.slice(1).map((line) => {
    const cols = line.split(',').map((c) => c.trim());
    return {
      voterId: cols[idx('voterid')] || cols[idx('voter_id')] || '',
      fullName: cols[idx('fullname')] || cols[idx('full_name')] || cols[idx('name')] || '',
      aadhar: cols[idx('aadhar')] || cols[idx('aadhaar')] || '',
      dob: cols[idx('dob')] || '',
      constituency: cols[idx('constituency')] || '',
      district: cols[idx('district')] || '',
      state: cols[idx('state')] || ''
    };
  });
}

function hashVoterRows(rows) {
  const canonical = rows
    .map((r) => ({
      voterId: String(r.voterId || '').toUpperCase(),
      fullName: String(r.fullName || ''),
      aadhar: String(r.aadhar || ''),
      dob: String(r.dob || ''),
      constituency: String(r.constituency || ''),
      district: String(r.district || ''),
      state: String(r.state || '')
    }))
    .sort((a, b) => a.voterId.localeCompare(b.voterId));
  return crypto.createHash('sha256').update(JSON.stringify(canonical)).digest('hex');
}

async function applyVoterRollRows(rows, adminId) {
  let upserted = 0;
  for (const row of rows) {
    await VoterRollEntry.updateOne(
      { voterId: row.voterId },
      {
        $set: {
          fullName: row.fullName,
          aadhar: row.aadhar,
          dob: row.dob,
          constituency: row.constituency,
          district: row.district,
          state: row.state,
          isActive: true,
          importBatch: row.importBatch || `batch_${Date.now()}`,
          importedBy: adminId
        }
      },
      { upsert: true }
    );
    upserted++;
  }
  return upserted;
}

async function anchorVoterRollHashOnChain(rollHash) {
  if (typeof contract.commitVoterRollHash !== 'function') {
    throw new Error('Contract ABI missing commitVoterRollHash. Recompile and redeploy contract, then update backend/config/contract.json and frontend/js/abi.json.');
  }

  let currentHash = '';
  try {
    if (typeof contract.currentVoterRollHash === 'function') {
      currentHash = await contract.currentVoterRollHash();
    }
  } catch (e) {
    currentHash = '';
  }

  if (String(currentHash || '') === String(rollHash || '')) {
    return { transactionHash: '', blockNumber: null, alreadyAnchored: true };
  }

  const tx = await contract.commitVoterRollHash(rollHash);
  const receipt = await tx.wait();
  return {
    transactionHash: tx.hash,
    blockNumber: receipt?.blockNumber || null,
    alreadyAnchored: false
  };
}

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
router.post(
  '/candidate/add',
  authenticateAdmin,
  authorizeAdminRoles('super_admin', 'election_officer', 'admin'),
  upload.single('image'),
  async (req, res) => {
  try {
    const { 
      name, 
      party, 
      motto, 
      dob, 
      details, 
      criminalCases, 
      workDone, 
      agenda, 
      assets, 
      constituency 
    } = req.body;
    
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
      dob: dob || '',
      details: details || '',
      criminalCases: Number(criminalCases) || 0,
      workDone: workDone || '',
      agenda: agenda || '',
      assets: assets || '',
      constituency: constituency || '',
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

    logAudit({
      actorId: req.admin._id,
      actorRole: req.admin.role,
      action: 'CANDIDATE_ADD',
      entity: 'Candidate',
      entityId: String(candidate.candidateId),
      metadata: { name, party },
      ip: req.ip,
      userAgent: req.headers['user-agent'] || ''
    }).catch((err) => console.error('Audit log error:', err));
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
router.delete(
  '/candidate/:id',
  authenticateAdmin,
  authorizeAdminRoles('super_admin', 'election_officer', 'admin'),
  async (req, res) => {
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

    logAudit({
      actorId: req.admin._id,
      actorRole: req.admin.role,
      action: 'CANDIDATE_REMOVE',
      entity: 'Candidate',
      entityId: String(id),
      metadata: { name: candidate?.name || '' },
      ip: req.ip,
      userAgent: req.headers['user-agent'] || ''
    }).catch((err) => console.error('Audit log error:', err));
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
router.post(
  '/election/start',
  authenticateAdmin,
  authorizeAdminRoles('super_admin', 'election_officer', 'admin'),
  async (req, res) => {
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

    logAudit({
      actorId: req.admin._id,
      actorRole: req.admin.role,
      action: 'ELECTION_START',
      entity: 'Election',
      entityId: null,
      metadata: {},
      ip: req.ip,
      userAgent: req.headers['user-agent'] || ''
    }).catch((err) => console.error('Audit log error:', err));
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
router.post(
  '/election/stop',
  authenticateAdmin,
  authorizeAdminRoles('super_admin', 'election_officer', 'admin'),
  async (req, res) => {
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

    logAudit({
      actorId: req.admin._id,
      actorRole: req.admin.role,
      action: 'ELECTION_STOP',
      entity: 'Election',
      entityId: null,
      metadata: {},
      ip: req.ip,
      userAgent: req.headers['user-agent'] || ''
    }).catch((err) => console.error('Audit log error:', err));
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
router.post(
  '/votes/reset',
  authenticateAdmin,
  authorizeAdminRoles('super_admin', 'election_officer', 'admin'),
  async (req, res) => {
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

    logAudit({
      actorId: req.admin._id,
      actorRole: req.admin.role,
      action: 'VOTES_RESET',
      entity: 'Election',
      entityId: null,
      metadata: {},
      ip: req.ip,
      userAgent: req.headers['user-agent'] || ''
    }).catch((err) => console.error('Audit log error:', err));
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
router.get(
  '/voters',
  authenticateAdmin,
  authorizeAdminRoles('super_admin', 'auditor', 'election_officer', 'admin'),
  async (req, res) => {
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

// @route   GET /api/admin/voter-roll/stats
// @desc    Get voter roll stats
// @access  Private (Admin)
router.get(
  '/voter-roll/stats',
  authenticateAdmin,
  authorizeAdminRoles('super_admin', 'auditor', 'election_officer', 'admin'),
  async (req, res) => {
    try {
      const [totalEntries, activeEntries, byState] = await Promise.all([
        VoterRollEntry.countDocuments(),
        VoterRollEntry.countDocuments({ isActive: true }),
        VoterRollEntry.aggregate([
          { $match: { isActive: true } },
          { $group: { _id: '$state', count: { $sum: 1 } } },
          { $sort: { count: -1 } },
          { $limit: 10 }
        ])
      ]);

      res.json({
        success: true,
        data: {
          totalEntries,
          activeEntries,
          topStates: byState
        }
      });
    } catch (error) {
      console.error('Voter Roll Stats Error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch voter roll stats',
        error: error.message
      });
    }
  }
);

// @route   GET /api/admin/voter-roll/anchor-status
// @desc    Get current on-chain voter roll anchor status
// @access  Private (Admin)
router.get(
  '/voter-roll/anchor-status',
  authenticateAdmin,
  authorizeAdminRoles('super_admin', 'auditor', 'election_officer', 'admin'),
  async (req, res) => {
    try {
      if (
        typeof contract.currentVoterRollHash !== 'function' ||
        typeof contract.voterRollVersion !== 'function'
      ) {
        return res.status(400).json({
          success: false,
          message: 'Contract does not support voter-roll anchoring yet. Redeploy required.'
        });
      }

      const [hash, version] = await Promise.all([
        contract.currentVoterRollHash(),
        contract.voterRollVersion()
      ]);

      res.json({
        success: true,
        data: {
          currentHash: hash,
          version: Number(version)
        }
      });
    } catch (error) {
      console.error('Voter Roll Anchor Status Error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch voter roll anchor status',
        error: error.message
      });
    }
  }
);

// @route   POST /api/admin/voter-roll/import
// @desc    Create voter roll import proposal (CSV text)
// @access  Private (Admin)
router.post(
  '/voter-roll/import',
  authenticateAdmin,
  authorizeAdminRoles('super_admin', 'election_officer', 'admin'),
  async (req, res) => {
    try {
      const electionActive = await contract.electionActive();
      if (electionActive) {
        return res.status(400).json({
          success: false,
          message: 'Voter roll is locked while election is active'
        });
      }

      const csvText = req.body.csvText || '';
      const rows = parseCsvRows(csvText)
        .filter((r) => r.voterId && r.aadhar && r.state && r.constituency && r.fullName)
        .map((r) => ({
          ...r,
          voterId: String(r.voterId).toUpperCase(),
          aadhar: String(r.aadhar),
          state: String(r.state).trim(),
          constituency: String(r.constituency).trim(),
          fullName: String(r.fullName).trim(),
          district: String(r.district || '').trim(),
          dob: String(r.dob || '').trim(),
          importBatch: `batch_${Date.now()}`
        }));

      if (!rows.length) {
        return res.status(400).json({
          success: false,
          message: 'No valid rows found. Required headers: voterId,fullName,aadhar,constituency,state'
        });
      }

      const rollHash = hashVoterRows(rows);
      const proposal = await VoterRollProposal.create({
        rollHash,
        rowCount: rows.length,
        rows,
        proposedBy: req.admin._id,
        approvals: [{ adminId: req.admin._id, role: req.admin.role }]
      });

      let applied = false;
      let upserted = 0;
      let anchor = { transactionHash: '', blockNumber: null, alreadyAnchored: false };
      if (VOTER_ROLL_MIN_APPROVALS <= 1) {
        anchor = await anchorVoterRollHashOnChain(rollHash);
        upserted = await applyVoterRollRows(rows, req.admin._id);
        proposal.status = 'applied';
        proposal.appliedAt = new Date();
        proposal.appliedBy = req.admin._id;
        proposal.anchoredAt = new Date();
        proposal.anchorTxHash = anchor.transactionHash || '';
        proposal.anchorBlockNumber = anchor.blockNumber || null;
        await proposal.save();
        applied = true;
      }

      res.json({
        success: true,
        message: applied
          ? `Voter roll applied directly. Upserted ${upserted} entries.`
          : `Proposal created. ${proposal.approvals.length}/${VOTER_ROLL_MIN_APPROVALS} approvals.`,
        data: {
          proposalId: proposal._id,
          rollHash,
          approvals: proposal.approvals.length,
          minApprovals: VOTER_ROLL_MIN_APPROVALS,
          applied,
          anchorTxHash: applied ? anchor.transactionHash || '' : '',
          alreadyAnchored: applied ? anchor.alreadyAnchored : false,
          ...(applied ? { upserted } : {})
        }
      });

      logAudit({
        actorId: req.admin._id,
        actorRole: req.admin.role,
        action: 'VOTER_ROLL_PROPOSE',
        entity: 'VoterRollProposal',
        entityId: proposal._id.toString(),
        metadata: { rollHash, rowCount: rows.length, approvals: proposal.approvals.length, minApprovals: VOTER_ROLL_MIN_APPROVALS },
        ip: req.ip,
        userAgent: req.headers['user-agent'] || ''
      }).catch((err) => console.error('Audit log error:', err));
    } catch (error) {
      console.error('Voter Roll Import Error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to import voter roll',
        error: error.message
      });
    }
  }
);

// @route   GET /api/admin/voter-roll/proposals
// @desc    List voter roll proposals
// @access  Private (Admin)
router.get(
  '/voter-roll/proposals',
  authenticateAdmin,
  authorizeAdminRoles('super_admin', 'auditor', 'election_officer', 'admin'),
  async (req, res) => {
    try {
      const proposals = await VoterRollProposal.find()
        .sort({ createdAt: -1 })
        .limit(50)
        .populate('proposedBy', 'username role')
        .populate('approvals.adminId', 'username role')
        .lean();

      res.json({
        success: true,
        data: proposals,
        meta: {
          minApprovals: VOTER_ROLL_MIN_APPROVALS
        }
      });
    } catch (error) {
      console.error('Voter Roll Proposals Error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch voter roll proposals',
        error: error.message
      });
    }
  }
);

// @route   POST /api/admin/voter-roll/proposals/:id/approve
// @desc    Approve and possibly apply voter roll proposal
// @access  Private (Admin)
router.post(
  '/voter-roll/proposals/:id/approve',
  authenticateAdmin,
  authorizeAdminRoles('super_admin', 'election_officer', 'admin'),
  async (req, res) => {
    try {
      const electionActive = await contract.electionActive();
      if (electionActive) {
        return res.status(400).json({
          success: false,
          message: 'Voter roll is locked while election is active'
        });
      }

      const proposal = await VoterRollProposal.findById(req.params.id);
      if (!proposal) {
        return res.status(404).json({
          success: false,
          message: 'Proposal not found'
        });
      }

      if (proposal.status !== 'pending') {
        return res.status(400).json({
          success: false,
          message: `Proposal already ${proposal.status}`
        });
      }

      const alreadyApproved = proposal.approvals.some((a) => String(a.adminId) === String(req.admin._id));
      if (!alreadyApproved) {
        proposal.approvals.push({ adminId: req.admin._id, role: req.admin.role });
      }

      let applied = false;
      let upserted = 0;
      let anchor = { transactionHash: '', blockNumber: null, alreadyAnchored: false };
      if (proposal.approvals.length >= VOTER_ROLL_MIN_APPROVALS) {
        anchor = await anchorVoterRollHashOnChain(proposal.rollHash);
        upserted = await applyVoterRollRows(proposal.rows || [], req.admin._id);
        proposal.status = 'applied';
        proposal.appliedAt = new Date();
        proposal.appliedBy = req.admin._id;
        proposal.anchoredAt = new Date();
        proposal.anchorTxHash = anchor.transactionHash || '';
        proposal.anchorBlockNumber = anchor.blockNumber || null;
        applied = true;
      }

      await proposal.save();

      res.json({
        success: true,
        message: applied
          ? `Proposal approved and applied. Upserted ${upserted} entries.`
          : `Approval recorded. ${proposal.approvals.length}/${VOTER_ROLL_MIN_APPROVALS} approvals.`,
        data: {
          proposalId: proposal._id,
          rollHash: proposal.rollHash,
          approvals: proposal.approvals.length,
          minApprovals: VOTER_ROLL_MIN_APPROVALS,
          status: proposal.status,
          applied,
          anchorTxHash: applied ? anchor.transactionHash || '' : '',
          alreadyAnchored: applied ? anchor.alreadyAnchored : false,
          ...(applied ? { upserted } : {})
        }
      });

      logAudit({
        actorId: req.admin._id,
        actorRole: req.admin.role,
        action: applied ? 'VOTER_ROLL_APPLY' : 'VOTER_ROLL_APPROVE',
        entity: 'VoterRollProposal',
        entityId: proposal._id.toString(),
        metadata: {
          rollHash: proposal.rollHash,
          approvals: proposal.approvals.length,
          minApprovals: VOTER_ROLL_MIN_APPROVALS,
          applied,
          upserted,
          anchorTxHash: anchor.transactionHash || '',
          alreadyAnchored: anchor.alreadyAnchored || false
        },
        ip: req.ip,
        userAgent: req.headers['user-agent'] || ''
      }).catch((err) => console.error('Audit log error:', err));
    } catch (error) {
      console.error('Approve Voter Roll Proposal Error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to approve voter roll proposal',
        error: error.message
      });
    }
  }
);

// @route   GET /api/admin/risk-summary
// @desc    Security/risk summary for admin dashboard
// @access  Private (Admin)
router.get(
  '/risk-summary',
  authenticateAdmin,
  authorizeAdminRoles('super_admin', 'auditor', 'election_officer', 'admin'),
  async (req, res) => {
    try {
      const now = new Date();
      const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

      const [
        blockedUsers,
        highFailUsers,
        stalePendingApprovals,
        recentFaceFailures,
        criticalActions24h,
        adminRoleChanges7d
      ] = await Promise.all([
        User.countDocuments({ faceBlockedUntil: { $gt: now } }),
        User.countDocuments({ faceFailCount: { $gte: 3 } }),
        User.countDocuments({ isApproved: false, createdAt: { $lt: sevenDaysAgo } }),
        User.countDocuments({ lastFaceFailAt: { $gte: oneDayAgo } }),
        AuditLog.countDocuments({
          action: { $in: ['VOTES_RESET', 'ELECTION_START', 'ELECTION_STOP'] },
          createdAt: { $gte: oneDayAgo }
        }),
        AuditLog.countDocuments({
          action: 'ADMIN_ROLE_UPDATE',
          createdAt: { $gte: sevenDaysAgo }
        })
      ]);

      res.json({
        success: true,
        data: {
          blockedUsers,
          highFailUsers,
          stalePendingApprovals,
          recentFaceFailures,
          criticalActions24h,
          adminRoleChanges7d,
          generatedAt: now.toISOString()
        }
      });
    } catch (error) {
      console.error('Risk Summary Error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch risk summary',
        error: error.message
      });
    }
  }
);

// @route   POST /api/admin/notices
// @desc    Create broadcast notice
// @access  Private (Admin)
router.post(
  '/notices',
  authenticateAdmin,
  authorizeAdminRoles('super_admin', 'election_officer', 'admin'),
  async (req, res) => {
    try {
      const { title, message, type = 'general', expiresAt } = req.body;

      if (!title || !message) {
        return res.status(400).json({
          success: false,
          message: 'Title and message are required'
        });
      }

      const notice = await Notice.create({
        title: String(title).trim(),
        message: String(message).trim(),
        type,
        expiresAt: expiresAt ? new Date(expiresAt) : null,
        createdBy: req.admin._id
      });

      res.json({
        success: true,
        message: 'Notice published successfully',
        data: notice
      });

      logAudit({
        actorId: req.admin._id,
        actorRole: req.admin.role,
        action: 'NOTICE_CREATE',
        entity: 'Notice',
        entityId: notice._id.toString(),
        metadata: { title: notice.title, type: notice.type },
        ip: req.ip,
        userAgent: req.headers['user-agent'] || ''
      }).catch((err) => console.error('Audit log error:', err));
    } catch (error) {
      console.error('Create Notice Error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to publish notice',
        error: error.message
      });
    }
  }
);

// @route   GET /api/admin/notices
// @desc    List notices for admin panel
// @access  Private (Admin)
router.get(
  '/notices',
  authenticateAdmin,
  authorizeAdminRoles('super_admin', 'auditor', 'election_officer', 'admin'),
  async (req, res) => {
    try {
      const includeInactive = req.query.includeInactive === 'true';
      const filter = includeInactive ? {} : { isActive: true };
      const notices = await Notice.find(filter)
        .sort({ createdAt: -1 })
        .limit(100)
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
  }
);

// @route   PATCH /api/admin/notices/:id/toggle
// @desc    Toggle notice active status
// @access  Private (Admin)
router.patch(
  '/notices/:id/toggle',
  authenticateAdmin,
  authorizeAdminRoles('super_admin', 'election_officer', 'admin'),
  async (req, res) => {
    try {
      const notice = await Notice.findById(req.params.id);
      if (!notice) {
        return res.status(404).json({
          success: false,
          message: 'Notice not found'
        });
      }

      notice.isActive = !notice.isActive;
      await notice.save();

      res.json({
        success: true,
        message: `Notice ${notice.isActive ? 'activated' : 'paused'}`,
        data: notice
      });

      logAudit({
        actorId: req.admin._id,
        actorRole: req.admin.role,
        action: 'NOTICE_TOGGLE',
        entity: 'Notice',
        entityId: notice._id.toString(),
        metadata: { title: notice.title, isActive: notice.isActive },
        ip: req.ip,
        userAgent: req.headers['user-agent'] || ''
      }).catch((err) => console.error('Audit log error:', err));
    } catch (error) {
      console.error('Toggle Notice Error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to update notice',
        error: error.message
      });
    }
  }
);

// @route   GET /api/admin/voters/pending
// @desc    Get pending voters (awaiting approval)
// @access  Private (Admin)
router.get(
  '/voters/pending',
  authenticateAdmin,
  authorizeAdminRoles('super_admin', 'election_officer', 'admin'),
  async (req, res) => {
    try {
      const voters = await User.find({ isApproved: false })
        .select('-password -otp -otpExpiry')
        .sort({ createdAt: -1 });

      res.json({
        success: true,
        data: voters
      });
    } catch (error) {
      console.error('Get Pending Voters Error:', error);
      res.status(500).json({ 
        success: false, 
        message: 'Failed to fetch pending voters',
        error: error.message 
      });
    }
  }
);

// @route   PATCH /api/admin/voters/:id/approve
// @desc    Approve voter registration
// @access  Private (Admin)
router.patch(
  '/voters/:id/approve',
  authenticateAdmin,
  authorizeAdminRoles('super_admin', 'election_officer', 'admin'),
  async (req, res) => {
    try {
      const { id } = req.params;
      const voter = await User.findById(id);
      if (!voter) {
        return res.status(404).json({
          success: false,
          message: 'Voter not found'
        });
      }

      const rollEntry = await VoterRollEntry.findOne({
        voterId: voter.voterId,
        aadhar: voter.aadhar,
        state: voter.state,
        isActive: true
      }).lean();
      if (!rollEntry) {
        return res.status(400).json({
          success: false,
          message: 'Voter not found in active voter roll. Cannot approve.'
        });
      }

      voter.isApproved = true;
      voter.approvedAt = new Date();
      voter.approvedBy = req.admin._id;
      voter.constituency = String(rollEntry.constituency || voter.constituency || '').trim();
      voter.eligibilityStatus = 'in_roll_verified';
      await voter.save();

      res.json({
        success: true,
        message: 'Voter approved successfully',
        data: { id: voter._id, username: voter.username }
      });

      logAudit({
        actorId: req.admin._id,
        actorRole: req.admin.role,
        action: 'VOTER_APPROVE',
        entity: 'User',
        entityId: voter._id.toString(),
        metadata: { username: voter.username },
        ip: req.ip,
        userAgent: req.headers['user-agent'] || ''
      }).catch((err) => console.error('Audit log error:', err));
    } catch (error) {
      console.error('Approve Voter Error:', error);
      res.status(500).json({ 
        success: false, 
        message: 'Failed to approve voter',
        error: error.message 
      });
    }
  }
);

// @route   PATCH /api/admin/voters/:id/reject
// @desc    Reject voter registration (delete)
// @access  Private (Admin)
router.patch(
  '/voters/:id/reject',
  authenticateAdmin,
  authorizeAdminRoles('super_admin', 'election_officer', 'admin'),
  async (req, res) => {
    try {
      const { id } = req.params;
      const voter = await User.findById(id);
      if (!voter) {
        return res.status(404).json({
          success: false,
          message: 'Voter not found'
        });
      }

      await User.deleteOne({ _id: id });

      res.json({
        success: true,
        message: 'Voter rejected and removed',
        data: { id }
      });

      logAudit({
        actorId: req.admin._id,
        actorRole: req.admin.role,
        action: 'VOTER_REJECT',
        entity: 'User',
        entityId: id,
        metadata: { username: voter.username },
        ip: req.ip,
        userAgent: req.headers['user-agent'] || ''
      }).catch((err) => console.error('Audit log error:', err));
    } catch (error) {
      console.error('Reject Voter Error:', error);
      res.status(500).json({ 
        success: false, 
        message: 'Failed to reject voter',
        error: error.message 
      });
    }
  }
);

// @route   GET /api/admin/candidates
// @desc    Get all candidates from database
// @access  Private (Admin)
router.get(
  '/candidates',
  authenticateAdmin,
  authorizeAdminRoles('super_admin', 'election_officer', 'auditor', 'admin'),
  async (req, res) => {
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

// @route   GET /api/admin/audit-logs
// @desc    Get audit logs
// @access  Private (Admin)
router.get(
  '/audit-logs',
  authenticateAdmin,
  authorizeAdminRoles('super_admin', 'auditor'),
  async (req, res) => {
    try {
      const {
        limit = 50,
        page = 1,
        action,
        entity,
        actorRole,
        from,
        to,
        q
      } = req.query;

      const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 200);
      const safePage = Math.max(Number(page) || 1, 1);
      const filter = {};

      if (action) filter.action = action;
      if (entity) filter.entity = entity;
      if (actorRole) filter.actorRole = actorRole;
      if (from || to) {
        filter.createdAt = {};
        if (from) filter.createdAt.$gte = new Date(from);
        if (to) filter.createdAt.$lte = new Date(to);
      }
      if (q) {
        filter.$or = [
          { action: { $regex: q, $options: 'i' } },
          { entity: { $regex: q, $options: 'i' } },
          { entityId: { $regex: q, $options: 'i' } },
          { actorRole: { $regex: q, $options: 'i' } }
        ];
      }

      const [logs, total] = await Promise.all([
        AuditLog.find(filter)
          .sort({ createdAt: -1 })
          .skip((safePage - 1) * safeLimit)
          .limit(safeLimit)
          .lean(),
        AuditLog.countDocuments(filter)
      ]);

      res.json({
        success: true,
        data: logs,
        paging: {
          total,
          page: safePage,
          limit: safeLimit,
          totalPages: Math.max(Math.ceil(total / safeLimit), 1)
        }
      });
    } catch (error) {
      console.error('Get Audit Logs Error:', error);
      res.status(500).json({ 
        success: false, 
        message: 'Failed to fetch audit logs',
        error: error.message 
      });
    }
  }
);

// @route   GET /api/admin/admins
// @desc    Get all admins (role management)
// @access  Private (Super Admin)
router.get(
  '/admins',
  authenticateAdmin,
  authorizeAdminRoles('super_admin'),
  async (req, res) => {
    try {
      const admins = await Admin.find()
        .select('-password')
        .sort({ createdAt: -1 });

      res.json({
        success: true,
        data: admins
      });
    } catch (error) {
      console.error('Get Admins Error:', error);
      res.status(500).json({ 
        success: false, 
        message: 'Failed to fetch admins',
        error: error.message 
      });
    }
  }
);

// @route   PATCH /api/admin/admins/:id/role
// @desc    Update admin role
// @access  Private (Super Admin)
router.patch(
  '/admins/:id/role',
  authenticateAdmin,
  authorizeAdminRoles('super_admin'),
  async (req, res) => {
    try {
      const { id } = req.params;
      const { role } = req.body;

      const allowedRoles = ['admin', 'super_admin', 'election_officer', 'auditor'];
      if (!allowedRoles.includes(role)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid role'
        });
      }

      const admin = await Admin.findById(id);
      if (!admin) {
        return res.status(404).json({
          success: false,
          message: 'Admin not found'
        });
      }

      admin.role = role;
      await admin.save();

      res.json({
        success: true,
        message: 'Role updated successfully',
        data: {
          id: admin._id,
          username: admin.username,
          role: admin.role
        }
      });

      logAudit({
        actorId: req.admin._id,
        actorRole: req.admin.role,
        action: 'ADMIN_ROLE_UPDATE',
        entity: 'Admin',
        entityId: admin._id.toString(),
        metadata: { username: admin.username, role },
        ip: req.ip,
        userAgent: req.headers['user-agent'] || ''
      }).catch((err) => console.error('Audit log error:', err));
    } catch (error) {
      console.error('Update Admin Role Error:', error);
      res.status(500).json({ 
        success: false, 
        message: 'Failed to update admin role',
        error: error.message 
      });
    }
  }
);

// @route   GET /api/admin/blockchain/overview
// @desc    Get blockchain/network/contract monitoring details
// @access  Private (Admin)
router.get(
  '/blockchain/overview',
  authenticateAdmin,
  authorizeAdminRoles('super_admin', 'election_officer', 'auditor', 'admin'),
  async (req, res) => {
    try {
      const [network, latestBlock, feeData, electionActive, totalVotes, candidateCount] = await Promise.all([
        provider.getNetwork(),
        provider.getBlockNumber(),
        provider.getFeeData(),
        contract.electionActive(),
        contract.totalVotes(),
        contract.candidateCount()
      ]);

      let currentVoterRollHash = '';
      try {
        if (typeof contract.currentVoterRollHash === 'function') {
          currentVoterRollHash = await contract.currentVoterRollHash();
        }
      } catch (e) {
        currentVoterRollHash = '';
      }

      const txLogs = await AuditLog.find({
        'metadata.transactionHash': { $exists: true, $ne: '' }
      })
        .sort({ createdAt: -1 })
        .limit(10)
        .select('action entity metadata.transactionHash createdAt')
        .lean();

      const recentTransactions = txLogs.map((log) => ({
        action: log.action,
        entity: log.entity,
        transactionHash: log?.metadata?.transactionHash || '',
        createdAt: log.createdAt
      }));

      res.json({
        success: true,
        data: {
          networkName: network?.name || 'unknown',
          chainId: Number(network?.chainId || 0),
          latestBlock,
          gasPriceWei: feeData?.gasPrice ? feeData.gasPrice.toString() : '',
          contractAddress: contractConfig.address,
          adminWalletAddress: adminWallet.address,
          electionActive: Boolean(electionActive),
          totalVotes: Number(totalVotes),
          candidateCount: Number(candidateCount),
          currentVoterRollHash: currentVoterRollHash || '',
          recentTransactions
        }
      });
    } catch (error) {
      console.error('Get Blockchain Overview Error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch blockchain overview',
        error: error.message
      });
    }
  }
);

module.exports = router;
