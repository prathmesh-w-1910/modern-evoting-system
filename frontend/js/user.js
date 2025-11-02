// API Base URL
const API_URL = 'http://localhost:5000/api';

// User Authentication Functions
let currentUserId = null;
let selectedCandidate = null;
let provider = null;
let signer = null;
let contract = null;
let contractABI = [];
let contractAddress = '';

// Show alert message
function showAlert(message, type = 'info') {
  const alertContainer = document.getElementById('alertContainer');
  if (!alertContainer) return;

  const alert = document.createElement('div');
  alert.className = `alert alert-${type}`;
  alert.innerHTML = `
    <span>${message}</span>
  `;

  alertContainer.innerHTML = '';
  alertContainer.appendChild(alert);

  setTimeout(() => {
    alert.remove();
  }, 5000);
}

// Login Form Handler
if (document.getElementById('loginForm')) {
  document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();

    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value;
    const aadhar = document.getElementById('aadhar').value.trim();
    const email = document.getElementById('email').value.trim();

    if (!/^\d{12}$/.test(aadhar)) {
      showAlert('Aadhar must be exactly 12 digits', 'error');
      return;
    }

    const loginBtn = document.getElementById('loginBtn');
    loginBtn.disabled = true;
    loginBtn.innerHTML = '<span>⏳ Sending OTP...</span>';

    try {
      const response = await fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password, aadhar, email })
      });

      const data = await response.json();

      if (data.success) {
        currentUserId = data.data.userId;
        showAlert(data.message, 'success');
        
        document.getElementById('loginForm').classList.add('hidden');
        document.getElementById('otpForm').classList.remove('hidden');
      } else {
        showAlert(data.message, 'error');
      }
    } catch (error) {
      console.error('Login error:', error);
      showAlert('Network error. Please check your connection.', 'error');
    } finally {
      loginBtn.disabled = false;
      loginBtn.innerHTML = '<span>🔐 Login & Send OTP</span>';
    }
  });
}

// OTP Verification Handler
if (document.getElementById('otpForm')) {
  document.getElementById('otpForm').addEventListener('submit', async (e) => {
    e.preventDefault();

    const otp = document.getElementById('otp').value.trim();

    if (!/^\d{6}$/.test(otp)) {
      showAlert('OTP must be exactly 6 digits', 'error');
      return;
    }

    const verifyBtn = document.getElementById('verifyBtn');
    verifyBtn.disabled = true;
    verifyBtn.innerHTML = '<span>⏳ Verifying...</span>';

    try {
      const response = await fetch(`${API_URL}/auth/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: currentUserId, otp })
      });

      const data = await response.json();

      if (data.success) {
        localStorage.setItem('userToken', data.data.token);
        showAlert('Login successful! Redirecting...', 'success');
        
        setTimeout(() => {
          window.location.href = '/user/dashboard';
        }, 1500);
      } else {
        showAlert(data.message, 'error');
      }
    } catch (error) {
      console.error('OTP verification error:', error);
      showAlert('Network error. Please try again.', 'error');
    } finally {
      verifyBtn.disabled = false;
      verifyBtn.innerHTML = '<span>✅ Verify OTP</span>';
    }
  });

  // Resend OTP Handler
  document.getElementById('resendBtn').addEventListener('click', async () => {
    const resendBtn = document.getElementById('resendBtn');
    resendBtn.disabled = true;
    resendBtn.innerHTML = '<span>⏳ Sending...</span>';

    try {
      const response = await fetch(`${API_URL}/auth/resend-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: currentUserId })
      });

      const data = await response.json();
      showAlert(data.message, data.success ? 'success' : 'error');
    } catch (error) {
      console.error('Resend OTP error:', error);
      showAlert('Failed to resend OTP. Please try again.', 'error');
    } finally {
      resendBtn.disabled = false;
      resendBtn.innerHTML = '<span>🔄 Resend</span>';
    }
  });

  // Back to Login Handler
  document.getElementById('backBtn').addEventListener('click', () => {
    document.getElementById('otpForm').classList.add('hidden');
    document.getElementById('loginForm').classList.remove('hidden');
    document.getElementById('otp').value = '';
  });
}

