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
let loginFaceChallenge = null;
let loginFaceStepIndex = 0;
let loginFaceFrameHashes = [];
let loginFaceFrameImages = [];
let loginFaceHash = null;
let registerFaceHash = null;
let registerFaceImage = null;
let loginCameraStream = null;
let registerCameraStream = null;
const livenessSteps = ['Look straight', 'Turn slightly left', 'Turn slightly right'];
let registerStep = 1;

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

    const loginBtn = document.getElementById('loginBtn');
    loginBtn.disabled = true;
    loginBtn.innerHTML = '<span>Verifying...</span>';

    try {
      const response = await fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });

      const data = await response.json();

      if (data.success) {
        currentUserId = data.data.userId;
        loginFaceChallenge = data.data.challenge;
        showAlert('Password verified. Complete face verification.', 'info');

        document.getElementById('loginForm').classList.add('hidden');
        document.getElementById('faceForm').classList.remove('hidden');
        resetFaceLoginState();
      } else {
        showAlert(data.message, 'error');
      }
    } catch (error) {
      console.error('Login error:', error);
      showAlert('Network error. Please check your connection.', 'error');
    } finally {
      loginBtn.disabled = false;
      loginBtn.innerHTML = '<span>Login & Continue</span>';
    }
  });
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Face Verification Handlers
if (document.getElementById('faceForm')) {
  const startBtn = document.getElementById('startFaceLoginBtn');
  const captureBtn = document.getElementById('captureFaceStepBtn');
  const backBtn = document.getElementById('backToLoginFromFaceBtn');
  const faceForm = document.getElementById('faceForm');

  startBtn.addEventListener('click', async () => {
    try {
      await startCamera('faceLoginVideo', false);
      showAlert('Camera started. Follow the step prompts.', 'info');
    } catch (error) {
      console.error('Face login camera error:', error);
      showAlert('Unable to access camera. Please allow camera permission.', 'error');
    }
  });

  captureBtn.addEventListener('click', () => {
    if (loginFaceStepIndex >= livenessSteps.length) {
      showAlert('All liveness steps already captured. Click submit.', 'info');
      return;
    }

    const hash = captureFrameHash('faceLoginVideo', 'faceLoginCanvas');
    const image = captureFrameImage('faceLoginCanvas');
    if (!hash) {
      showAlert('Start camera first.', 'warning');
      return;
    }

    loginFaceFrameHashes.push(hash);
    if (image) loginFaceFrameImages.push(image);
    loginFaceHash = hash;
    loginFaceStepIndex++;

    const hint = document.getElementById('faceStepHint');
    if (loginFaceStepIndex < livenessSteps.length) {
      hint.textContent = `Step ${loginFaceStepIndex + 1}/3: ${livenessSteps[loginFaceStepIndex]}`;
      showAlert(`Captured. Now: ${livenessSteps[loginFaceStepIndex]}`, 'info');
    } else {
      hint.textContent = 'All steps captured. Submit verification.';
      showAlert('Liveness steps captured. Submit verification.', 'success');
    }
  });

  backBtn.addEventListener('click', () => {
    stopCamera(loginCameraStream);
    loginCameraStream = null;
    faceForm.classList.add('hidden');
    document.getElementById('loginForm').classList.remove('hidden');
    resetFaceLoginState();
  });

  faceForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    if (!currentUserId || !loginFaceChallenge) {
      showAlert('Session expired. Please login again.', 'error');
      return;
    }

    if (loginFaceFrameHashes.length < 3 || !loginFaceHash || loginFaceFrameImages.length < 3) {
      showAlert('Please complete all 3 liveness captures.', 'warning');
      return;
    }

    const submitBtn = document.getElementById('submitFaceBtn');
    submitBtn.disabled = true;

    try {
      const response = await fetch(`${API_URL}/auth/face-verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: currentUserId,
          challenge: loginFaceChallenge,
          faceHash: loginFaceHash,
          frameHashes: loginFaceFrameHashes,
          frameImages: loginFaceFrameImages
        })
      });

      const data = await response.json();
      if (!data.success) {
        showAlert(data.message || 'Face verification failed.', 'error');
        return;
      }

      showAlert(data.message, 'success');
      stopCamera(loginCameraStream);
      loginCameraStream = null;
      faceForm.classList.add('hidden');
      document.getElementById('otpForm').classList.remove('hidden');
    } catch (error) {
      console.error('Face verify error:', error);
      showAlert('Face verification failed. Please try again.', 'error');
    } finally {
      submitBtn.disabled = false;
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
    verifyBtn.innerHTML = '<span>Verifying...</span>';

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
      verifyBtn.innerHTML = '<span>Verify OTP</span>';
    }
  });

  // Resend OTP Handler
  document.getElementById('resendBtn').addEventListener('click', async () => {
    const resendBtn = document.getElementById('resendBtn');
    resendBtn.disabled = true;
    resendBtn.innerHTML = '<span>Sending...</span>';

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
      resendBtn.innerHTML = '<span>Resend</span>';
    }
  });

  // Back to Login Handler
  document.getElementById('backBtn').addEventListener('click', () => {
    stopCamera(loginCameraStream);
    loginCameraStream = null;
    document.getElementById('faceForm').classList.add('hidden');
    document.getElementById('otpForm').classList.add('hidden');
    document.getElementById('loginForm').classList.remove('hidden');
    document.getElementById('otp').value = '';
    resetFaceLoginState();
  });
}

// Registration Modal Handlers
function validateRegisterStep(step) {
  if (step === 1) {
    const username = document.getElementById('regUsername')?.value.trim();
    const password = document.getElementById('regPassword')?.value;
    const aadhar = document.getElementById('regAadhar')?.value.trim();
    const voterId = document.getElementById('regVoterId')?.value.trim();
    const email = document.getElementById('regEmail')?.value.trim();
    const age = document.getElementById('regAge')?.value.trim();
    if (!username || !password || !aadhar || !voterId || !email || !age) {
      showAlert('Please complete identity details before continuing.', 'warning');
      return false;
    }
  }
  if (step === 2) {
    const addressLine1 = document.getElementById('regAddressLine1')?.value.trim();
    const city = document.getElementById('regCity')?.value.trim();
    const district = document.getElementById('regDistrict')?.value.trim();
    const state = document.getElementById('regState')?.value.trim();
    const pincode = document.getElementById('regPincode')?.value.trim();
    if (!addressLine1 || !city || !district || !state || !pincode) {
      showAlert('Please complete address details before continuing.', 'warning');
      return false;
    }
  }
  return true;
}

function updateRegisterStepUI() {
  document.querySelectorAll('.reg-step').forEach((el) => {
    const currentClass = `reg-step-${registerStep}`;
    el.classList.toggle('hidden', !el.classList.contains(currentClass));
  });
  const regStepIndicator = document.getElementById('registerStepIndicator');
  if (regStepIndicator) {
    const labels = {
      1: 'Step 1 of 3: Identity Details',
      2: 'Step 2 of 3: Address Details',
      3: 'Step 3 of 3: Face & Declaration'
    };
    regStepIndicator.textContent = labels[registerStep] || 'Registration';
  }
  const regPrevBtn = document.getElementById('regPrevBtn');
  const regNextBtn = document.getElementById('regNextBtn');
  const regSubmitBtn = document.getElementById('registerBtn');
  if (regPrevBtn) regPrevBtn.classList.toggle('hidden', registerStep === 1);
  if (regNextBtn) regNextBtn.classList.toggle('hidden', registerStep === 3);
  if (regSubmitBtn) regSubmitBtn.classList.toggle('hidden', registerStep !== 3);
}

if (document.getElementById('registerLink')) {
  document.getElementById('registerLink').addEventListener('click', (e) => {
    e.preventDefault();
    registerStep = 1;
    updateRegisterStepUI();
    document.getElementById('registerModal').classList.add('active');
  });

  document.getElementById('closeModal').addEventListener('click', () => {
    stopCamera(registerCameraStream);
    registerCameraStream = null;
    registerFaceHash = null;
    registerFaceImage = null;
    const regHashEl = document.getElementById('regFaceHash');
    const regImageEl = document.getElementById('regFaceImage');
    if (regHashEl) regHashEl.value = '';
    if (regImageEl) regImageEl.value = '';
    const statusEl = document.getElementById('faceRegisterStatus');
    if (statusEl) statusEl.textContent = 'Face not captured yet.';
    registerStep = 1;
    updateRegisterStepUI();
    document.getElementById('registerModal').classList.remove('active');
  });

  if (document.getElementById('regPrevBtn')) {
    document.getElementById('regPrevBtn').addEventListener('click', () => {
      if (registerStep > 1) {
        registerStep--;
        updateRegisterStepUI();
      }
    });
  }

  if (document.getElementById('regNextBtn')) {
    document.getElementById('regNextBtn').addEventListener('click', () => {
      if (!validateRegisterStep(registerStep)) return;
      if (registerStep < 3) {
        registerStep++;
        updateRegisterStepUI();
      }
    });
  }

  if (document.getElementById('startFaceRegisterBtn')) {
    document.getElementById('startFaceRegisterBtn').addEventListener('click', async () => {
      try {
        await startCamera('faceRegisterVideo', true);
        showAlert('Camera started for face enrollment.', 'info');
      } catch (error) {
        console.error('Face register camera error:', error);
        showAlert('Unable to access camera. Please allow camera permission.', 'error');
      }
    });
  }

  if (document.getElementById('captureFaceRegisterBtn')) {
    document.getElementById('captureFaceRegisterBtn').addEventListener('click', () => {
      const hash = captureFrameHash('faceRegisterVideo', 'faceRegisterCanvas');
      const image = captureFrameImage('faceRegisterCanvas');
      if (!hash) {
        showAlert('Start camera first.', 'warning');
        return;
      }
      registerFaceHash = hash;
      registerFaceImage = image;
      document.getElementById('regFaceHash').value = hash;
      document.getElementById('regFaceImage').value = image || '';
      document.getElementById('faceRegisterStatus').textContent = 'Face captured successfully.';
      showAlert('Face enrollment captured.', 'success');
    });
  }

  // Registration Form Handler
  document.getElementById('registerForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (registerStep !== 3) {
      showAlert('Please complete all registration steps first.', 'warning');
      return;
    }

    const username = document.getElementById('regUsername').value.trim();
    const password = document.getElementById('regPassword').value;
    const aadhar = document.getElementById('regAadhar').value.trim();
    const voterId = document.getElementById('regVoterId').value.trim().toUpperCase();
    const email = document.getElementById('regEmail').value.trim();
    const age = document.getElementById('regAge').value.trim();
    const addressLine1 = document.getElementById('regAddressLine1').value.trim();
    const addressLine2 = document.getElementById('regAddressLine2').value.trim();
    const landmark = document.getElementById('regLandmark').value.trim();
    const city = document.getElementById('regCity').value.trim();
    const district = document.getElementById('regDistrict').value.trim();
    const state = document.getElementById('regState').value.trim();
    const pincode = document.getElementById('regPincode').value.trim();
    const declarationAccepted = document.getElementById('regDeclaration').checked;
    const faceHash = document.getElementById('regFaceHash').value.trim();
    const faceImage = document.getElementById('regFaceImage').value.trim();

    if (!/^\d{12}$/.test(aadhar)) {
      showAlert('Aadhar must be exactly 12 digits', 'error');
      return;
    }

    if (password.length < 6) {
      showAlert('Password must be at least 6 characters', 'error');
      return;
    }

    if (!voterId || voterId.length < 6) {
      showAlert('Please enter valid voter ID (EPIC)', 'error');
      return;
    }

    if (!/^\d+$/.test(age) || Number(age) < 18 || Number(age) > 120) {
      showAlert('Age must be between 18 and 120', 'error');
      return;
    }

    if (!addressLine1 || !city || !district || !state) {
      showAlert('Please fill complete address details', 'error');
      return;
    }

    if (!/^\d{6}$/.test(pincode)) {
      showAlert('Pincode must be exactly 6 digits', 'error');
      return;
    }

    if (!declarationAccepted) {
      showAlert('Please accept the declaration before registration', 'error');
      return;
    }

    if (!faceHash || !faceImage) {
      showAlert('Please capture face enrollment before registering.', 'error');
      return;
    }

    const registerBtn = document.getElementById('registerBtn');
    registerBtn.disabled = true;
    registerBtn.innerHTML = '<span>Registering...</span>';

    try {
      const response = await fetch(`${API_URL}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username,
          password,
          voterId,
          aadhar,
          email,
          age: Number(age),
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
        })
      });

      const data = await response.json();

      if (data.success) {
        showAlert('Registration submitted with face enrollment. Wait for admin approval.', 'success');
        stopCamera(registerCameraStream);
        registerCameraStream = null;
        registerFaceHash = null;
        registerFaceImage = null;
        document.getElementById('registerModal').classList.remove('active');
        document.getElementById('registerForm').reset();
        document.getElementById('faceRegisterStatus').textContent = 'Face not captured yet.';
      } else {
        showAlert(data.message, 'error');
      }
    } catch (error) {
      console.error('Registration error:', error);
      showAlert('Network error. Please try again.', 'error');
    } finally {
      registerBtn.disabled = false;
      registerBtn.innerHTML = '<span>Register</span>';
    }
  });
}

