// API Base URL
const API_URL = 'http://localhost:5000/api';
let auditPage = 1;
let auditTotalPages = 1;
const AUDIT_LIMIT = 20;
let activeAdminPanel = 'overview';
let voterRollStep = 1;
const CANDIDATE_DRAFT_KEY = 'candidateDraft_v1';
const CANDIDATE_LAST_KEY = 'candidateLast_v1';
const CANDIDATE_FIELD_IDS = [
  'candidateName',
  'candidateParty',
  'candidateMotto',
  'candidateDob',
  'candidateConstituency',
  'candidateDetails',
  'candidateCriminalCases',
  'candidateWorkDone',
  'candidateAgenda',
  'candidateAssets'
];

const CANDIDATE_TEMPLATES = {
  development: {
    motto: 'Infrastructure, jobs, and transparent governance for every family.',
    details: 'Focuses on public infrastructure and local economic growth with community participation.',
    workDone: 'Supported road repairs, digital grievance camps, and citizen service help desks.',
    agenda: '1) Better roads and drainage 2) Digital public services 3) Ward-level budget transparency',
    assets: 'Declared as per affidavit'
  },
  education: {
    motto: 'Education first, youth empowered, and safer neighborhoods.',
    details: 'Works on school quality, youth employment, and women safety initiatives.',
    workDone: 'Organized scholarship help camps and skill sessions for students and fresh graduates.',
    agenda: '1) School upgrade mission 2) Career guidance centers 3) Women safety patrol support',
    assets: 'Declared as per affidavit'
  },
  agri: {
    motto: 'Strong villages, better farm income, and reliable basic services.',
    details: 'Represents rural communities with focus on irrigation, crop support, and market access.',
    workDone: 'Facilitated water harvesting drives and farmer awareness sessions on schemes.',
    agenda: '1) Irrigation priority plan 2) Market linkage for produce 3) Rural health and transport',
    assets: 'Declared as per affidavit'
  },
  women: {
    motto: 'Safer communities and stronger support for women and families.',
    details: 'Works on women safety, support systems, and neighborhood-level welfare outreach.',
    workDone: 'Conducted safety awareness drives and supported legal and helpline facilitation camps.',
    agenda: '1) Safer public spaces 2) Fast grievance redressal support 3) Women self-help group strengthening',
    assets: 'Declared as per affidavit'
  },
  health: {
    motto: 'Affordable care, preventive health, and stronger local clinics.',
    details: 'Focuses on primary healthcare, preventive screening, and medicine availability.',
    workDone: 'Organized health camps and medicine support coordination with local volunteers.',
    agenda: '1) Ward health camp calendar 2) Maternal and child care support 3) Public hygiene initiatives',
    assets: 'Declared as per affidavit'
  },
  jobs: {
    motto: 'More local jobs, better skills, and stronger small businesses.',
    details: 'Works on youth employability, MSME growth, and entrepreneurship support.',
    workDone: 'Set up skill registration drives and job-linkage sessions with local employers.',
    agenda: '1) Skill hub partnerships 2) MSME support desk 3) Apprenticeship and internship pathways',
    assets: 'Declared as per affidavit'
  },
  environment: {
    motto: 'Clean air, clean water, and resilient neighborhoods.',
    details: 'Represents climate-aware local development with practical sustainability priorities.',
    workDone: 'Led tree plantation, lake clean-up, and local waste segregation awareness events.',
    agenda: '1) Urban green cover plan 2) Waste management reform 3) Water conservation roadmap',
    assets: 'Declared as per affidavit'
  },
  transport: {
    motto: 'Smoother traffic, safer roads, and better public transport access.',
    details: 'Focuses on mobility planning, road safety, and last-mile transport reliability.',
    workDone: 'Supported traffic bottleneck mapping and pedestrian safety campaign with residents.',
    agenda: '1) Junction safety upgrades 2) Bus stop modernization 3) Last-mile connectivity improvements',
    assets: 'Declared as per affidavit'
  },
  digital: {
    motto: 'Fast digital services, transparent systems, and citizen-first governance.',
    details: 'Prioritizes digital public service access, grievance tracking, and transparent reporting.',
    workDone: 'Conducted digital service enrollment camps and citizen portal training sessions.',
    agenda: '1) One-window digital help center 2) Real-time grievance tracking 3) Open civic data dashboard',
    assets: 'Declared as per affidavit'
  },
  antiCorruption: {
    motto: 'Clean governance, public accountability, and zero tolerance for corruption.',
    details: 'Focuses on transparent procurement, citizen oversight, and strong complaint handling.',
    workDone: 'Promoted public disclosure meetings and budget awareness sessions for citizens.',
    agenda: '1) Public spending tracker 2) Time-bound grievance disposal 3) Independent social audit support',
    assets: 'Declared as per affidavit'
  },
  nationalParty: {
    motto: 'National vision, local execution, and inclusive development for all.',
    details: 'Aligns local priorities with broader national goals while ensuring constituency-level delivery.',
    workDone: 'Coordinated central/state scheme awareness and beneficiary onboarding drives.',
    agenda: '1) Infrastructure and public service expansion 2) Youth jobs and skill support 3) Welfare delivery transparency',
    assets: 'Declared as per affidavit'
  },
  regionalParty: {
    motto: 'Regional pride, local identity, and constituency-first governance.',
    details: 'Represents regional aspirations with strong focus on language, culture, and local economy.',
    workDone: 'Supported local business promotion and constituency grievance redressal camps.',
    agenda: '1) Region-specific development package 2) Cultural and language support 3) Local industry boost',
    assets: 'Declared as per affidavit'
  },
  independent: {
    motto: 'People above party, accountability above politics.',
    details: 'Independent public representative focused on issue-based decisions and transparent communication.',
    workDone: 'Ran direct citizen consultation meetings and local issue tracking groups.',
    agenda: '1) Open monthly public report card 2) Ward-level issue resolution 3) Non-partisan decision making',
    assets: 'Declared as per affidavit'
  },
  studentLeader: {
    motto: 'Young ideas, practical action, and future-ready leadership.',
    details: 'Youth-focused candidate emphasizing education quality, skills, innovation, and civic participation.',
    workDone: 'Organized student mentorship, career guidance, and volunteer-driven civic projects.',
    agenda: '1) Education and skill mission 2) Startup and internship ecosystem 3) Sports and youth centers',
    assets: 'Declared as per affidavit'
  }
};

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
        localStorage.setItem('adminRole', data.data.admin.role);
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
    initAdminPanels();
    updateVoterRollStepUI();
    await loadDashboardStats();
    await checkElectionStatus();
    await loadCandidates();
    await loadVoters();
    await loadRiskSummary();
    await loadNotices();
    await loadVoterRollStats();
    await loadVoterRollProposals();
    await loadBlockchainOverview();
    await loadAuditLogs();
    await loadAdmins();
  } catch (error) {
    console.error('Dashboard initialization error:', error);
    showAlert('Failed to load dashboard. Please refresh.', 'error');
  }
}

