/* ─────────────────────────────────────────────────────────────
   Music Player — app.js
   ───────────────────────────────────────────────────────────── */

// ── DOM refs ──────────────────────────────────────────────────
const audio         = document.getElementById('audioEl');
const playPauseBtn  = document.getElementById('playPauseBtn');
const iconPlay      = playPauseBtn.querySelector('.icon-play');
const iconPause     = playPauseBtn.querySelector('.icon-pause');
const prevBtn       = document.getElementById('prevBtn');
const nextBtn       = document.getElementById('nextBtn');
const shuffleBtn    = document.getElementById('shuffleBtn');
const repeatBtn     = document.getElementById('repeatBtn');

const songTitle     = document.getElementById('songTitle');
const songArtist    = document.getElementById('songArtist');
const albumArt      = document.getElementById('albumArt');

const progressTrack = document.getElementById('progressTrack');
const progressFill  = document.getElementById('progressFill');
const progressThumb = document.getElementById('progressThumb');
const currentTimeEl = document.getElementById('currentTime');
const totalDurEl    = document.getElementById('totalDuration');

const volumeTrack   = document.getElementById('volumeTrack');
const volumeFill    = document.getElementById('volumeFill');
const volumeThumb   = document.getElementById('volumeThumb');
const muteBtn       = document.getElementById('muteBtn');
const volIcon       = document.getElementById('volIcon');
const volLabel      = document.getElementById('volLabel');

const fileInput     = document.getElementById('fileInput');
const playlistEl    = document.getElementById('playlist');
const trackCountEl  = document.getElementById('trackCount');
const autoplayToggle= document.getElementById('autoplayToggle');

// ── State ──────────────────────────────────────────────────────
let playlist        = [];   // { name, artist, url, duration }
let currentIndex    = -1;
let isPlaying       = false;
let isShuffle       = false;
let repeatMode      = 'none'; // 'none' | 'one' | 'all'
let isMuted         = false;
let lastVolume      = 0.7;
let isDraggingProgress = false;
let isDraggingVolume   = false;

audio.volume = lastVolume;

// ── SVG paths for volume icon states ──────────────────────────
const VOL_ICONS = {
  high: 'M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z',
  low:  'M18.5 12c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM5 9v6h4l5 5V4L9 9H5z',
  mute: 'M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z',
};

