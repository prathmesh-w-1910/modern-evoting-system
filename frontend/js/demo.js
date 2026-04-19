const DEMO_CANDIDATES = [
  { id: 1, name: 'Aarav Patil', party: 'Progress Alliance', motto: 'Growth with Trust', imageUrl: 'https://via.placeholder.com/280x220?text=Aarav' },
  { id: 2, name: 'Meera Deshmukh', party: 'Green Future', motto: 'Sustainable Tomorrow', imageUrl: 'https://via.placeholder.com/280x220?text=Meera' },
  { id: 3, name: 'Rohan Kulkarni', party: 'People First', motto: 'Service Above Self', imageUrl: 'https://via.placeholder.com/280x220?text=Rohan' },
  { id: 4, name: 'NOTA', party: 'None of the Above', motto: 'Your choice matters', imageUrl: 'https://via.placeholder.com/280x220?text=NOTA' }
];

const DEMO_STORAGE_KEY = 'demoVotes';

function t(key, fallback) {
  const lang = window.getEvotingLanguage ? window.getEvotingLanguage() : 'en';
  const dict = window.EVOTING_TRANSLATIONS ? window.EVOTING_TRANSLATIONS[lang] : null;
  return (dict && dict[key]) || fallback || key;
}

function getDemoVotes() {
  const raw = localStorage.getItem(DEMO_STORAGE_KEY);
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch (error) {
    return {};
  }
}

function setDemoVotes(votes) {
  localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(votes));
}

function showDemoAlert() {
  const alert = document.getElementById('demoAlert');
  if (!alert) return;
  alert.classList.remove('hidden');
  setTimeout(() => alert.classList.add('hidden'), 3000);
}

function renderDemoCandidates() {
  const container = document.getElementById('demoCandidates');
  if (!container) return;

  container.innerHTML = DEMO_CANDIDATES.map(candidate => `
    <div class="candidate-card" data-id="${candidate.id}">
      <img src="${candidate.imageUrl}" alt="${candidate.name}" class="candidate-image">
      <div class="candidate-info">
        <h3 class="candidate-name">${candidate.name}</h3>
        <span class="candidate-party">${candidate.party}</span>
        <p class="candidate-motto">${candidate.motto}</p>
        <button class="btn btn-success btn-sm" onclick="castDemoVote(${candidate.id})">
          &#x2705; ${t('demo_vote', 'Demo Vote')}
        </button>
      </div>
    </div>
  `).join('');
}

function renderDemoResults() {
  const votes = getDemoVotes();
  const totalVotes = Object.values(votes).reduce((sum, val) => sum + val, 0);
  const resultsContainer = document.getElementById('demoResults');
  if (!resultsContainer) return;

  const rows = DEMO_CANDIDATES.map(candidate => {
    const count = votes[candidate.id] || 0;
    const percentage = totalVotes > 0 ? ((count / totalVotes) * 100).toFixed(1) : 0;
    return `
      <div style="display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid #e5e7eb;">
        <div>
          <strong>${candidate.name}</strong>
          <div style="font-size: 12px; color: #6b7280;">${candidate.party}</div>
        </div>
        <div style="text-align: right;">
          <div style="font-weight: 600;">${count} votes</div>
          <div style="font-size: 12px; color: #6b7280;">${percentage}%</div>
        </div>
      </div>
    `;
  }).join('');

  resultsContainer.innerHTML = `
    <div>
      <div style="display: flex; justify-content: space-between; margin-bottom: 10px;">
        <strong>Total Votes</strong>
        <span>${totalVotes}</span>
      </div>
      ${rows}
    </div>
  `;
}

function castDemoVote(candidateId) {
  const votes = getDemoVotes();
  votes[candidateId] = (votes[candidateId] || 0) + 1;
  setDemoVotes(votes);
  renderDemoResults();
  showDemoAlert();
}

function resetDemoVotes() {
  localStorage.removeItem(DEMO_STORAGE_KEY);
  renderDemoResults();
}

function initDemo() {
  renderDemoCandidates();
  renderDemoResults();

  const resetBtn = document.getElementById('resetDemoBtn');
  if (resetBtn) {
    resetBtn.addEventListener('click', resetDemoVotes);
  }
}

window.addEventListener('DOMContentLoaded', initDemo);
