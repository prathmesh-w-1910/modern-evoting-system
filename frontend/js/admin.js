// API Base URL
const API_URL = 'http://localhost:5000/api';

// Show alert message
function showAlert(message, type = 'info') {
  const alertContainer = document.getElementById('alertContainer');
  if (!alertContainer) return;

  const alert = document.createElement('div');
  alert.className = `alert alert-${type}`;
  alert.innerHTML = `<span>${message}</span>`;

  alertContainer.innerHTML = '';
  alertContainer.appendChild(alert);

  setTimeout(() => {
    alert.remove();
  }, 5000);
}

// Admin Login Form Handler
if (document.getElementById('adminLoginForm')) {
  document.getElementById('adminLoginForm').addEventListener('submit', async (e) => {
    e.preventDefault();

    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value;

    const loginBtn = document.getElementById('loginBtn');
    loginBtn.disabled = true;
    loginBtn.innerHTML = '<span>⏳ Logging in...</span>';

    try {
      const response = await fetch(`${API_URL}/auth/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });

      const data = await response.json();

      if (data.success) {
        localStorage.setItem('adminToken', data.data.token);
        showAlert('Login successful! Redirecting...', 'success');
        
        setTimeout(() => {
          window.location.href = '/admin/dashboard';
        }, 1500);
      } else {
        showAlert(data.message, 'error');
      }
    } catch (error) {
      console.error('Admin login error:', error);
      showAlert('Network error. Please try again.', 'error');
    } finally {
      loginBtn.disabled = false;
      loginBtn.innerHTML = '<span>🔐 Admin Login</span>';
    }
  });
}

// Admin Dashboard Initialization
async function initAdminDashboard() {
  try {
    await loadDashboardStats();
    await checkElectionStatus();
    await loadCandidates();
    await loadVoters();
  } catch (error) {
    console.error('Dashboard initialization error:', error);
    showAlert('Failed to load dashboard. Please refresh.', 'error');
  }
}

// Load Dashboard Statistics
async function loadDashboardStats() {
  const token = localStorage.getItem('adminToken');

  try {
    const response = await fetch(`${API_URL}/admin/dashboard`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });

    const data = await response.json();

    if (data.success) {
      const stats = data.data;
      document.getElementById('totalVoters').textContent = stats.totalVoters;
      document.getElementById('votedCount').textContent = stats.votedCount;
      document.getElementById('pendingVotes').textContent = stats.pendingVotes;
      document.getElementById('totalCandidates').textContent = stats.totalCandidates;
    } else {
      throw new Error(data.message);
    }
  } catch (error) {
    console.error('Load dashboard stats error:', error);
    if (error.message.includes('token')) {
      localStorage.removeItem('adminToken');
      window.location.href = '/admin';
    }
  }
}

// Check Election Status
async function checkElectionStatus() {
  try {
    const response = await fetch(`${API_URL}/voting/election-status`);
    const data = await response.json();

    const badge = document.getElementById('electionStatusBadge');
    const startBtn = document.getElementById('startElectionBtn');
    const stopBtn = document.getElementById('stopElectionBtn');
    
    if (data.success) {
      if (data.data.isActive) {
        badge.className = 'badge badge-success';
        badge.textContent = '🟢 Active';
        startBtn.disabled = true;
        stopBtn.disabled = false;
      } else {
        badge.className = 'badge badge-danger';
        badge.textContent = '🔴 Inactive';
        startBtn.disabled = false;
        stopBtn.disabled = true;
      }
    }
  } catch (error) {
    console.error('Check election status error:', error);
  }
}

// Start Election
if (document.getElementById('startElectionBtn')) {
  document.getElementById('startElectionBtn').addEventListener('click', async () => {
    if (!confirm('Are you sure you want to start the election?')) {
      return;
    }

    const token = localStorage.getItem('adminToken');
    const loadingModal = document.getElementById('loadingModal');
    loadingModal.classList.add('active');
    document.getElementById('loadingMessage').textContent = 'Starting election...';

    try {
      const response = await fetch(`${API_URL}/admin/election/start`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      const data = await response.json();

      if (data.success) {
        showAlert('Election started successfully!', 'success');
        await checkElectionStatus();
      } else {
        showAlert(data.message, 'error');
      }
    } catch (error) {
      console.error('Start election error:', error);
      showAlert('Failed to start election. Please try again.', 'error');
    } finally {
      loadingModal.classList.remove('active');
    }
  });
}

// Stop Election
if (document.getElementById('stopElectionBtn')) {
  document.getElementById('stopElectionBtn').addEventListener('click', async () => {
    if (!confirm('Are you sure you want to stop the election?')) {
      return;
    }

    const token = localStorage.getItem('adminToken');
    const loadingModal = document.getElementById('loadingModal');
    loadingModal.classList.add('active');
    document.getElementById('loadingMessage').textContent = 'Stopping election...';

    try {
      const response = await fetch(`${API_URL}/admin/election/stop`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      const data = await response.json();

      if (data.success) {
        showAlert('Election stopped successfully!', 'success');
        await checkElectionStatus();
      } else {
        showAlert(data.message, 'error');
      }
    } catch (error) {
      console.error('Stop election error:', error);
      showAlert('Failed to stop election. Please try again.', 'error');
    } finally {
      loadingModal.classList.remove('active');
    }
  });
}

// Reset Votes
if (document.getElementById('resetVotesBtn')) {
  document.getElementById('resetVotesBtn').addEventListener('click', async () => {
    if (!confirm('⚠️ WARNING: This will reset all votes. Are you sure?')) {
      return;
    }

    if (!confirm('This action cannot be undone. Continue?')) {
      return;
    }

    const token = localStorage.getItem('adminToken');
    const loadingModal = document.getElementById('loadingModal');
    loadingModal.classList.add('active');
    document.getElementById('loadingMessage').textContent = 'Resetting votes...';

    try {
      const response = await fetch(`${API_URL}/admin/votes/reset`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      const data = await response.json();

      if (data.success) {
        showAlert('All votes reset successfully!', 'success');
        await loadDashboardStats();
        await loadCandidates();
      } else {
        showAlert(data.message, 'error');
      }
    } catch (error) {
      console.error('Reset votes error:', error);
      showAlert('Failed to reset votes. Please try again.', 'error');
    } finally {
      loadingModal.classList.remove('active');
    }
  });
}

// Load Candidates
async function loadCandidates() {
  const token = localStorage.getItem('adminToken');

  try {
    const response = await fetch(`${API_URL}/voting/candidates`);
    const data = await response.json();

    const tableContainer = document.getElementById('candidatesTable');

    if (data.success && data.data.length > 0) {
      tableContainer.innerHTML = `
        <div class="table-container">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Image</th>
                <th>Name</th>
                <th>Party</th>
                <th>Motto</th>
                <th>Votes</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${data.data.map(candidate => `
                <tr>
                  <td>${candidate.id}</td>
                  <td>
                    <img src="${candidate.imageUrl}" alt="${candidate.name}" 
                         style="width: 50px; height: 50px; border-radius: 8px; object-fit: cover;">
                  </td>
                  <td><strong>${candidate.name}</strong></td>
                  <td>${candidate.party}</td>
                  <td>${candidate.motto}</td>
                  <td><span class="badge badge-info">${candidate.voteCount} votes</span></td>
                  <td>
                    <button class="btn btn-danger btn-sm" onclick="removeCandidate(${candidate.id})">
                      🗑️ Remove
                    </button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
    } else {
      tableContainer.innerHTML = `
        <div class="text-center" style="padding: 40px; color: #6b7280;">
          <div style="font-size: 48px; margin-bottom: 15px;">📋</div>
          <p>No candidates added yet. Click "Add New Candidate" to get started.</p>
        </div>
      `;
    }
  } catch (error) {
    console.error('Load candidates error:', error);
    showAlert('Failed to load candidates.', 'error');
  }
}

// Remove Candidate
async function removeCandidate(candidateId) {
  if (!confirm(`Are you sure you want to remove this candidate?`)) {
    return;
  }

  const token = localStorage.getItem('adminToken');
  const loadingModal = document.getElementById('loadingModal');
  loadingModal.classList.add('active');
  document.getElementById('loadingMessage').textContent = 'Removing candidate...';

  try {
    const response = await fetch(`${API_URL}/admin/candidate/${candidateId}`, {
      method: 'DELETE',
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });

    const data = await response.json();

    if (data.success) {
      showAlert('Candidate removed successfully!', 'success');
      await loadCandidates();
      await loadDashboardStats();
    } else {
      showAlert(data.message, 'error');
    }
  } catch (error) {
    console.error('Remove candidate error:', error);
    showAlert('Failed to remove candidate. Please try again.', 'error');
  } finally {
    loadingModal.classList.remove('active');
  }
}

// Load Voters
async function loadVoters() {
  const token = localStorage.getItem('adminToken');

  try {
    const response = await fetch(`${API_URL}/admin/voters`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });

    const data = await response.json();

    const tableContainer = document.getElementById('votersTable');
    document.getElementById('votersCount').textContent = `${data.data.length} voters`;

    if (data.success && data.data.length > 0) {
      tableContainer.innerHTML = `
        <div class="table-container">
          <table>
            <thead>
              <tr>
                <th>Username</th>
                <th>Email</th>
                <th>Aadhar</th>
                <th>Verified</th>
                <th>Voted</th>
                <th>Registered</th>
              </tr>
            </thead>
            <tbody>
              ${data.data.map(voter => `
                <tr>
                  <td><strong>${voter.username}</strong></td>
                  <td>${voter.email}</td>
                  <td>${voter.aadhar}</td>
                  <td>
                    ${voter.isVerified 
                      ? '<span class="badge badge-success">✅ Yes</span>' 
                      : '<span class="badge badge-warning">⏳ No</span>'}
                  </td>
                  <td>
                    ${voter.hasVoted 
                      ? '<span class="badge badge-success">✅ Voted</span>' 
                      : '<span class="badge badge-danger">❌ Not Voted</span>'}
                  </td>
                  <td>${new Date(voter.createdAt).toLocaleDateString()}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
    } else {
      tableContainer.innerHTML = `
        <div class="text-center" style="padding: 40px; color: #6b7280;">
          <div style="font-size: 48px; margin-bottom: 15px;">👥</div>
          <p>No voters registered yet.</p>
        </div>
      `;
    }
  } catch (error) {
    console.error('Load voters error:', error);
    showAlert('Failed to load voters.', 'error');
  }
}

// Add Candidate Modal Handlers
if (document.getElementById('addCandidateBtn')) {
  document.getElementById('addCandidateBtn').addEventListener('click', () => {
    document.getElementById('addCandidateModal').classList.add('active');
  });
}

if (document.getElementById('closeAddModal')) {
  document.getElementById('closeAddModal').addEventListener('click', () => {
    document.getElementById('addCandidateModal').classList.remove('active');
    document.getElementById('addCandidateForm').reset();
  });
}

if (document.getElementById('cancelAddBtn')) {
  document.getElementById('cancelAddBtn').addEventListener('click', () => {
    document.getElementById('addCandidateModal').classList.remove('active');
    document.getElementById('addCandidateForm').reset();
  });
}

// Add Candidate Form Handler
if (document.getElementById('addCandidateForm')) {
  document.getElementById('addCandidateForm').addEventListener('submit', async (e) => {
    e.preventDefault();

    const token = localStorage.getItem('adminToken');
    const name = document.getElementById('candidateName').value.trim();
    const party = document.getElementById('candidateParty').value.trim();
    const motto = document.getElementById('candidateMotto').value.trim();
    const imageFile = document.getElementById('candidateImage').files[0];

    if (!imageFile) {
      showAlert('Please select an image', 'error');
      return;
    }

    const formData = new FormData();
    formData.append('name', name);
    formData.append('party', party);
    formData.append('motto', motto);
    formData.append('image', imageFile);

    const submitBtn = document.getElementById('submitCandidateBtn');
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span>⏳ Adding...</span>';

    document.getElementById('addCandidateModal').classList.remove('active');
    const loadingModal = document.getElementById('loadingModal');
    loadingModal.classList.add('active');
    document.getElementById('loadingMessage').textContent = 'Adding candidate to blockchain...';

    try {
      const response = await fetch(`${API_URL}/admin/candidate/add`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      });

      const data = await response.json();

      if (data.success) {
        showAlert('Candidate added successfully!', 'success');
        document.getElementById('addCandidateForm').reset();
        await loadCandidates();
        await loadDashboardStats();
      } else {
        showAlert(data.message, 'error');
      }
    } catch (error) {
      console.error('Add candidate error:', error);
      showAlert('Failed to add candidate. Please try again.', 'error');
    } finally {
      loadingModal.classList.remove('active');
      submitBtn.disabled = false;
      submitBtn.innerHTML = '<span>✅ Add Candidate</span>';
    }
  });
}

// Logout Handler
if (document.getElementById('logoutBtn')) {
  document.getElementById('logoutBtn').addEventListener('click', () => {
    if (confirm('Are you sure you want to logout?')) {
      localStorage.removeItem('adminToken');
      window.location.href = '/admin';
    }
  });
}
