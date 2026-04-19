const TRANSLATIONS = {
  en: {
    nav_results: 'Election Results',
    nav_live: 'Live Vote Count',
    nav_candidates: 'Candidate Information',
    nav_demo: 'Demo Mode',
    btn_refresh: 'Refresh',
    btn_home: 'Home',
    btn_results: 'Results',
    btn_live: 'Live Count',
    btn_candidates: 'Candidates',
    btn_demo: 'Demo',
    results_summary: 'Election Summary',
    results_distribution: 'Vote Distribution',
    results_details: 'Detailed Results',
    results_overview: 'Candidates Overview',
    results_total_votes: 'Total Votes Cast',
    results_total_candidates: 'Candidates',
    results_leading: 'Leading Candidate',
    results_turnout: 'Voter Turnout',
    results_nota_votes: 'NOTA Votes',
    results_nota_share: 'NOTA Share',
    candidates_title: 'Candidate Information',
    candidates_subtitle: 'Public profiles of all candidates in this election',
    candidates_loading: 'Loading candidates...',
    candidates_none: 'No candidates available.',
    live_title: 'Live Vote Counting',
    live_subtitle: 'Auto-refreshing results every few seconds',
    live_last_updated: 'Last updated',
    demo_title: 'Mock Election / Demo Mode',
    demo_subtitle: 'Practice voting without blockchain',
    demo_vote: 'Cast Demo Vote',
    demo_reset: 'Reset Demo',
    demo_thanks: 'Thanks for voting in demo mode!',
    label_dob: 'DOB',
    label_constituency: 'Constituency',
    label_criminal_cases: 'Criminal Cases',
    label_assets: 'Assets / Properties',
    label_details: 'Details',
    label_work_done: 'Work Done',
    label_agenda: 'Political Agenda',
    label_na: 'N/A'
  },
  hi: {
    nav_results: 'चुनाव परिणाम',
    nav_live: 'लाइव वोट काउंट',
    nav_candidates: 'उम्मीदवार जानकारी',
    nav_demo: 'डेमो मोड',
    btn_refresh: 'रीफ़्रेश',
    btn_home: 'होम',
    btn_results: 'परिणाम',
    btn_live: 'लाइव काउंट',
    btn_candidates: 'उम्मीदवार',
    btn_demo: 'डेमो',
    results_summary: 'चुनाव सारांश',
    results_distribution: 'मत वितरण',
    results_details: 'विस्तृत परिणाम',
    results_overview: 'उम्मीदवार अवलोकन',
    results_total_votes: 'कुल मत',
    results_total_candidates: 'उम्मीदवार',
    results_leading: 'अग्रणी उम्मीदवार',
    results_turnout: 'मतदाता टर्नआउट',
    results_nota_votes: 'NOTA वोट',
    results_nota_share: 'NOTA प्रतिशत',
    candidates_title: 'उम्मीदवार जानकारी',
    candidates_subtitle: 'इस चुनाव के सभी उम्मीदवारों की सार्वजनिक प्रोफ़ाइल',
    candidates_loading: 'उम्मीदवार लोड हो रहे हैं...',
    candidates_none: 'कोई उम्मीदवार उपलब्ध नहीं है।',
    live_title: 'लाइव वोट काउंटिंग',
    live_subtitle: 'परिणाम हर कुछ सेकंड में अपडेट होते हैं',
    live_last_updated: 'अंतिम अपडेट',
    demo_title: 'मॉक चुनाव / डेमो मोड',
    demo_subtitle: 'ब्लॉकचेन के बिना वोटिंग अभ्यास करें',
    demo_vote: 'डेमो वोट करें',
    demo_reset: 'डेमो रीसेट',
    demo_thanks: 'डेमो मोड में वोट करने के लिए धन्यवाद!',
    label_dob: 'जन्म तिथि',
    label_constituency: 'निर्वाचन क्षेत्र',
    label_criminal_cases: 'आपराधिक मामले',
    label_assets: 'संपत्ति / संपत्तियाँ',
    label_details: 'विवरण',
    label_work_done: 'किया गया काम',
    label_agenda: 'राजनीतिक एजेंडा',
    label_na: 'उपलब्ध नहीं'
  },
  mr: {
    nav_results: 'निवडणूक निकाल',
    nav_live: 'लाईव्ह मतमोजणी',
    nav_candidates: 'उमेदवार माहिती',
    nav_demo: 'डेमो मोड',
    btn_refresh: 'रीफ्रेश',
    btn_home: 'होम',
    btn_results: 'निकाल',
    btn_live: 'लाईव्ह काउंट',
    btn_candidates: 'उमेदवार',
    btn_demo: 'डेमो',
    results_summary: 'निवडणूक सारांश',
    results_distribution: 'मतांचे वितरण',
    results_details: 'सविस्तर निकाल',
    results_overview: 'उमेदवारांचा आढावा',
    results_total_votes: 'एकूण मते',
    results_total_candidates: 'उमेदवार',
    results_leading: 'आघाडीचा उमेदवार',
    results_turnout: 'मतदार टर्नआउट',
    results_nota_votes: 'NOTA मते',
    results_nota_share: 'NOTA टक्केवारी',
    candidates_title: 'उमेदवार माहिती',
    candidates_subtitle: 'या निवडणुकीतील सर्व उमेदवारांची सार्वजनिक माहिती',
    candidates_loading: 'उमेदवार लोड होत आहेत...',
    candidates_none: 'कोणताही उमेदवार उपलब्ध नाही.',
    live_title: 'लाईव्ह मतमोजणी',
    live_subtitle: 'निकाल दर काही सेकंदांनी अपडेट होतात',
    live_last_updated: 'शेवटचा अपडेट',
    demo_title: 'मॉक निवडणूक / डेमो मोड',
    demo_subtitle: 'ब्लॉकचेनशिवाय मतदानाचा सराव करा',
    demo_vote: 'डेमो वोट करा',
    demo_reset: 'डेमो रीसेट',
    demo_thanks: 'डेमो मोडमध्ये मतदान केल्याबद्दल धन्यवाद!',
    label_dob: 'जन्मतारीख',
    label_constituency: 'मतदारसंघ',
    label_criminal_cases: 'गुन्हेगारी प्रकरणे',
    label_assets: 'मालमत्ता / संपत्ती',
    label_details: 'तपशील',
    label_work_done: 'केलेले काम',
    label_agenda: 'राजकीय अजेंडा',
    label_na: 'माहिती नाही'
  }
};

function getSavedLanguage() {
  return localStorage.getItem('evoting_lang') || 'en';
}

function applyTranslations(lang) {
  const dict = TRANSLATIONS[lang] || TRANSLATIONS.en;
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    if (dict[key]) {
      el.textContent = dict[key];
    }
  });

  document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
    const key = el.getAttribute('data-i18n-placeholder');
    if (dict[key]) {
      el.setAttribute('placeholder', dict[key]);
    }
  });
}

function setLanguage(lang) {
  localStorage.setItem('evoting_lang', lang);
  applyTranslations(lang);
  const select = document.getElementById('languageSelect');
  if (select) {
    select.value = lang;
  }
}

function initLanguagePicker() {
  const select = document.getElementById('languageSelect');
  if (!select) return;
  select.value = getSavedLanguage();
  select.addEventListener('change', (e) => setLanguage(e.target.value));
}

window.addEventListener('DOMContentLoaded', () => {
  initLanguagePicker();
  applyTranslations(getSavedLanguage());
});

window.EVOTING_TRANSLATIONS = TRANSLATIONS;
window.getEvotingLanguage = getSavedLanguage;