// Registration Modal Handlers
if (document.getElementById('registerLink')) {
  document.getElementById('registerLink').addEventListener('click', (e) => {
    e.preventDefault();
    document.getElementById('registerModal').classList.add('active');
  });

  document.getElementById('closeModal').addEventListener('click', () => {
    document.getElementById('registerModal').classList.remove('active');
  });

  // Registration Form Handler
  document.getElementById('registerForm').addEventListener('submit', async (e) => {
    e.preventDefault();

    const username = document.getElementById('regUsername').value.trim();
    const password = document.getElementById('regPassword').value;
    const aadhar = document.getElementById('regAadhar').value.trim();
    const email = document.getElementById('regEmail').value.trim();

    if (!/^\d{12}$/.test(aadhar)) {
      showAlert('Aadhar must be exactly 12 digits', 'error');
      return;
    }

    if (password.length < 6) {
      showAlert('Password must be at least 6 characters', 'error');
      return;
    }

    const registerBtn = document.getElementById('registerBtn');
    registerBtn.disabled = true;
    registerBtn.innerHTML = '<span>⏳ Registering...</span>';

    try {
      const response = await fetch(`${API_URL}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password, aadhar, email })
      });

      const data = await response.json();

      if (data.success) {
        showAlert('Registration successful! Please login.', 'success');
        document.getElementById('registerModal').classList.remove('active');
        document.getElementById('registerForm').reset();
      } else {
        showAlert(data.message, 'error');
      }
    } catch (error) {
      console.error('Registration error:', error);
      showAlert('Network error. Please try again.', 'error');
    } finally {
      registerBtn.disabled = false;
      registerBtn.innerHTML = '<span>📝 Register</span>';
    }
  });
}

// Dashboard Functions
async function initDashboard() {
  try {
    await loadUserData();
    await loadContractData();
    await checkElectionStatus();
    await checkUserVotingStatus();
  } catch (error) {
    console.error('Dashboard initialization error:', error);
    showAlert('Failed to load dashboard. Please refresh.', 'error');
  }
}

async function loadUserData() {
  const token = localStorage.getItem('userToken');

  try {
    const response = await fetch(`${API_URL}/auth/user`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });

    const data = await response.json();

    if (data.success) {
      const user = data.data;
      document.getElementById('userName').textContent = user.username;
      document.getElementById('userAvatar').textContent = user.username.charAt(0).toUpperCase();
    } else {
      throw new Error(data.message);
    }
  } catch (error) {
    console.error('Load user data error:', error);
    localStorage.removeItem('userToken');
    window.location.href = '/';
  }
}

async function loadContractData() {
  try {
    const response = await fetch('/js/abi.json');
    contractABI = await response.json();

    const configResponse = await fetch(`${API_URL}/voting/election-status`);
    const configData = await configResponse.json();
    
    // Contract address should be loaded from backend config
    contractAddress = '0x5FbDB2315678afecb367f032d93F642f64180aa3'; // Update after deployment
  } catch (error) {
    console.error('Load contract data error:', error);
  }
}

async function checkElectionStatus() {
  try {
    const response = await fetch(`${API_URL}/voting/election-status`);
    const data = await response.json();

    const badge = document.getElementById('electionStatusBadge');
    
    if (data.success) {
      if (data.data.isActive) {
        badge.className = 'badge badge-success';
        badge.textContent = '🟢 Active';
      } else {
        badge.className = 'badge badge-danger';
        badge.textContent = '🔴 Inactive';
      }
    }
  } catch (error) {
    console.error('Check election status error:', error);
  }
}

async function checkUserVotingStatus() {
  const token = localStorage.getItem('userToken');

  try {
    const userResponse = await fetch(`${API_URL}/auth/user`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    const userData = await userResponse.json();

    const electionResponse = await fetch(`${API_URL}/voting/election-status`);
    const electionData = await electionResponse.json();

    document.getElementById('votingStatusContent').innerHTML = '';

    if (userData.data.hasVoted) {
      document.getElementById('alreadyVotedSection').classList.remove('hidden');
    } else if (!electionData.data.isActive) {
      document.getElementById('electionInactiveSection').classList.remove('hidden');
    } else {
      document.getElementById('walletSection').classList.remove('hidden');
    }
  } catch (error) {
    console.error('Check voting status error:', error);
  }
}

// Logout Handler
if (document.getElementById('logoutBtn')) {
  document.getElementById('logoutBtn').addEventListener('click', () => {
    if (confirm('Are you sure you want to logout?')) {
      localStorage.removeItem('userToken');
      localStorage.removeItem('voteReceipt');
      window.location.href = '/';
    }
  });
}
// MetaMask Wallet Connection
if (document.getElementById('connectWalletBtn')) {
  document.getElementById('connectWalletBtn').addEventListener('click', async () => {
    await connectWallet();
  });
}

async function connectWallet() {
  if (typeof window.ethereum === 'undefined') {
    showAlert('MetaMask is not installed. Please install MetaMask extension.', 'error');
    window.open('https://metamask.io/download/', '_blank');
    return;
  }

  const connectBtn = document.getElementById('connectWalletBtn');
  connectBtn.disabled = true;
  connectBtn.innerHTML = '<span>⏳ Connecting...</span>';

  try {
    // Request account access
    const accounts = await window.ethereum.request({ 
      method: 'eth_requestAccounts' 
    });

    // Get the current network
    const chainId = await window.ethereum.request({ 
      method: 'eth_chainId' 
    });

    // Check if connected to Hardhat network (chainId: 0x539 = 1337)
    if (chainId !== '0x539') {
      showAlert('Please connect to Hardhat Local Network (Chain ID: 1337)', 'warning');
      try {
        await window.ethereum.request({
          method: 'wallet_switchEthereumChain',
          params: [{ chainId: '0x539' }],
        });
      } catch (switchError) {
        if (switchError.code === 4902) {
          await window.ethereum.request({
            method: 'wallet_addEthereumChain',
            params: [{
              chainId: '0x539',
              chainName: 'Hardhat Local',
              nativeCurrency: { name: 'ETH', symbol: 'ETH', decimals: 18 },
              rpcUrls: ['http://127.0.0.1:8545'],
            }],
          });
        }
      }
    }

    const walletAddress = accounts[0];
    provider = new ethers.BrowserProvider(window.ethereum);
    signer = await provider.getSigner();
    contract = new ethers.Contract(contractAddress, contractABI, signer);

    // Update UI
    document.getElementById('walletStatus').innerHTML = `
      <span>✅ Connected</span>
      <span class="wallet-address">${walletAddress.substring(0, 6)}...${walletAddress.substring(38)}</span>
    `;
    document.getElementById('walletStatus').classList.add('connected');

    showAlert('Wallet connected successfully!', 'success');

    // Hide wallet section and show candidates
    document.getElementById('walletSection').classList.add('hidden');
    await loadCandidates();

  } catch (error) {
    console.error('Wallet connection error:', error);
    showAlert('Failed to connect wallet. Please try again.', 'error');
    connectBtn.disabled = false;
    connectBtn.innerHTML = '<span>🦊 Connect MetaMask Wallet</span>';
  }
}

// Load Candidates
async function loadCandidates() {
  try {
    const response = await fetch(`${API_URL}/voting/candidates`);
    const data = await response.json();

    if (data.success && data.data.length > 0) {
      document.getElementById('candidatesSection').classList.remove('hidden');
      displayCandidates(data.data);
      document.getElementById('candidateCount').textContent = `${data.data.length} Candidates`;
    } else {
      showAlert('No candidates available yet.', 'info');
    }
  } catch (error) {
    console.error('Load candidates error:', error);
    showAlert('Failed to load candidates.', 'error');
  }
}

function displayCandidates(candidates) {
  const grid = document.getElementById('candidatesGrid');
  grid.innerHTML = '';

  candidates.forEach(candidate => {
    const card = document.createElement('div');
    card.className = 'candidate-card';
    card.dataset.candidateId = candidate.id;
    
    card.innerHTML = `
      <img src="${candidate.imageUrl}" alt="${candidate.name}" class="candidate-image" 
           onerror="this.src='https://via.placeholder.com/280x220?text=${encodeURIComponent(candidate.name)}'">
      <div class="candidate-info">
        <h3 class="candidate-name">${candidate.name}</h3>
        <span class="candidate-party">${candidate.party}</span>
        <p class="candidate-motto">${candidate.motto}</p>
      </div>
    `;

    card.addEventListener('click', () => selectCandidate(candidate, card));
    grid.appendChild(card);
  });
}

function selectCandidate(candidate, cardElement) {
  // Remove previous selection
  document.querySelectorAll('.candidate-card').forEach(card => {
    card.classList.remove('selected');
  });

  // Select current candidate
  cardElement.classList.add('selected');
  selectedCandidate = candidate;

  // Update selection info
  document.getElementById('noSelectionMsg').classList.add('hidden');
  document.getElementById('selectedCandidateInfo').classList.remove('hidden');
  document.getElementById('selectedCandidateName').textContent = candidate.name;
}

// Cast Vote Button Handler
if (document.getElementById('castVoteBtn')) {
  document.getElementById('castVoteBtn').addEventListener('click', () => {
    if (!selectedCandidate) {
      showAlert('Please select a candidate first', 'warning');
      return;
    }

    // Show confirmation modal
    document.getElementById('modalCandidateName').textContent = selectedCandidate.name;
    document.getElementById('modalCandidateParty').textContent = selectedCandidate.party;
    document.getElementById('modalCandidateImage').src = selectedCandidate.imageUrl;
    document.getElementById('voteModal').classList.add('active');
  });
}

// Vote Modal Handlers
if (document.getElementById('closeVoteModal')) {
  document.getElementById('closeVoteModal').addEventListener('click', () => {
    document.getElementById('voteModal').classList.remove('active');
  });
}

if (document.getElementById('cancelVoteBtn')) {
  document.getElementById('cancelVoteBtn').addEventListener('click', () => {
    document.getElementById('voteModal').classList.remove('active');
  });
}

if (document.getElementById('confirmVoteBtn')) {
  document.getElementById('confirmVoteBtn').addEventListener('click', async () => {
    document.getElementById('voteModal').classList.remove('active');
    await castVote();
  });
}

// Cast Vote Function
async function castVote() {
  if (!contract || !selectedCandidate) {
    showAlert('Please connect wallet and select a candidate', 'error');
    return;
  }

  const token = localStorage.getItem('userToken');
  const loadingModal = document.getElementById('loadingModal');
  loadingModal.classList.add('active');

  try {
    // Get user data
    const userResponse = await fetch(`${API_URL}/auth/user`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    const userData = await userResponse.json();
    const voterId = userData.data.id;

    // Check if already voted on blockchain
    const hasVoted = await contract.hasVoted(voterId);
    if (hasVoted) {
      throw new Error('You have already voted on the blockchain');
    }

    document.getElementById('loadingMessage').textContent = 'Confirm transaction in MetaMask...';

    // Call smart contract vote function
    const tx = await contract.vote(voterId, selectedCandidate.id);
    
    document.getElementById('loadingMessage').textContent = 'Waiting for blockchain confirmation...';
    
    const receipt = await tx.wait();

    document.getElementById('loadingMessage').textContent = 'Recording vote in database...';

    // Record vote in backend
    const walletAddress = await signer.getAddress();
    const recordResponse = await fetch(`${API_URL}/voting/cast-vote`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        candidateId: selectedCandidate.id,
        transactionHash: tx.hash,
        walletAddress
      })
    });

    const recordData = await recordResponse.json();

    if (recordData.success) {
      // Store receipt data
      const receiptData = {
        transactionHash: tx.hash,
        blockNumber: receipt.blockNumber,
        gasUsed: receipt.gasUsed.toString(),
        timestamp: new Date().toISOString(),
        walletAddress,
        candidateName: selectedCandidate.name
      };

      localStorage.setItem('voteReceipt', JSON.stringify(receiptData));

      loadingModal.classList.remove('active');
      showAlert('Vote cast successfully!', 'success');

      // Redirect to receipt page
      setTimeout(() => {
        window.location.href = '/user/receipt';
      }, 1500);
    } else {
      throw new Error(recordData.message);
    }

  } catch (error) {
    console.error('Vote casting error:', error);
    loadingModal.classList.remove('active');
    
    let errorMessage = 'Failed to cast vote. ';
    
    if (error.code === 4001) {
      errorMessage += 'Transaction rejected by user.';
    } else if (error.message.includes('already voted')) {
      errorMessage += 'You have already voted.';
    } else if (error.message.includes('Election is not active')) {
      errorMessage += 'Election is not active.';
    } else {
      errorMessage += error.message || 'Please try again.';
    }
    
    showAlert(errorMessage, 'error');
  }
}

// Listen for account changes
if (typeof window.ethereum !== 'undefined') {
  window.ethereum.on('accountsChanged', (accounts) => {
    if (accounts.length === 0) {
      showAlert('Wallet disconnected. Please reconnect.', 'warning');
      location.reload();
    } else {
      location.reload();
    }
  });

  window.ethereum.on('chainChanged', () => {
    location.reload();
  });
}
