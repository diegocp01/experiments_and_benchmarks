// Original speech from documented interviews, kept separate from scripted
// operational calls. Sources and exact edit points are in assets/crew/README.md.
import { $, icon } from './ui.js';
import redSea from '../assets/crew/red-sea.mp3';
import survival from '../assets/crew/survival.mp3';
import finalVoyage from '../assets/crew/final-voyage.mp3';
import aboard from '../assets/crew/aboard.mp3';
import service from '../assets/crew/service.mp3';
import teamwork from '../assets/crew/teamwork.mp3';
import radio from '../assets/crew/recovery-radio.mp3';

const stories = {
  sea: { speaker: 'Doug Mandell', title: 'Crossing the Red Sea', audio: redSea },
  gear: { speaker: 'Chad Harvey', title: 'Keeping pilots safe', audio: survival },
  voyage: { speaker: 'Brian Reynolds', title: 'The final voyage', audio: finalVoyage },
  recovery: { speaker: 'Dustin Beitzel', title: 'Above and below decks', audio: teamwork, year: 2011 },
  aboard: { speaker: 'Chad Harvey', title: 'Two years aboard', audio: aboard },
  wire: { speaker: 'an unidentified operator', title: 'Arresting gear radio', audio: radio, year: 2011 },
  service: { speaker: 'Chad Harvey', title: 'A message home', audio: service },
};
const intro = ['sea', 'gear', 'voyage', 'recovery'];
for (const [key, track] of Object.entries(stories)) {
  const source = key === 'wire' ? 'radio' : 'interview';
  track.source = 'USS Enterprise · ' + (track.year ?? 2012) + ' ' + source + ', DVIDS';
}

