const API_URL = 'http://localhost:5000/api';

let resultsChart = null;
let turnoutChart = null;
let refreshTimer = null;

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

async function initLiveResults() {
  try {
    await checkElectionStatus();
    await loadResults();
    await loadNotaAnalytics();
    await loadTurnoutTimeline();
    startAutoRefresh();
  } catch (error) {
    console.error('Live results initialization error:', error);
    showAlert('Failed to load live results. Please refresh.', 'error');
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
        badge.textContent = '\u{1F7E2} Election Active';
      } else {
        badge.className = 'badge badge-danger';
        badge.textContent = '\u{1F534} Election Ended';
      }
    }
  } catch (error) {
    console.error('Check election status error:', error);
  }
}

async function loadResults() {
  try {
    const response = await fetch(`${API_URL}/voting/results`);
    const data = await response.json();

    if (data.success) {
      const results = data.data.results;
      const totalVotes = data.data.totalVotes;

      document.getElementById('totalVotes').textContent = totalVotes;
      document.getElementById('totalCandidates').textContent = results.length;

      if (results.length > 0) {
        const leading = results.reduce((prev, current) =>
          (prev.voteCount > current.voteCount) ? prev : current
        );
        document.getElementById('leadingCandidate').textContent = leading.name;
      }

      displayResultsTable(results, totalVotes);
      displayResultsChart(results);
      updateLastUpdated();
    }
  } catch (error) {
    console.error('Load results error:', error);
    showAlert('Failed to load results.', 'error');
  }
}

function displayResultsTable(results, totalVotes) {
  const tableContainer = document.getElementById('resultsTable');

  if (results.length === 0) {
    tableContainer.innerHTML = `
      <div class="text-center" style="padding: 40px; color: #6b7280;">
        <div style="font-size: 48px; margin-bottom: 15px;">&#x1F4CA;</div>
        <p>No votes have been cast yet.</p>
      </div>
    `;
    return;
  }

  const sortedResults = [...results].sort((a, b) => b.voteCount - a.voteCount);

  tableContainer.innerHTML = `
    <div class="table-container">
      <table>
        <thead>
          <tr>
            <th>Rank</th>
            <th>Candidate Name</th>
            <th>Votes Received</th>
            <th>Vote Share</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          ${sortedResults.map((candidate, index) => {
            const percentage = totalVotes > 0 ? ((candidate.voteCount / totalVotes) * 100).toFixed(2) : 0;
            const isLeading = index === 0 && candidate.voteCount > 0;
            return `
              <tr>
                <td><strong>${index + 1}</strong></td>
                <td><strong>${candidate.name}</strong></td>
                <td>${candidate.voteCount}</td>
                <td>
                  <div style="display: flex; align-items: center; gap: 10px;">
                    <div style="flex: 1; background: #e5e7eb; height: 8px; border-radius: 4px; overflow: hidden;">
                      <div style="width: ${percentage}%; height: 100%; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);"></div>
                    </div>
                    <span style="min-width: 50px; text-align: right;">${percentage}%</span>
                  </div>
                </td>
                <td>
                  ${isLeading 
                    ? '<span class="badge badge-success">&#x1F451; Leading</span>' 
                    : '<span class="badge badge-info">&#x1F3AF; Competing</span>'}
                </td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function displayResultsChart(results) {
  const ctx = document.getElementById('resultsChart').getContext('2d');

  if (resultsChart) {
    resultsChart.destroy();
  }

  if (results.length === 0) {
    return;
  }

  const labels = results.map(r => r.name);
  const votes = results.map(r => r.voteCount);

  const colors = [
    'rgba(102, 126, 234, 0.8)',
    'rgba(118, 75, 162, 0.8)',
    'rgba(16, 185, 129, 0.8)',
    'rgba(245, 158, 11, 0.8)',
    'rgba(239, 68, 68, 0.8)',
    'rgba(59, 130, 246, 0.8)',
  ];

  resultsChart = new Chart(ctx, {
    type: 'pie',
    data: {
      labels: labels,
      datasets: [{
        label: 'Votes',
        data: votes,
        backgroundColor: colors.slice(0, results.length),
        borderColor: 'white',
        borderWidth: 2
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            padding: 20,
            font: {
              size: 14
            }
          }
        },
        tooltip: {
          callbacks: {
            label: function(context) {
              const label = context.label || '';
              const value = context.parsed || 0;
              const total = context.dataset.data.reduce((a, b) => a + b, 0);
              const percentage = ((value / total) * 100).toFixed(2);
              return `${label}: ${value} votes (${percentage}%)`;
            }
          }
        }
      }
    }
  });
}

async function loadNotaAnalytics() {
  try {
    const response = await fetch(`${API_URL}/voting/nota-analytics`);
    const data = await response.json();
    const notaVotesEl = document.getElementById('notaVotes');
    const notaShareEl = document.getElementById('notaShare');
    if (!notaVotesEl || !notaShareEl) return;
    if (data.success) {
      notaVotesEl.textContent = data.data.notaVotes;
      notaShareEl.textContent = `${data.data.notaPercent}%`;
    }
  } catch (error) {
    console.error('Load NOTA analytics error:', error);
  }
}

async function loadTurnoutTimeline() {
  try {
    const response = await fetch(`${API_URL}/voting/turnout-timeline`);
    const data = await response.json();
    if (!data.success) return;

    const ctx = document.getElementById('turnoutChart');
    if (!ctx) return;

    if (turnoutChart) {
      turnoutChart.destroy();
    }

    turnoutChart = new Chart(ctx.getContext('2d'), {
      type: 'line',
      data: {
        labels: data.data.labels,
        datasets: [{
          label: 'Votes',
          data: data.data.counts,
          borderColor: 'rgba(16, 185, 129, 1)',
          backgroundColor: 'rgba(16, 185, 129, 0.15)',
          fill: true,
          tension: 0.3,
          pointRadius: 2
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { grid: { display: false } },
          y: { beginAtZero: true, ticks: { precision: 0 } }
        }
      }
    });
  } catch (error) {
    console.error('Load turnout timeline error:', error);
  }
}

function updateLastUpdated() {
  const lastUpdated = document.getElementById('lastUpdated');
  if (!lastUpdated) return;
  lastUpdated.textContent = new Date().toLocaleTimeString();
}

function startAutoRefresh() {
  if (refreshTimer) clearInterval(refreshTimer);
  refreshTimer = setInterval(async () => {
    await loadResults();
    await loadNotaAnalytics();
    await loadTurnoutTimeline();
  }, 5000);
}

window.addEventListener('DOMContentLoaded', initLiveResults);