// Dashboard Functions
async function initDashboard() {
  try {
    await loadUserData();
    await loadContractData();
    await checkElectionStatus();
    await loadPublicNotices();
    await checkUserVotingStatus();
  } catch (error) {
    console.error('Dashboard initialization error:', error);
    showAlert('Failed to load dashboard. Please refresh.', 'error');
  }
}

async function startCamera(videoElementId, isRegister = false) {
  const video = document.getElementById(videoElementId);
  if (!video) return null;

  const stream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
    audio: false
  });

  video.srcObject = stream;
  if (isRegister) {
    registerCameraStream = stream;
  } else {
    loginCameraStream = stream;
  }
  return stream;
}

function stopCamera(stream) {
  if (!stream) return;
  stream.getTracks().forEach((track) => track.stop());
}

function captureFrameHash(videoId, canvasId) {
  const video = document.getElementById(videoId);
  const canvas = document.getElementById(canvasId);
  if (!video || !canvas || video.readyState < 2) return null;

  const ctx = canvas.getContext('2d');
  const width = canvas.width;
  const height = canvas.height;
  ctx.drawImage(video, 0, 0, width, height);

  // Stronger demo hash: center-crop + gradient diff hash (more discriminative than avg-threshold hash).
  const imageData = ctx.getImageData(0, 0, width, height).data;
  const grid = 24;
  const cropW = Math.floor(width * 0.7);
  const cropH = Math.floor(height * 0.7);
  const startX = Math.floor((width - cropW) / 2);
  const startY = Math.floor((height - cropH) / 2);
  const stepX = Math.max(1, Math.floor(cropW / grid));
  const stepY = Math.max(1, Math.floor(cropH / grid));
  const grayGrid = Array.from({ length: grid }, () => Array(grid).fill(0));

  for (let gy = 0; gy < grid; gy++) {
    for (let gx = 0; gx < grid; gx++) {
      const pxX = Math.min(width - 1, startX + gx * stepX);
      const pxY = Math.min(height - 1, startY + gy * stepY);
      const px = (pxY * width + pxX) * 4;
      grayGrid[gy][gx] = (imageData[px] + imageData[px + 1] + imageData[px + 2]) / 3;
    }
  }

  let hash = '';
  for (let y = 0; y < grid; y++) {
    for (let x = 0; x < grid - 1; x++) {
      hash += grayGrid[y][x] > grayGrid[y][x + 1] ? '1' : '0';
    }
  }
  for (let y = 0; y < grid - 1; y++) {
    for (let x = 0; x < grid; x++) {
      hash += grayGrid[y][x] > grayGrid[y + 1][x] ? '1' : '0';
    }
  }

  return hash; // 1104 bits for robust matching
}