// ── Helpers ────────────────────────────────────────────────────
function formatTime(sec) {
  if (isNaN(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

function clamp(val, min, max) {
  return Math.min(Math.max(val, min), max);
}

// ── Playlist rendering ─────────────────────────────────────────
function renderPlaylist() {
  playlistEl.innerHTML = '';
  trackCountEl.textContent = `${playlist.length} track${playlist.length !== 1 ? 's' : ''}`;

  if (playlist.length === 0) {
    playlistEl.innerHTML = '<li class="empty-state">No songs yet — add some above</li>';
    return;
  }

  playlist.forEach((track, i) => {
    const li = document.createElement('li');
    li.className = 'playlist-item' + (i === currentIndex ? ' active' : '') +
                   (i === currentIndex && !isPlaying ? ' paused' : '');
    li.dataset.index = i;

    li.innerHTML = `
      <div class="playing-bars">
        <div class="bar"></div><div class="bar"></div><div class="bar"></div>
      </div>
      <span class="track-num">${i + 1}</span>
      <div class="track-info">
        <div class="track-name">${escapeHtml(track.name)}</div>
        <div class="track-artist">${escapeHtml(track.artist)}</div>
      </div>
      <span class="track-duration">${track.duration || '—'}</span>
      <button class="track-remove" data-index="${i}" title="Remove">
        <svg viewBox="0 0 24 24"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>
      </button>`;

    li.addEventListener('click', (e) => {
      if (e.target.closest('.track-remove')) return;
      loadTrack(i, true);
    });

    li.querySelector('.track-remove').addEventListener('click', (e) => {
      e.stopPropagation();
      removeTrack(i);
    });

    playlistEl.appendChild(li);
  });
}

function escapeHtml(str) {
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// ── Load & play a track ────────────────────────────────────────
function loadTrack(index, autoPlay = false) {
  if (index < 0 || index >= playlist.length) return;

  // Revoke previous object URL to free memory
  if (currentIndex >= 0 && playlist[currentIndex]?.url?.startsWith('blob:')) {
    // keep URLs alive while in playlist — only revoke on remove
  }

  currentIndex = index;
  const track = playlist[index];

  audio.src = track.url;
  audio.load();

  songTitle.textContent  = track.name;
  songArtist.textContent = track.artist;

  // Reset progress
  progressFill.style.width = '0%';
  progressThumb.style.left = '0%';
  currentTimeEl.textContent = '0:00';
  totalDurEl.textContent    = track.duration || '0:00';

  renderPlaylist();

  if (autoPlay) {
    audio.play().then(() => setPlayState(true)).catch(() => setPlayState(false));
  }
}

function setPlayState(playing) {
  isPlaying = playing;
  iconPlay.classList.toggle('hidden', playing);
  iconPause.classList.toggle('hidden', !playing);
  albumArt.classList.toggle('playing', playing);

  // Update playlist item paused class
  const activeItem = playlistEl.querySelector('.playlist-item.active');
  if (activeItem) activeItem.classList.toggle('paused', !playing);
}

// ── Play / Pause ───────────────────────────────────────────────
playPauseBtn.addEventListener('click', () => {
  if (playlist.length === 0) return;
  if (currentIndex === -1) { loadTrack(0, true); return; }

  if (isPlaying) {
    audio.pause();
    setPlayState(false);
  } else {
    audio.play().then(() => setPlayState(true)).catch(() => {});
  }
});

// ── Previous ───────────────────────────────────────────────────
prevBtn.addEventListener('click', () => {
  if (playlist.length === 0) return;
  // If more than 3 seconds in, restart current track
  if (audio.currentTime > 3) {
    audio.currentTime = 0;
    return;
  }
  const prev = getPrevIndex();
  loadTrack(prev, isPlaying);
});

// ── Next ───────────────────────────────────────────────────────
nextBtn.addEventListener('click', () => {
  if (playlist.length === 0) return;
  loadTrack(getNextIndex(), isPlaying);
});

function getNextIndex() {
  if (isShuffle) return getShuffleIndex();
  return (currentIndex + 1) % playlist.length;
}

function getPrevIndex() {
  if (isShuffle) return getShuffleIndex();
  return (currentIndex - 1 + playlist.length) % playlist.length;
}

function getShuffleIndex() {
  if (playlist.length <= 1) return 0;
  let idx;
  do { idx = Math.floor(Math.random() * playlist.length); } while (idx === currentIndex);
  return idx;
}

// ── Shuffle ────────────────────────────────────────────────────
shuffleBtn.addEventListener('click', () => {
  isShuffle = !isShuffle;
  shuffleBtn.classList.toggle('active', isShuffle);
});

// ── Repeat ────────────────────────────────────────────────────
const REPEAT_MODES = ['none', 'all', 'one'];
repeatBtn.addEventListener('click', () => {
  const next = REPEAT_MODES[(REPEAT_MODES.indexOf(repeatMode) + 1) % REPEAT_MODES.length];
  repeatMode = next;
  repeatBtn.classList.toggle('active', repeatMode !== 'none');
  repeatBtn.title = repeatMode === 'one' ? 'Repeat One' : repeatMode === 'all' ? 'Repeat All' : 'Repeat';

  // Show "1" badge for repeat-one
  const badge = repeatBtn.querySelector('.repeat-badge');
  if (repeatMode === 'one') {
    if (!badge) {
      const b = document.createElement('span');
      b.className = 'repeat-badge';
      b.textContent = '1';
      b.style.cssText = 'position:absolute;top:-4px;right:-4px;font-size:9px;background:var(--accent);color:white;border-radius:50%;width:14px;height:14px;display:flex;align-items:center;justify-content:center;font-weight:700;';
      repeatBtn.style.position = 'relative';
      repeatBtn.appendChild(b);
    }
  } else {
    if (badge) badge.remove();
  }
});

// ── Audio events ───────────────────────────────────────────────
audio.addEventListener('timeupdate', () => {
  if (isDraggingProgress || isNaN(audio.duration)) return;
  const pct = (audio.currentTime / audio.duration) * 100;
  progressFill.style.width  = pct + '%';
  progressThumb.style.left  = pct + '%';
  currentTimeEl.textContent = formatTime(audio.currentTime);
});

audio.addEventListener('loadedmetadata', () => {
  totalDurEl.textContent = formatTime(audio.duration);
  if (currentIndex >= 0) {
    playlist[currentIndex].duration = formatTime(audio.duration);
    // Update duration in list
    const item = playlistEl.querySelectorAll('.playlist-item')[currentIndex];
    if (item) item.querySelector('.track-duration').textContent = formatTime(audio.duration);
  }
});

audio.addEventListener('ended', () => {
  if (repeatMode === 'one') {
    audio.currentTime = 0;
    audio.play().then(() => setPlayState(true)).catch(() => {});
    return;
  }

  const autoplay = autoplayToggle.checked;
  if (!autoplay && repeatMode === 'none') {
    setPlayState(false);
    return;
  }

  const next = getNextIndex();
  // If we've wrapped around and repeat is 'none', stop
  if (repeatMode === 'none' && next <= currentIndex && !isShuffle) {
    setPlayState(false);
    return;
  }
  loadTrack(next, true);
});

audio.addEventListener('error', () => {
  setPlayState(false);
});

// ── Progress bar interaction ───────────────────────────────────
function seekFromEvent(e) {
  const rect = progressTrack.getBoundingClientRect();
  const pct  = clamp((e.clientX - rect.left) / rect.width, 0, 1);
  if (!isNaN(audio.duration)) {
    audio.currentTime = pct * audio.duration;
  }
  progressFill.style.width = (pct * 100) + '%';
  progressThumb.style.left = (pct * 100) + '%';
  currentTimeEl.textContent = formatTime(pct * (audio.duration || 0));
}

progressTrack.addEventListener('mousedown', (e) => {
  isDraggingProgress = true;
  seekFromEvent(e);
});

document.addEventListener('mousemove', (e) => {
  if (isDraggingProgress) seekFromEvent(e);
  if (isDraggingVolume)   setVolumeFromEvent(e);
});

document.addEventListener('mouseup', () => {
  isDraggingProgress = false;
  isDraggingVolume   = false;
});

// Touch support for progress
progressTrack.addEventListener('touchstart', (e) => {
  isDraggingProgress = true;
  seekFromEvent(e.touches[0]);
}, { passive: true });

document.addEventListener('touchmove', (e) => {
  if (isDraggingProgress) seekFromEvent(e.touches[0]);
  if (isDraggingVolume)   setVolumeFromEvent(e.touches[0]);
}, { passive: true });

document.addEventListener('touchend', () => {
  isDraggingProgress = false;
  isDraggingVolume   = false;
});

// ── Volume interaction ─────────────────────────────────────────
function setVolumeFromEvent(e) {
  const rect = volumeTrack.getBoundingClientRect();
  const pct  = clamp((e.clientX - rect.left) / rect.width, 0, 1);
  setVolume(pct);
}

function setVolume(pct) {
  audio.volume = pct;
  lastVolume   = pct > 0 ? pct : lastVolume;
  isMuted      = pct === 0;
  audio.muted  = isMuted;

  volumeFill.style.width = (pct * 100) + '%';
  volumeThumb.style.left = (pct * 100) + '%';
  volLabel.textContent   = Math.round(pct * 100) + '%';

  // Update icon
  const path = pct === 0 ? VOL_ICONS.mute : pct < 0.5 ? VOL_ICONS.low : VOL_ICONS.high;
  volIcon.querySelector('path').setAttribute('d', path);
}

volumeTrack.addEventListener('mousedown', (e) => {
  isDraggingVolume = true;
  setVolumeFromEvent(e);
});

volumeTrack.addEventListener('touchstart', (e) => {
  isDraggingVolume = true;
  setVolumeFromEvent(e.touches[0]);
}, { passive: true });

muteBtn.addEventListener('click', () => {
  if (isMuted || audio.volume === 0) {
    setVolume(lastVolume || 0.7);
  } else {
    lastVolume = audio.volume;
    setVolume(0);
  }
});

// ── File input ─────────────────────────────────────────────────
fileInput.addEventListener('change', (e) => {
  const files = Array.from(e.target.files);
  if (!files.length) return;

  files.forEach((file) => {
    const url    = URL.createObjectURL(file);
    const name   = file.name.replace(/\.[^.]+$/, ''); // strip extension
    const artist = extractArtist(name);
    const title  = extractTitle(name);

    playlist.push({ name: title, artist, url, duration: null });
  });

  renderPlaylist();

  // Auto-load first track if nothing is loaded
  if (currentIndex === -1) {
    loadTrack(0, false);
  }

  // Reset input so same files can be re-added if needed
  fileInput.value = '';
});

function extractArtist(filename) {
  // Common pattern: "Artist - Title" or "Artist_Title"
  const dashMatch = filename.match(/^(.+?)\s*[-–—]\s*(.+)$/);
  if (dashMatch) return dashMatch[1].trim();
  return 'Unknown Artist';
}

function extractTitle(filename) {
  const dashMatch = filename.match(/^(.+?)\s*[-–—]\s*(.+)$/);
  if (dashMatch) return dashMatch[2].trim();
  return filename;
}

// ── Remove track ───────────────────────────────────────────────
function removeTrack(index) {
  const wasActive = index === currentIndex;

  // Revoke object URL
  URL.revokeObjectURL(playlist[index].url);
  playlist.splice(index, 1);

  if (wasActive) {
    audio.pause();
    audio.src = '';
    setPlayState(false);
    songTitle.textContent  = 'Select a Song';
    songArtist.textContent = '—';
    progressFill.style.width = '0%';
    progressThumb.style.left = '0%';
    currentTimeEl.textContent = '0:00';
    totalDurEl.textContent    = '0:00';
    currentIndex = playlist.length > 0 ? Math.min(index, playlist.length - 1) : -1;
  } else if (index < currentIndex) {
    currentIndex--;
  }

  renderPlaylist();
}

// ── Keyboard shortcuts ─────────────────────────────────────────
document.addEventListener('keydown', (e) => {
  // Don't intercept when typing in an input
  if (e.target.tagName === 'INPUT') return;

  switch (e.code) {
    case 'Space':
      e.preventDefault();
      playPauseBtn.click();
      break;
    case 'ArrowRight':
      e.preventDefault();
      if (!isNaN(audio.duration)) audio.currentTime = Math.min(audio.currentTime + 5, audio.duration);
      break;
    case 'ArrowLeft':
      e.preventDefault();
      audio.currentTime = Math.max(audio.currentTime - 5, 0);
      break;
    case 'ArrowUp':
      e.preventDefault();
      setVolume(clamp(audio.volume + 0.05, 0, 1));
      break;
    case 'ArrowDown':
      e.preventDefault();
      setVolume(clamp(audio.volume - 0.05, 0, 1));
      break;
    case 'KeyN':
      nextBtn.click();
      break;
    case 'KeyP':
      prevBtn.click();
      break;
    case 'KeyM':
      muteBtn.click();
      break;
  }
});

// ── Default tracks (public domain — Internet Archive) ─────────
// Source: archive.org/details/Free_20s_Jazz_Collection (public domain)
const DEFAULT_TRACKS = [
  {
    name:   'Dippermouth Blues',
    artist: 'King Oliver\'s Creole Jazz Band',
    url:    'https://ia601408.us.archive.org/21/items/Free_20s_Jazz_Collection/dippermo.mp3',
    duration: null,
  },
  {
    name:   'Whispering',
    artist: 'Paul Whiteman Orchestra',
    url:    'https://ia601408.us.archive.org/21/items/Free_20s_Jazz_Collection/Whiteman-Whispering_11KHz.mp3',
    duration: null,
  },
  {
    name:   'I Wanna Be Loved by You',
    artist: 'Helen Kane',
    url:    'https://ia601408.us.archive.org/21/items/Free_20s_Jazz_Collection/Helen_Kane-IWannabeLovedbyYou_11KHz.mp3',
    duration: null,
  },
  {
    name:   'Kater Street Rag',
    artist: 'Bennie Moten',
    url:    'https://ia601408.us.archive.org/21/items/Free_20s_Jazz_Collection/Bennie_Moten_Kater_St._Rag.mp3',
    duration: null,
  },
  {
    name:   'Hot Lips',
    artist: 'Henry Busse',
    url:    'https://ia601408.us.archive.org/21/items/Free_20s_Jazz_Collection/hotlips.mp3',
    duration: null,
  },
  {
    name:   'Panama',
    artist: 'New Orleans Jazz Band',
    url:    'https://ia601408.us.archive.org/21/items/Free_20s_Jazz_Collection/panama.mp3',
    duration: null,
  },
];

function loadDefaultTracks() {
  playlist = [...DEFAULT_TRACKS.map(t => ({ ...t }))];
  renderPlaylist();
  loadTrack(0, false);
}

// ── Init ───────────────────────────────────────────────────────
setVolume(0.7);
loadDefaultTracks();