export function crewArchive(sound, reframe, enableSound) {
  const panel = document.createElement('aside');
  panel.id = 'voices';
  panel.hidden = true;
  panel.setAttribute('aria-label', 'Big E crew voices');
  panel.className = 'glass';
  panel.innerHTML = `
    <div class="topline"><small>Big E &nbsp; / &nbsp; Crew voices</small>
    <button id="closeVoices" aria-label="Close crew voices" title="Close crew voices · V">${icon('close')}</button></div>
    <div class="voiceTabs" role="group" aria-label="Recording source">
      <button id="oralHistory" aria-pressed="true">Interviews</button>
      <button id="recording" aria-pressed="false">Local recording</button>
    </div>
    <section id="historyClip">
      <p>Hear the voices of Enterprise sailors over the ship’s sounds. Recorded in 2011 and 2012.</p>
      <button class="loadSource" id="playAll">${icon('play')}Play all voices</button>
      <div id="interviews">${Object.entries(stories)
        .map(
          ([id, clip]) =>
            `<button data-story="${id}">${icon('play')}<span>${clip.title}<small>${clip.speaker}</small></span></button>`,
        )
        .join('')}</div>
      <button id="autoVoices" aria-pressed="true">Automatic voices <span>On</span></button>
      <p class="notice">U.S. Navy and Defense Media Activity via DVIDS. The appearance of U.S. Department of War (DoW) visual information does not imply or constitute DoW endorsement.</p>
    </section>
    <section id="localClip" hidden>
      <h3>Try a crew recording</h3>
      <p>Choose a recording you have permission to use. It stays on this device.</p>
      <input id="crewFile" type="file" accept="audio/*" hidden>
      <button class="loadSource" id="chooseFile">Choose audio file</button>
      <p id="recordingName" role="status"></p>
      <audio controls id="clipPlayer" hidden></audio>
      <div id="localCredit" hidden>
        <label>Speaker<input id="voiceName" maxlength="56" placeholder="Name for credit" autocomplete="off"></label>
        <label>Source<input id="voiceSource" maxlength="72" placeholder="Ship or archive" autocomplete="off"></label>
      </div>
    </section>`;
  const credit = document.createElement('div');
  credit.id = 'voiceCredit';
  credit.setAttribute('aria-hidden', 'true');
  credit.setAttribute('role', 'status');
  credit.innerHTML = '<span>Original voice of <strong></strong></span> <span>from <span></span></span>';
  const speakerName = credit.querySelector('strong'),
    sourceName = credit.querySelector('span > span');
  const hear = document.createElement('button');
  hear.id = 'hearCrew';
  hear.className = 'glass';
  hear.innerHTML = icon('sound') + 'Hear the crew';
  hear.title = 'Play original crew interviews with ship sounds · M';
  $('ui').append(panel, credit, hear);

  const observer = new ResizeObserver(() => {
    if (!panel.hidden) reframe(panel);
  });
  observer.observe(panel);
  new ResizeObserver(([entry]) => {
    credit.style.setProperty('--event-height', entry.target.offsetHeight + 'px');
  }).observe($('event'));
  const file = $('crewFile'),
    clip = $('clipPlayer');
  let url, clipStarted = false,
    automatic = true;
  const heard = new Set();
  function clearFile() {
    if (!url) return;
    clipStarted = false;
    clip.pause();
    clip.removeAttribute('src');
    clip.load();
    URL.revokeObjectURL(url);
    url = null;
    file.value = '';
    clip.hidden = true;
    $('recordingName').textContent = '';
    $('localCredit').hidden = true;
    $('voiceName').value = $('voiceSource').value = '';
    sound.preview = false;
  }
  function select(local) {
    clearFile();
    $('historyClip').hidden = local;
    $('localClip').hidden = !local;
    $('recording').setAttribute('aria-pressed', String(local));
    $('oralHistory').setAttribute('aria-pressed', String(!local));
  }
  function show(open) {
    if (open) {
      $('ui').hidden = false;
      $('journal').close();
      panel.hidden = false;
      select(false);
    } else {
      clearFile();
      panel.hidden = true;
      reframe(null);
    }
  }
  function play(keys) {
    if (!panel.hidden) show(false);
    enableSound();
    sound.narrate(keys.map((key) => stories[key]));
  }
  hear.onclick = () => play(intro);
  $('showVoices').onclick = () => show(true);
  $('closeVoices').onclick = () => show(false);
  $('recording').onclick = () => {
    if ($('localClip').hidden) select(true);
  };
  $('oralHistory').onclick = () => {
    if ($('historyClip').hidden) select(false);
  };
  $('playAll').onclick = () => play(Object.keys(stories));
  $('interviews').onclick = (e) => {
    const button = e.target.closest('[data-story]');
    if (button) play([button.dataset.story]);
  };
  $('autoVoices').onclick = () => {
    automatic = !automatic;
    $('autoVoices').setAttribute('aria-pressed', String(automatic));
    $('autoVoices').querySelector('span').textContent = automatic ? 'On' : 'Off';
    if (!automatic) sound.stopVoice();
  };

  $('chooseFile').onclick = () => file.click();
  file.onchange = () => {
    const source = file.files[0];
    if (!source) return;
    clearFile();
    url = URL.createObjectURL(source);
    $('recordingName').textContent = source.name;
    clip.src = url;
    clip.hidden = false;
    $('localCredit').hidden = false;
  };
  clip.onplay = () => {
    if (!url || clip.paused) return;
    clipStarted = true;
    enableSound();
    sound.stopVoice();
  };
  clip.onpause = () => { clipStarted = false; };
  clip.onerror = () => {
    if (!url) return;
    clearFile();
    $('recordingName').textContent = 'Unable to play this file. Try a WAV or MP3.';
  };
  return {
    get open() {
      return !panel.hidden;
    },
    toggle() {
      show(panel.hidden);
    },
    close() {
      if (!panel.hidden) show(false);
    },
    // A new operation can start a relevant recollection. Ordinary camera
    // movement must never interrupt a sentence or restart the same passage.
    scene(key, trigger = 'action') {
      if (!automatic || !sound.enabled || sound.preview || !panel.hidden) return;
      if (trigger === 'camera' && (heard.has(stories[key]) || sound.voice || sound.nextVoice.length)) return;
      const keys = trigger === 'opening' ? [key, ...intro.filter((k) => k !== key)] : [key];
      sound.narrate(
        keys.map((k) => stories[k]),
        trigger === 'action',
      );
    },
    update(paused) {
      // HTMLMediaElement.paused flips before the play event is dispatched.
      // Give the local player's play handler a chance to enable the mixer.
      if (clipStarted && (!sound.enabled || paused) && !clip.paused) clip.pause();
      sound.preview =
        !!url && !clip.paused && !clip.ended && !clip.muted && clip.volume > 0 && clip.readyState >= 3;
      const track = sound.speaking;
      if (track?.speaker) heard.add(track);
      const speaker = sound.preview ? $('voiceName').value.trim() : track?.speaker;
      const source = sound.preview ? $('voiceSource').value.trim() : track?.source;
      const hidden = String(!speaker || !source);
      if (speaker && source) {
        if (speakerName.textContent !== speaker) speakerName.textContent = speaker;
        if (sourceName.textContent !== source) sourceName.textContent = source;
      }
      if (credit.getAttribute('aria-hidden') !== hidden) credit.setAttribute('aria-hidden', hidden);
      const hideButton = sound.enabled || !panel.hidden;
      if (hear.hidden !== hideButton) hear.hidden = hideButton;
    },
  };
}