function captureFrameImage(canvasId) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return null;
  return canvas.toDataURL('image/jpeg', 0.8);
}

function resetFaceLoginState() {
  loginFaceStepIndex = 0;
  loginFaceFrameHashes = [];
  loginFaceFrameImages = [];
  loginFaceHash = null;
  const hint = document.getElementById('faceStepHint');
  if (hint) {
    hint.textContent = `Step 1/3: ${livenessSteps[0]}`;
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
      currentUserId = user.id;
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
        badge.textContent = 'Active';
      } else {
        badge.className = 'badge badge-danger';
        badge.textContent = 'Inactive';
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

async function loadPublicNotices() {
  const box = document.getElementById('userNoticesBox');
  if (!box) return;

  try {
    const response = await fetch(`${API_URL}/voting/notices`);
    const data = await response.json();
    if (!data.success || !Array.isArray(data.data) || data.data.length === 0) {
      box.innerHTML = `<p style="color:#6b7280;">No active notices right now.</p>`;
      return;
    }

    box.innerHTML = data.data
      .map((n) => {
        const badgeMap = {
          general: 'badge-info',
          maintenance: 'badge-warning',
          election: 'badge-primary',
          security: 'badge-danger'
        };
        const cls = badgeMap[n.type] || 'badge-info';
        return `
          <div style="border:1px solid #e5e7eb;border-radius:10px;padding:12px;margin-bottom:10px;">
            <div style="display:flex;justify-content:space-between;gap:10px;align-items:center;">
              <strong>${escapeHtml(n.title)}</strong>
              <span class="badge ${cls}">${escapeHtml(n.type)}</span>
            </div>
            <div style="color:#374151;margin-top:6px;">${escapeHtml(n.message)}</div>
            <div style="font-size:12px;color:#6b7280;margin-top:6px;">
              Published: ${new Date(n.publishAt || n.createdAt).toLocaleString()}
              ${n.expiresAt ? ` | Expires: ${new Date(n.expiresAt).toLocaleString()}` : ''}
            </div>
          </div>
        `;
      })
      .join('');
  } catch (error) {
    console.error('Load notices error:', error);
    box.innerHTML = `<p style="color:#ef4444;">Failed to load notices.</p>`;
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

  updateRegisterStepUI();
}

if (document.getElementById('refreshNoticesUserBtn')) {
  document.getElementById('refreshNoticesUserBtn').addEventListener('click', async () => {
    await loadPublicNotices();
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
  connectBtn.innerHTML = '<span>Connecting...</span>';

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
      <span>Connected</span>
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
    connectBtn.innerHTML = '<span>Connect MetaMask Wallet</span>';
  }
}

// Load Candidates
async function loadCandidates() {
  try {
    const token = localStorage.getItem('userToken');
    const response = await fetch(`${API_URL}/voting/candidates/eligible`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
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


