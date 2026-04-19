const API_URL = 'http://localhost:5000/api';

function t(key, fallback) {
  const lang = window.getEvotingLanguage ? window.getEvotingLanguage() : 'en';
  const dict = window.EVOTING_TRANSLATIONS ? window.EVOTING_TRANSLATIONS[lang] : null;
  return (dict && dict[key]) || fallback || key;
}

function renderCandidateCard(candidate) {
  const criminalCases = Number(candidate.criminalCases || 0);
  const dobDate = candidate.dob ? new Date(candidate.dob) : null;
  const dob = dobDate && !Number.isNaN(dobDate.getTime())
    ? dobDate.toLocaleDateString()
    : t('label_na', 'N/A');

  return `
    <div class="candidate-card" style="cursor: default;">
      <img src="${candidate.imageUrl}" alt="${candidate.name}" class="candidate-image"
           onerror="this.src='https://via.placeholder.com/280x220?text=${encodeURIComponent(candidate.name)}'">
      <div class="candidate-info">
        <h3 class="candidate-name">${candidate.name}</h3>
        <span class="candidate-party">${candidate.party}</span>
        <p class="candidate-motto">${candidate.motto || ''}</p>
        <div class="info-grid" style="margin-top: 15px;">
          <div class="info-item">
            <div class="info-label">${t('label_dob', 'DOB')}</div>
            <div class="info-value">${dob}</div>
          </div>
          <div class="info-item">
            <div class="info-label">${t('label_constituency', 'Constituency')}</div>
            <div class="info-value">${candidate.constituency || t('label_na', 'N/A')}</div>
          </div>
          <div class="info-item">
            <div class="info-label">${t('label_criminal_cases', 'Criminal Cases')}</div>
            <div class="info-value">${criminalCases}</div>
          </div>
          <div class="info-item">
            <div class="info-label">${t('label_assets', 'Assets / Properties')}</div>
            <div class="info-value">${candidate.assets || t('label_na', 'N/A')}</div>
          </div>
        </div>
        <div style="margin-top: 15px;">
          <div class="info-label">${t('label_details', 'Details')}</div>
          <div style="margin-top: 6px; color: #6b7280; font-size: 14px;">
            ${candidate.details || t('label_na', 'N/A')}
          </div>
        </div>
        <div style="margin-top: 15px;">
          <div class="info-label">${t('label_work_done', 'Work Done')}</div>
          <div style="margin-top: 6px; color: #6b7280; font-size: 14px;">
            ${candidate.workDone || t('label_na', 'N/A')}
          </div>
        </div>
        <div style="margin-top: 15px;">
          <div class="info-label">${t('label_agenda', 'Political Agenda')}</div>
          <div style="margin-top: 6px; color: #6b7280; font-size: 14px;">
            ${candidate.agenda || t('label_na', 'N/A')}
          </div>
        </div>
      </div>
    </div>
  `;
}

async function loadCandidateProfiles() {
  try {
    const response = await fetch(`${API_URL}/voting/candidate-profiles`);
    const data = await response.json();

    const container = document.getElementById('candidatesContainer');
    if (!container) return;

    if (data.success && data.data.length > 0) {
      container.innerHTML = data.data.map(renderCandidateCard).join('');
    } else {
      container.innerHTML = `
        <div class="text-center" style="padding: 40px; color: #6b7280; grid-column: 1 / -1;">
          <div style="font-size: 48px; margin-bottom: 15px;">&#x1F4CB;</div>
          <p>No candidates available.</p>
        </div>
      `;
    }
  } catch (error) {
    console.error('Load candidate profiles error:', error);
  }
}

window.addEventListener('DOMContentLoaded', loadCandidateProfiles);
