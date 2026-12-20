const APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbxmJVw9JpZ7s5VKACrLxrCd2y8hO8466WZEyu2q5syhWKnap66nbONM_Z4yCLJq2NjS/exec';

const STAR_OFF_COLOR = '#3a4152';
const STAR_HOVER_COLOR = '#ffd479';
const STAR_ACTIVE_COLOR = '#f5b942';

const STAR_SELECTOR =
  '#starRating .star, .star-rating .star, #starRating [data-value], .star-rating [data-value], [data-star]';

document.addEventListener('DOMContentLoaded', () => {
  syncStarsUI(getNoteValue());

  const form = document.getElementById('avisForm') || document.querySelector('form');
  if (form) {
    form.addEventListener('submit', handleSubmit);
  }
});

function getStarContainer(fromEl = null) {
  return (
    fromEl?.closest('#starRating, .star-rating') ||
    document.getElementById('starRating') ||
    document.querySelector('.star-rating')
  );
}

function getNoteInput(container = null) {
  return (
    document.getElementById('note') ||
    document.querySelector('input[name="note"]') ||
    container?.querySelector('input[type="hidden"]') ||
    null
  );
}

function getStarValue(el, idx) {
  return Number(el.dataset.value ?? el.dataset.star ?? el.getAttribute('value') ?? idx + 1);
}

function syncStarsUI(value, hoverValue = 0) {
  const container = getStarContainer();
  if (!container) return;

  const stars = Array.from(container.querySelectorAll('.star, [data-value], [data-star]'));
  const activeValue = Number(value || 0);

  stars.forEach((star, idx) => {
    const starValue = getStarValue(star, idx);
    const isActive = starValue <= activeValue && activeValue > 0;
    const isHover = hoverValue > 0 && starValue <= hoverValue;

    star.classList.toggle('active', isActive);
    star.classList.toggle('selected', isActive);
    star.classList.toggle('hover', isHover);
    star.setAttribute('aria-pressed', String(isActive));
    star.style.pointerEvents = 'auto';
    star.style.cursor = 'pointer';

    if (hoverValue > 0) {
      star.style.color = isHover ? STAR_HOVER_COLOR : STAR_OFF_COLOR;
    } else {
      star.style.color = isActive ? STAR_ACTIVE_COLOR : STAR_OFF_COLOR;
    }
  });
}

// Event delegation fi capture phase bech njoum y-e5dmou dima
document.addEventListener(
  'click',
  (e) => {
    const star = e.target.closest(STAR_SELECTOR);
    if (!star) return;

    const container = getStarContainer(star);
    if (!container) return;

    const stars = Array.from(container.querySelectorAll('.star, [data-value], [data-star]'));
    const idx = stars.indexOf(star);
    const value = getStarValue(star, idx);
    if (!value) return;

    e.preventDefault();
    e.stopPropagation();

    const noteInput = getNoteInput(container);
    if (noteInput) {
      noteInput.value = String(value);
      noteInput.dispatchEvent(new Event('change', { bubbles: true }));
    }
    container.dataset.selectedNote = String(value);

    syncStarsUI(value, 0);
  },
  true
);

document.addEventListener(
  'mouseover',
  (e) => {
    const star = e.target.closest(STAR_SELECTOR);
    if (!star) return;

    const container = getStarContainer(star);
    if (!container) return;

    const stars = Array.from(container.querySelectorAll('.star, [data-value], [data-star]'));
    const idx = stars.indexOf(star);
    const value = getStarValue(star, idx);

    syncStarsUI(getNoteValue(), value);
  },
  true
);

document.addEventListener(
  'mouseout',
  (e) => {
    const container = e.target.closest('#starRating, .star-rating');
    if (!container) return;
    if (container.contains(e.relatedTarget)) return;

    syncStarsUI(getNoteValue(), 0);
  },
  true
);

function resetStarRating() {
  const container = getStarContainer();
  const noteInput = getNoteInput(container);

  if (noteInput) noteInput.value = '';
  if (container) container.dataset.selectedNote = '';

  syncStarsUI(0, 0);
}

function getFieldValue(ids, fallbackSelector = '') {
  for (const id of ids) {
    const el = document.getElementById(id);
    if (el && typeof el.value === 'string') return el.value.trim();
  }
  if (fallbackSelector) {
    const el = document.querySelector(fallbackSelector);
    if (el && typeof el.value === 'string') return el.value.trim();
  }
  return '';
}

function getNoteValue() {
  const container = getStarContainer();
  const noteInput = getNoteInput(container);
  if (noteInput && noteInput.value.trim()) return noteInput.value.trim();
  return (container?.dataset.selectedNote || '').trim();
}

async function handleSubmit(event) {
  event.preventDefault();

  const note = getNoteValue();
  if (!note) {
    showStatus('Choisis une note globale (étoiles) avant d’envoyer.', true);
    return;
  }

  const nom = getFieldValue(['nom'], '[name="nom"]');
  const prenom = getFieldValue(['prenom'], '[name="prenom"]');
  const nomPrenom =
    getFieldValue(['nomPrenom'], '[name="nomPrenom"]') ||
    [nom, prenom].filter(Boolean).join(' ');

  const identiteSaisie = getFieldValue(['identite'], '[name="identite"]');
  const identiteFinale = nomPrenom
    ? (identiteSaisie ? `${nomPrenom} (${identiteSaisie})` : nomPrenom)
    : (identiteSaisie || 'Anonyme');

  const payload = {
    nomPrenom,
    identite: identiteFinale,
    note,
    commentPositif: getFieldValue(['commentPositif', 'positif'], '[name="commentPositif"]'),
    commentNegatif: getFieldValue(['commentNegatif', 'negatif'], '[name="commentNegatif"]'),
    commentCoach: getFieldValue(['commentCoach', 'coachs', 'coach'], '[name="commentCoach"]'),
    commentService: getFieldValue(['commentService', 'service'], '[name="commentService"]'),
    commentTempsTravail: getFieldValue(['commentTempsTravail', 'tempsTravail'], '[name="commentTempsTravail"]'),
    commentMateriel: getFieldValue(['commentMateriel', 'materiel'], '[name="commentMateriel"]')
  };

  const submitBtn = event.target.querySelector('button[type="submit"]');
  if (submitBtn) submitBtn.disabled = true;
  showStatus('Envoi en cours...', false);

  try {
    await envoyerAvisVersSheet(payload);
    showStatus('Merci ! Ton avis a bien été envoyé.', false);
    event.target.reset();
    resetStarRating();
  } catch (err) {
    console.error('Erreur envoi Apps Script :', err);
    showStatus("Erreur lors de l'envoi. Vérifie le lien Apps Script.", true);
  } finally {
    if (submitBtn) submitBtn.disabled = false;
  }
}

async function envoyerAvisVersSheet(payload) {
  if (!APPS_SCRIPT_URL || !APPS_SCRIPT_URL.includes('/exec')) {
    throw new Error('APPS_SCRIPT_URL manquante ou invalide');
  }

  await fetch(APPS_SCRIPT_URL, {
    method: 'POST',
    mode: 'no-cors',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload)
  });
}

function showStatus(message, isError) {
  const el = document.getElementById('statusMessage') || document.getElementById('formStatus');
  if (!el) return;
  el.textContent = message;
  el.style.color = isError ? '#ff6b6b' : '#38d977';
}