function getCandidateFormValues() {
  const data = {};
  CANDIDATE_FIELD_IDS.forEach((id) => {
    const el = document.getElementById(id);
    if (el) data[id] = el.value;
  });
  return data;
}

function setCandidateFormValues(data = {}, options = {}) {
  const skipNameAndImage = Boolean(options.skipNameAndImage);
  CANDIDATE_FIELD_IDS.forEach((id) => {
    if (skipNameAndImage && id === 'candidateName') return;
    const el = document.getElementById(id);
    if (el && Object.prototype.hasOwnProperty.call(data, id)) {
      el.value = data[id];
    }
  });
}

function initAdminPanels() {
  const tabButtons = document.querySelectorAll('.admin-tab-btn');
  if (!tabButtons.length) return;

  const switchPanel = (panel) => {
    activeAdminPanel = panel;
    document.querySelectorAll('.admin-tab-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.target === panel);
    });
    document.querySelectorAll('.admin-panel').forEach((el) => {
      el.classList.toggle('hidden-panel', el.dataset.panel !== panel);
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  tabButtons.forEach((btn) => {
    btn.addEventListener('click', () => switchPanel(btn.dataset.target));
  });

  switchPanel(activeAdminPanel);
}

function updateVoterRollStepUI() {
  const indicator = document.getElementById('rollStepIndicator');
  const step1 = document.querySelector('.roll-step-1');
  const step2 = document.querySelector('.roll-step-2');
  if (!step1 || !step2) return;

  step1.classList.toggle('hidden', voterRollStep !== 1);
  step2.classList.toggle('hidden', voterRollStep !== 2);
  if (indicator) {
    indicator.textContent =
      voterRollStep === 1 ? 'Step 1 of 2: Add CSV' : 'Step 2 of 2: Review & Confirm';
  }
}

function setText(id, value) {
  const el = document.getElementById(id);
  if (el) el.textContent = value;
}

function parseCsvRowCount(csvText) {
  const lines = String(csvText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length <= 1) return 0;
  return lines.length - 1;
}

async function loadVoterRollCsvFromFile() {
  const fileInput = document.getElementById('voterRollFile');
  const fileNameEl = document.getElementById('rollFileName');
  const textArea = document.getElementById('voterRollCsv');
  const file = fileInput?.files?.[0];

  if (!file) {
    showAlert('Please select a CSV file first.', 'warning');
    return;
  }

  if (fileNameEl) fileNameEl.textContent = file.name;

  try {
    const content = await file.text();
    if (textArea) textArea.value = content;
    const rowCount = parseCsvRowCount(content);
    showAlert(`CSV file loaded successfully. Rows detected: ${rowCount}`, 'success');
  } catch (error) {
    console.error('Read voter roll file error:', error);
    showAlert('Failed to read CSV file.', 'error');
  }
}

async function loadVoterRollStats() {
  const token = localStorage.getItem('adminToken');
  try {
    const [statsResponse, anchorResponse] = await Promise.all([
      fetch(`${API_URL}/admin/voter-roll/stats`, {
        headers: { 'Authorization': `Bearer ${token}` }
      }),
      fetch(`${API_URL}/admin/voter-roll/anchor-status`, {
        headers: { 'Authorization': `Bearer ${token}` }
      })
    ]);
    const data = await statsResponse.json();
    if (!data.success) return;

    const anchorData = await anchorResponse.json();
    const anchorVersionEl = document.getElementById('rollAnchorVersion');
    const anchorStatusEl = document.getElementById('rollAnchorStatus');
    if (anchorData.success) {
      if (anchorVersionEl) anchorVersionEl.textContent = String(anchorData.data.version ?? '-');
      if (anchorStatusEl) {
        const shortHash = String(anchorData.data.currentHash || '').slice(0, 18);
        anchorStatusEl.textContent = anchorData.data.currentHash
          ? `On-chain hash: ${shortHash}...`
          : 'On-chain hash: not anchored yet';
      }
    } else {
      if (anchorVersionEl) anchorVersionEl.textContent = '-';
      if (anchorStatusEl) anchorStatusEl.textContent = anchorData.message || 'On-chain anchor unavailable';
    }

    const totalEl = document.getElementById('rollTotal');
    const activeEl = document.getElementById('rollActive');
    const topStatesEl = document.getElementById('rollTopStates');
    if (totalEl) totalEl.textContent = data.data.totalEntries ?? 0;
    if (activeEl) activeEl.textContent = data.data.activeEntries ?? 0;
    if (topStatesEl) {
      const top = Array.isArray(data.data.topStates) ? data.data.topStates : [];
      topStatesEl.textContent =
        top.length > 0
          ? `Top states: ${top.map((s) => `${s._id} (${s.count})`).join(', ')}`
          : 'Top states: no data';
    }
  } catch (error) {
    console.error('Load voter roll stats error:', error);
  }
}

async function loadVoterRollProposals() {
  const token = localStorage.getItem('adminToken');
  const box = document.getElementById('rollProposals');
  if (!box) return;

  try {
    const response = await fetch(`${API_URL}/admin/voter-roll/proposals`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    const data = await response.json();
    if (!data.success) {
      box.innerHTML = `<p style="color:#ef4444;">Failed to load proposals.</p>`;
      return;
    }

    const proposals = data.data || [];
    const minApprovals = data.meta?.minApprovals ?? 2;
    if (!proposals.length) {
      box.innerHTML = `<p style="color:#6b7280;">No voter-roll proposals yet.</p>`;
      return;
    }

    box.innerHTML = `
      <div class="table-container">
        <table>
          <thead>
            <tr>
              <th>Created</th>
              <th>Hash</th>
              <th>Rows</th>
              <th>Approvals</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            ${proposals.map((p) => `
              <tr>
                <td>${new Date(p.createdAt).toLocaleString()}</td>
                <td><code>${String(p.rollHash).slice(0, 14)}...</code></td>
                <td>${p.rowCount}</td>
                <td>${(p.approvals || []).length}/${minApprovals}</td>
                <td>${p.status}</td>
                <td>
                  ${p.status === 'pending'
                    ? `<button class="btn btn-secondary btn-sm" onclick="approveRollProposal('${p._id}')">Approve</button>`
                    : '<span class="badge badge-success">Done</span>'}
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  } catch (error) {
    console.error('Load voter roll proposals error:', error);
    box.innerHTML = `<p style="color:#ef4444;">Failed to load proposals.</p>`;
  }
}

async function importVoterRollCsv() {
  const token = localStorage.getItem('adminToken');
  const csvText = document.getElementById('voterRollCsv')?.value || '';
  const isConfirmed = document.getElementById('rollConfirm')?.checked;
  if (!csvText.trim()) {
    showAlert('Please paste CSV content first.', 'warning');
    return;
  }
  if (!isConfirmed) {
    showAlert('Please confirm voter roll review before creating proposal.', 'warning');
    return;
  }

  const btn = document.getElementById('importRollBtn');
  if (btn) btn.disabled = true;
  try {
    const response = await fetch(`${API_URL}/admin/voter-roll/import`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ csvText })
    });
    const data = await response.json();
    if (!data.success) {
      showAlert(data.message || 'Voter roll import failed', 'error');
      return;
    }
    showAlert(data.message, 'success');
    await loadVoterRollStats();
    await loadVoterRollProposals();
    document.getElementById('voterRollCsv').value = '';
    const rollFileInput = document.getElementById('voterRollFile');
    if (rollFileInput) rollFileInput.value = '';
    const rollFileName = document.getElementById('rollFileName');
    if (rollFileName) rollFileName.textContent = 'No file selected';
    if (document.getElementById('rollConfirm')) document.getElementById('rollConfirm').checked = false;
    voterRollStep = 1;
    updateVoterRollStepUI();
  } catch (error) {
    console.error('Import voter roll error:', error);
    showAlert('Failed to import voter roll.', 'error');
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function approveRollProposal(proposalId) {
  const token = localStorage.getItem('adminToken');
  try {
    const response = await fetch(`${API_URL}/admin/voter-roll/proposals/${proposalId}/approve`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${token}` }
    });
    const data = await response.json();
    if (!data.success) {
      showAlert(data.message || 'Approval failed', 'error');
      return;
    }
    showAlert(data.message, 'success');
    await loadVoterRollStats();
    await loadVoterRollProposals();
  } catch (error) {
    console.error('Approve roll proposal error:', error);
    showAlert('Failed to approve proposal', 'error');
  }
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Communication Center
async function loadNotices() {
  const token = localStorage.getItem('adminToken');
  const tableContainer = document.getElementById('noticesTable');
  if (!tableContainer) return;

  try {
    const response = await fetch(`${API_URL}/admin/notices?includeInactive=true`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    const data = await response.json();
    if (!data.success) {
      tableContainer.innerHTML = `<p style="color:#ef4444;">Failed to load notices.</p>`;
      return;
    }

    if (!data.data.length) {
      tableContainer.innerHTML = `<p style="color:#6b7280;">No notices published yet.</p>`;
      return;
    }

    tableContainer.innerHTML = `
      <div class="table-container">
        <table>
          <thead>
            <tr>
              <th>Title</th>
              <th>Type</th>
              <th>Status</th>
              <th>Published</th>
              <th>Expires</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            ${data.data.map((n) => `
              <tr>
                <td><strong>${escapeHtml(n.title)}</strong><div style="font-size:12px;color:#6b7280;margin-top:4px;">${escapeHtml(n.message)}</div></td>
                <td>${escapeHtml(n.type)}</td>
                <td>${n.isActive ? '<span class="badge badge-success">Active</span>' : '<span class="badge badge-warning">Paused</span>'}</td>
                <td>${new Date(n.publishAt || n.createdAt).toLocaleString()}</td>
                <td>${n.expiresAt ? new Date(n.expiresAt).toLocaleString() : '-'}</td>
                <td>
                  <button class="btn btn-secondary btn-sm" onclick="toggleNotice('${n._id}')">
                    ${n.isActive ? 'Pause' : 'Activate'}
                  </button>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  } catch (error) {
    console.error('Load notices error:', error);
    tableContainer.innerHTML = `<p style="color:#ef4444;">Failed to load notices.</p>`;
  }
}

async function publishNotice() {
  const token = localStorage.getItem('adminToken');
  const title = document.getElementById('noticeTitle')?.value?.trim();
  const type = document.getElementById('noticeType')?.value || 'general';
  const message = document.getElementById('noticeMessage')?.value?.trim();
  const expiry = document.getElementById('noticeExpiry')?.value || '';

  if (!title || !message) {
    showAlert('Title and message are required for notice.', 'error');
    return;
  }

  const payload = {
    title,
    type,
    message,
    expiresAt: expiry ? new Date(expiry).toISOString() : null
  };

  const btn = document.getElementById('publishNoticeBtn');
  if (btn) btn.disabled = true;

  try {
    const response = await fetch(`${API_URL}/admin/notices`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });
    const data = await response.json();
    if (!data.success) {
      showAlert(data.message || 'Failed to publish notice', 'error');
      return;
    }
    showAlert('Notice published to voters.', 'success');
    document.getElementById('noticeForm')?.reset();
    await loadNotices();
  } catch (error) {
    console.error('Publish notice error:', error);
    showAlert('Failed to publish notice', 'error');
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function toggleNotice(noticeId) {
  const token = localStorage.getItem('adminToken');
  try {
    const response = await fetch(`${API_URL}/admin/notices/${noticeId}/toggle`, {
      method: 'PATCH',
      headers: { 'Authorization': `Bearer ${token}` }
    });
    const data = await response.json();
    if (!data.success) {
      showAlert(data.message || 'Failed to update notice', 'error');
      return;
    }
    showAlert(data.message, 'success');
    await loadNotices();
  } catch (error) {
    console.error('Toggle notice error:', error);
    showAlert('Failed to update notice', 'error');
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
  const adminRole = localStorage.getItem('adminRole');
  const canApprove = adminRole !== 'auditor';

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
                <th>Voter ID</th>
                <th>Constituency</th>
                <th>Approval</th>
                <th>Eligibility</th>
                <th>Verified</th>
                <th>Voted</th>
                <th>Registered</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              ${data.data.map(voter => `
                <tr>
                  <td><strong>${voter.username}</strong></td>
                  <td>${voter.email}</td>
                  <td>${voter.aadhar}</td>
                  <td>${voter.voterId || '-'}</td>
                  <td>${voter.constituency || '-'}</td>
                  <td>
                    ${voter.isApproved
                      ? '<span class="badge badge-success">Approved</span>'
                      : '<span class="badge badge-warning">Pending</span>'}
                  </td>
                  <td><span class="badge badge-info">${voter.eligibilityStatus || '-'}</span></td>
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
                  <td>
                    ${!canApprove
                      ? '<span class="badge badge-info">Read-only</span>'
                      : (voter.isApproved
                        ? '<span class="badge badge-info">Locked</span>'
                        : `
                          <div style="display:flex; gap:6px;">
                            <button class="btn btn-success btn-sm" onclick="approveVoter('${voter._id}')">Approve</button>
                            <button class="btn btn-danger btn-sm" onclick="rejectVoter('${voter._id}')">Reject</button>
                          </div>
                        `)}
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

// Approve Voter
async function approveVoter(voterId) {
  const token = localStorage.getItem('adminToken');

  try {
    const response = await fetch(`${API_URL}/admin/voters/${voterId}/approve`, {
      method: 'PATCH',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });

    const data = await response.json();
    if (data.success) {
      showAlert('Voter approved successfully!', 'success');
      await loadVoters();
      await loadDashboardStats();
    } else {
      showAlert(data.message || 'Failed to approve voter', 'error');
    }
  } catch (error) {
    console.error('Approve voter error:', error);
    showAlert('Failed to approve voter', 'error');
  }
}

// Reject Voter
async function rejectVoter(voterId) {
  if (!confirm('Reject and remove this voter?')) {
    return;
  }

  const token = localStorage.getItem('adminToken');

  try {
    const response = await fetch(`${API_URL}/admin/voters/${voterId}/reject`, {
      method: 'PATCH',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });

    const data = await response.json();
    if (data.success) {
      showAlert('Voter rejected.', 'success');
      await loadVoters();
      await loadDashboardStats();
    } else {
      showAlert(data.message || 'Failed to reject voter', 'error');
    }
  } catch (error) {
    console.error('Reject voter error:', error);
    showAlert('Failed to reject voter', 'error');
  }
}

// Load Risk Summary
async function loadRiskSummary() {
  const token = localStorage.getItem('adminToken');
  try {
    const response = await fetch(`${API_URL}/admin/risk-summary`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    const data = await response.json();
    if (!data.success) return;

    const summary = data.data;
    const setText = (id, value) => {
      const el = document.getElementById(id);
      if (el) el.textContent = value;
    };

    setText('riskBlockedUsers', summary.blockedUsers ?? 0);
    setText('riskHighFails', summary.highFailUsers ?? 0);
    setText('riskPending7d', summary.stalePendingApprovals ?? 0);
    setText('riskFaceFail24h', summary.recentFaceFailures ?? 0);
    setText('riskCritical24h', summary.criticalActions24h ?? 0);
    setText('riskRoleChanges7d', summary.adminRoleChanges7d ?? 0);
  } catch (error) {
    console.error('Load risk summary error:', error);
  }
}

// Load Audit Logs
async function loadAuditLogs() {
  const token = localStorage.getItem('adminToken');

  try {
    const q = document.getElementById('auditSearch')?.value?.trim() || '';
    const action = document.getElementById('auditAction')?.value?.trim() || '';
    const entity = document.getElementById('auditEntity')?.value?.trim() || '';
    const actorRole = document.getElementById('auditRole')?.value?.trim() || '';
    const params = new URLSearchParams({
      limit: String(AUDIT_LIMIT),
      page: String(auditPage)
    });
    if (q) params.set('q', q);
    if (action) params.set('action', action);
    if (entity) params.set('entity', entity);
    if (actorRole) params.set('actorRole', actorRole);

    const response = await fetch(`${API_URL}/admin/audit-logs?${params.toString()}`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });

    const data = await response.json();
    const tableContainer = document.getElementById('auditLogsTable');

    if (!tableContainer) return;

    if (response.status === 403) {
      tableContainer.innerHTML = `
        <div class="text-center" style="padding: 20px; color: #6b7280;">
          <div style="font-size: 48px; margin-bottom: 10px;">&#x1F512;</div>
          <p>Not authorized to view audit logs.</p>
        </div>
      `;
      return;
    }

    auditTotalPages = data.paging?.totalPages || 1;
    const pageInfo = document.getElementById('auditPageInfo');
    if (pageInfo) pageInfo.textContent = `Page ${auditPage} / ${auditTotalPages}`;
    const prevBtn = document.getElementById('auditPrevBtn');
    const nextBtn = document.getElementById('auditNextBtn');
    if (prevBtn) prevBtn.disabled = auditPage <= 1;
    if (nextBtn) nextBtn.disabled = auditPage >= auditTotalPages;

    if (data.success && data.data.length > 0) {
      tableContainer.innerHTML = `
        <div class="table-container">
          <table>
            <thead>
              <tr>
                <th>Time</th>
                <th>Action</th>
                <th>Entity</th>
                <th>Actor Role</th>
                <th>IP</th>
                <th>Metadata</th>
              </tr>
            </thead>
            <tbody>
              ${data.data.map(log => `
                <tr>
                  <td>${new Date(log.createdAt).toLocaleString()}</td>
                  <td><strong>${log.action}</strong></td>
                  <td>${log.entity}${log.entityId ? ` (${log.entityId})` : ''}</td>
                  <td>${log.actorRole}</td>
                  <td>${log.ip || ''}</td>
                  <td>${log.metadata ? JSON.stringify(log.metadata) : ''}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
    } else {
      tableContainer.innerHTML = `
        <div class="text-center" style="padding: 20px; color: #6b7280;">
          <div style="font-size: 48px; margin-bottom: 10px;">&#x1F4D1;</div>
          <p>No audit logs yet.</p>
        </div>
      `;
    }
  } catch (error) {
    console.error('Load audit logs error:', error);
  }
}

// Add Candidate Modal Handlers
if (document.getElementById('addCandidateBtn')) {
  document.getElementById('addCandidateBtn').addEventListener('click', () => {
    document.getElementById('addCandidateModal').classList.add('active');
    const draftRaw = localStorage.getItem(CANDIDATE_DRAFT_KEY);
    if (draftRaw) {
      try {
        setCandidateFormValues(JSON.parse(draftRaw));
      } catch (_) {
      }
    }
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

if (document.getElementById('candidateApplyTemplateBtn')) {
  document.getElementById('candidateApplyTemplateBtn').addEventListener('click', () => {
    const key = document.getElementById('candidateTemplate')?.value;
    if (!key || !CANDIDATE_TEMPLATES[key]) {
      showAlert('Please select a template first.', 'error');
      return;
    }
    const t = CANDIDATE_TEMPLATES[key];
    setCandidateFormValues({
      candidateMotto: t.motto,
      candidateDetails: t.details,
      candidateWorkDone: t.workDone,
      candidateAgenda: t.agenda,
      candidateAssets: t.assets
    });
    showAlert('Template applied.', 'success');
  });
}

if (document.getElementById('candidateSaveDraftBtn')) {
  document.getElementById('candidateSaveDraftBtn').addEventListener('click', () => {
    localStorage.setItem(CANDIDATE_DRAFT_KEY, JSON.stringify(getCandidateFormValues()));
    showAlert('Draft saved in browser.', 'success');
  });
}

if (document.getElementById('candidateLoadLastBtn')) {
  document.getElementById('candidateLoadLastBtn').addEventListener('click', () => {
    const lastRaw = localStorage.getItem(CANDIDATE_LAST_KEY);
    if (!lastRaw) {
      showAlert('No previous candidate data found.', 'error');
      return;
    }
    try {
      const data = JSON.parse(lastRaw);
      setCandidateFormValues(data, { skipNameAndImage: true });
      showAlert('Previous candidate data loaded (name and image kept blank).', 'success');
    } catch (_) {
      showAlert('Stored data is invalid. Please add manually once.', 'error');
    }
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
    const dob = document.getElementById('candidateDob').value;
    const constituency = document.getElementById('candidateConstituency').value.trim();
    const details = document.getElementById('candidateDetails').value.trim();
    const criminalCases = document.getElementById('candidateCriminalCases').value;
    const workDone = document.getElementById('candidateWorkDone').value.trim();
    const agenda = document.getElementById('candidateAgenda').value.trim();
    const assets = document.getElementById('candidateAssets').value.trim();
    const imageFile = document.getElementById('candidateImage').files[0];

    if (!imageFile) {
      showAlert('Please select an image', 'error');
      return;
    }

    const formData = new FormData();
    formData.append('name', name);
    formData.append('party', party);
    formData.append('motto', motto);
    formData.append('dob', dob);
    formData.append('constituency', constituency);
    formData.append('details', details);
    formData.append('criminalCases', criminalCases);
    formData.append('workDone', workDone);
    formData.append('agenda', agenda);
    formData.append('assets', assets);
    formData.append('image', imageFile);

    const submitBtn = document.getElementById('submitCandidateBtn');
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span>Adding...</span>';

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
        localStorage.setItem(CANDIDATE_LAST_KEY, JSON.stringify(getCandidateFormValues()));
        localStorage.removeItem(CANDIDATE_DRAFT_KEY);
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
      submitBtn.innerHTML = '<span>Add Candidate</span>';
    }
  });
}

// Logout Handler
if (document.getElementById('logoutBtn')) {
  document.getElementById('logoutBtn').addEventListener('click', () => {
    if (confirm('Are you sure you want to logout?')) {
      localStorage.removeItem('adminToken');
      localStorage.removeItem('adminRole');
      window.location.href = '/admin';
    }
  });
}

// Load Admins (Role Manager)
async function loadAdmins() {
  const token = localStorage.getItem('adminToken');
  const tableContainer = document.getElementById('adminsTable');
  if (!tableContainer) return;

  try {
    const response = await fetch(`${API_URL}/admin/admins`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });

    const data = await response.json();

    if (response.status === 403) {
      document.getElementById('roleManagerCard')?.classList.add('hidden');
      return;
    }

    if (data.success && data.data.length > 0) {
      tableContainer.innerHTML = `
        <div class="table-container">
          <table>
            <thead>
              <tr>
                <th>Username</th>
                <th>Role</th>
                <th>Created</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              ${data.data.map(admin => `
                <tr>
                  <td><strong>${admin.username}</strong></td>
                  <td>
                    <select class="form-input" style="min-width: 160px;" data-admin-id="${admin._id}">
                      <option value="super_admin" ${admin.role === 'super_admin' ? 'selected' : ''}>super_admin</option>
                      <option value="admin" ${admin.role === 'admin' ? 'selected' : ''}>admin</option>
                      <option value="election_officer" ${admin.role === 'election_officer' ? 'selected' : ''}>election_officer</option>
                      <option value="auditor" ${admin.role === 'auditor' ? 'selected' : ''}>auditor</option>
                    </select>
                  </td>
                  <td>${new Date(admin.createdAt).toLocaleDateString()}</td>
                  <td>
                    <button class="btn btn-primary btn-sm" onclick="updateAdminRole('${admin._id}')">
                      Save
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
        <div class="text-center" style="padding: 20px; color: #6b7280;">
          <div style="font-size: 48px; margin-bottom: 10px;">&#x1F4D1;</div>
          <p>No admins found.</p>
        </div>
      `;
    }
  } catch (error) {
    console.error('Load admins error:', error);
  }
}

// Update Admin Role
async function updateAdminRole(adminId) {
  const token = localStorage.getItem('adminToken');
  const select = document.querySelector(`select[data-admin-id="${adminId}"]`);
  if (!select) return;

  try {
    const response = await fetch(`${API_URL}/admin/admins/${adminId}/role`, {
      method: 'PATCH',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ role: select.value })
    });

    const data = await response.json();
    if (data.success) {
      showAlert('Role updated successfully!', 'success');
    } else {
      showAlert(data.message || 'Failed to update role', 'error');
    }
  } catch (error) {
    console.error('Update admin role error:', error);
    showAlert('Failed to update role', 'error');
  }
}
// Refresh Audit Logs
if (document.getElementById('refreshAuditBtn')) {
  document.getElementById('refreshAuditBtn').addEventListener('click', async () => {
    auditPage = 1;
    await loadAuditLogs();
  });
}

if (document.getElementById('refreshRiskBtn')) {
  document.getElementById('refreshRiskBtn').addEventListener('click', async () => {
    await loadRiskSummary();
  });
}

if (document.getElementById('refreshBlockchainBtn')) {
  document.getElementById('refreshBlockchainBtn').addEventListener('click', async () => {
    await loadBlockchainOverview();
  });
}

if (document.getElementById('checkBlockchainTxBtn')) {
  document.getElementById('checkBlockchainTxBtn').addEventListener('click', async () => {
    await checkBlockchainTransaction();
  });
}

if (document.getElementById('noticeForm')) {
  document.getElementById('noticeForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    await publishNotice();
  });
}

if (document.getElementById('refreshNoticesBtn')) {
  document.getElementById('refreshNoticesBtn').addEventListener('click', async () => {
    await loadNotices();
  });
}

if (document.getElementById('voterRollForm')) {
  document.getElementById('voterRollForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    await importVoterRollCsv();
  });
}

if (document.getElementById('refreshRollStatsBtn')) {
  document.getElementById('refreshRollStatsBtn').addEventListener('click', async () => {
    await loadVoterRollStats();
    await loadVoterRollProposals();
  });
}

async function loadBlockchainOverview() {
  const token = localStorage.getItem('adminToken');
  try {
    const response = await fetch(`${API_URL}/admin/blockchain/overview`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    const data = await response.json();
    if (!data.success) {
      showAlert(data.message || 'Failed to load blockchain overview', 'error');
      return;
    }

    const d = data.data || {};
    setText('bcNetworkName', d.networkName || '-');
    setText('bcChainId', String(d.chainId ?? '-'));
    setText('bcLatestBlock', String(d.latestBlock ?? '-'));
    setText('bcContractAddress', d.contractAddress || '-');
    setText('bcAdminWallet', d.adminWalletAddress || '-');
    setText('bcGasPrice', d.gasPriceWei || '-');
    setText('bcElectionStatus', d.electionActive ? 'Active' : 'Inactive');
    setText('bcTotalVotes', String(d.totalVotes ?? 0));
    setText('bcCandidateCount', String(d.candidateCount ?? 0));
    setText('bcRollHash', d.currentVoterRollHash || 'Not anchored');

    const txBox = document.getElementById('blockchainRecentTxs');
    const txs = Array.isArray(d.recentTransactions) ? d.recentTransactions : [];
    if (txBox) {
      if (!txs.length) {
        txBox.innerHTML = '<p style="color:#6b7280;">No on-chain actions logged yet.</p>';
      } else {
        txBox.innerHTML = `
          <div class="table-container">
            <table>
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Action</th>
                  <th>Entity</th>
                  <th>Tx Hash</th>
                </tr>
              </thead>
              <tbody>
                ${txs.map((tx) => `
                  <tr>
                    <td>${new Date(tx.createdAt).toLocaleString()}</td>
                    <td>${tx.action || ''}</td>
                    <td>${tx.entity || ''}</td>
                    <td style="font-family:monospace;font-size:12px;">${tx.transactionHash || ''}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        `;
      }
    }
  } catch (error) {
    console.error('Load blockchain overview error:', error);
    showAlert('Failed to load blockchain data.', 'error');
  }
}

async function checkBlockchainTransaction() {
  const input = document.getElementById('bcTxHashInput');
  const result = document.getElementById('bcTxCheckResult');
  const hash = String(input?.value || '').trim();

  if (!hash || !hash.startsWith('0x') || hash.length < 20) {
    if (result) result.textContent = 'Please enter a valid transaction hash.';
    return;
  }

  if (result) result.textContent = 'Checking transaction on chain...';
  try {
    const response = await fetch(`${API_URL}/voting/transaction-public/${encodeURIComponent(hash)}`);
    const data = await response.json();
    if (!data.success) {
      if (result) result.textContent = data.message || 'Transaction not found.';
      return;
    }
    if (result) {
      result.textContent = `Status: ${data.data.status} | Block: ${data.data.blockNumber} | Gas Used: ${data.data.gasUsed}`;
    }
  } catch (error) {
    console.error('Transaction check error:', error);
    if (result) result.textContent = 'Failed to verify transaction.';
  }
}

if (document.getElementById('loadRollFileBtn')) {
  document.getElementById('loadRollFileBtn').addEventListener('click', async () => {
    await loadVoterRollCsvFromFile();
  });
}

if (document.getElementById('voterRollFile')) {
  document.getElementById('voterRollFile').addEventListener('change', async () => {
    const fileInput = document.getElementById('voterRollFile');
    const fileNameEl = document.getElementById('rollFileName');
    const file = fileInput?.files?.[0];
    if (fileNameEl) fileNameEl.textContent = file ? file.name : 'No file selected';
    if (file) {
      await loadVoterRollCsvFromFile();
    }
  });
}

if (document.getElementById('rollNextBtn')) {
  document.getElementById('rollNextBtn').addEventListener('click', () => {
    const csvText = document.getElementById('voterRollCsv')?.value || '';
    const rowCount = parseCsvRowCount(csvText);
    if (rowCount <= 0) {
      showAlert('Paste valid CSV with header + at least 1 row.', 'warning');
      return;
    }
    const summary = document.getElementById('rollSummary');
    if (summary) summary.textContent = `Rows detected: ${rowCount}. Proposal will require multi-admin approval.`;
    voterRollStep = 2;
    updateVoterRollStepUI();
  });
}

if (document.getElementById('rollBackBtn')) {
  document.getElementById('rollBackBtn').addEventListener('click', () => {
    voterRollStep = 1;
    updateVoterRollStepUI();
  });
}

if (document.getElementById('auditPrevBtn')) {
  document.getElementById('auditPrevBtn').addEventListener('click', async () => {
    if (auditPage <= 1) return;
    auditPage--;
    await loadAuditLogs();
  });
}

if (document.getElementById('auditNextBtn')) {
  document.getElementById('auditNextBtn').addEventListener('click', async () => {
    if (auditPage >= auditTotalPages) return;
    auditPage++;
    await loadAuditLogs();
  });
}

['auditSearch', 'auditAction', 'auditEntity', 'auditRole'].forEach((id) => {
  const el = document.getElementById(id);
  if (!el) return;
  const eventName = id === 'auditSearch' ? 'input' : 'change';
  el.addEventListener(eventName, async () => {
    auditPage = 1;
    await loadAuditLogs();
  });
});

if (document.getElementById('refreshAdminsBtn')) {
  document.getElementById('refreshAdminsBtn').addEventListener('click', async () => {
    await loadAdmins();
  });
}
