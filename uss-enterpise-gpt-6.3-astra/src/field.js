// Cropped field recordings, with source times and credits in assets/field/README.md.
// The sustained recordings are spliced in sample space after the browser's MP3
// decoder has removed codec padding. One-shot events retain their original timing.
// Original Sound effects, separate from the field recordings.
import lash from '../assets/effects/lash.mp3';
import clink from '../assets/effects/clink.mp3';
import ringing from '../assets/effects/ringing.mp3';
import plates from '../assets/effects/plates.mp3';
import turbo from '../assets/effects/turbo.mp3';
import tomcat from '../assets/effects/tomcat.mp3';
import hornet from '../assets/effects/hornet.mp3';
import contact from '../assets/effects/bow-contact.mp3';
import spray from '../assets/effects/bow-spray.mp3';
import catapult from '../assets/field/catapult.mp3';
import shuttle from '../assets/field/shuttle.mp3';
import final from '../assets/field/final.mp3';
import payout from '../assets/field/payout.mp3';
import bow from '../assets/field/bow.mp3';
import wake from '../assets/field/wake.mp3';
import skyraider from '../assets/field/skyraider.mp3';
import seahawk from '../assets/field/seahawk.mp3';
import seaking from '../assets/field/sea-king.mp3';
import hawkeye from '../assets/field/hawkeye.mp3';
import deck from '../assets/field/deck.mp3';
import room from '../assets/field/room.mp3';
import boots from '../assets/field/boots.mp3';
import entry from '../assets/field/entry.mp3';
import { clamp, rand } from './kit.js';
import { H, edge } from './plan.js';

function splice(ctx, audio, lap) {
  const blend = Math.min(Math.floor(audio.sampleRate * lap), Math.floor(audio.length / 3));
  const n = audio.length - blend;
  const loop = ctx.createBuffer(audio.numberOfChannels, n, audio.sampleRate);
  for (let i = 0; i < audio.numberOfChannels; i++) {
    const src = audio.getChannelData(i),
      dst = loop.getChannelData(i);
    dst.set(src.subarray(0, n));
    for (let j = 0; j < blend; j++) {
      const a = (Math.PI * 0.5 * j) / blend;
      dst[j] = src[n + j] * Math.cos(a) + src[j] * Math.sin(a);
    }
  }
  return loop;
}

export function loadRecordings(mixer, loop) {
  const bank = { loops: {}, effects: {} };
  const { ctx } = mixer;
  const sustain = {
    plates: [mixer.track, 0.72],
    turbo: [mixer.engine, 1.38],
    tomcat: [mixer.engine, 1.67],
    hornet: [mixer.engine, 1.26],
    bow: [mixer.front, 2.36],
    wake: [mixer.wake, 2.13],
    skyraider: [mixer.engine, 0.83],
    hawkeye: [mixer.engine, 1.16],
    seahawk: [mixer.rotor, 1.682],
    seaking: [mixer.rotor, 0.951],
    room: [mixer.machines, 1.33],
    deck: [mixer.apron, 1.52],
  };
  for (const [id, data] of Object.entries({
    lash,
    clink,
    ringing,
    plates,
    turbo,
    tomcat,
    hornet,
    contact,
    spray,
    catapult,
    final,
    payout,
    deck,
    bow,
    wake,
    room,
    hawkeye,
    seaking,
    seahawk,
    skyraider,
    entry,
    boots,
    shuttle,
  })) {
    ctx
      .decodeAudioData(data.slice().buffer)
      .then((audio) => {
        if (sustain[id]) {
          const [source, lap] = sustain[id];
          bank.loops[id] = loop(source, splice(ctx, audio, lap));
        } else bank.effects[id] = audio;
      })
      .catch((error) => console.warn('Field recording unavailable', id, error));
  }
  return bank;
}

// Deterministic, short stereo room response. Low frequencies linger inside
// the steel hangar. A few strong returns from bulkheads precede the tail.
// Applied to the ship and effects only. The sailors speak dry to the listener.
function hangarIR(ctx) {
  const sr = ctx.sampleRate;
  const out = ctx.createBuffer(2, Math.round(sr * 1.05), sr),
    random = rand(5591);
  for (let ch = 0; ch < 2; ch++) {
    const a = out.getChannelData(ch);
    let low = 0,
      body = 0;
    for (let i = 0; i < a.length; i++) {
      const t = i / sr;
      const w = random() * 2 - 1;
      low += 0.082 * (w - low);
      body += 0.44 * (w - body);
      a[i] =
        Math.min(1, Math.max(0, (t - 0.021) * 27)) *
        (low * 0.057 * Math.exp(-5.6 * t) + body * 0.04 * Math.exp(-8.1 * t) + w * 0.02 * Math.exp(-14 * t));
    }
    for (const [distance, amp] of [
      [6.4, 0.36],
      [10.8, -0.245],
      [23, 0.161],
      [33.2, 0.134],
      [49, -0.08],
      [78, 0.075],
    ]) {
      const at = Math.round((sr * (distance + random() * 2.2)) / 343);
      a[at] = amp * 0.61;
      a[at + 1] = amp * 0.28;
      a[at + 2] = amp * 0.11;
    }
  }
  return out;
}

export function acoustics(ctx, mix, buses) {
  const send = ctx.createGain(),
    reflect = ctx.createGain();
  const wall = ctx.createBiquadFilter();
  wall.type = 'lowpass';
  wall.frequency.value = 4820;
  wall.Q.value = -1;
  const room = ctx.createConvolver();
  room.normalize = false;
  room.buffer = hangarIR(ctx);
  send.gain.value = 0;
  reflect.gain.value = 0;
  wall.connect(send).connect(room).connect(mix);
  for (const bus of buses) bus.pan.connect(wall);
  // Two sparse flight-deck returns from the island and deck edge. The
  // incoherent side reflections vary with proximity to the superstructure.
  for (const [flight, side, gain] of [
    [0.048, -0.67, 0.62],
    [0.103, 0.79, 0.39],
  ]) {
    const time = ctx.createDelay(0.13),
      pan = ctx.createStereoPanner(),
      level = ctx.createGain();
    time.delayTime.value = flight;
    pan.pan.value = side;
    level.gain.value = gain;
    wall.connect(time).connect(pan).connect(level).connect(reflect);
  }
  reflect.connect(mix);
  return { send: send.gain, reflect: reflect.gain };
}

// A ray crossing the flight deck is filtered by the ship. Check the actual
// outline, so the bow remains audible looking down over the deck edge.
export function screened(listener, source) {
  if (!listener || (listener.y - H) * (source.y - H) >= 0) return 0;
  const f = (H - listener.y) / (source.y - listener.y);
  const x = listener.x + (source.x - listener.x) * f;
  const z = listener.z + (source.z - listener.z) * f;
  const margin = Math.min(edge(z, 1) - x, x - edge(z, -1));
  return clamp(margin / 7) * clamp((Math.abs(source.y - H) + Math.abs(listener.y - H)) / 8);
}

export function listenerSpace(pos) {
  if (!pos) return { inside: 0, deck: 0, water: 0, ship: 0 };
  const { x, y, z } = pos;
  const below = clamp((H + 1 - y) / 5),
    along = clamp((164 - Math.abs(z)) / 43);
  const ship =
    1 / Math.hypot(1, (y - 12) / 54, Math.max(0, Math.abs(z) - 129) / 46, Math.max(0, Math.abs(x) - 16) / 56);
  const inside = below * along * clamp((56 - Math.abs(x)) / 34) * clamp((y - 3) / 5);
  const deck = along * clamp(1 - Math.abs(y - H - 2) / 23) * clamp((73 - Math.abs(x)) / 43);
  return { inside, deck, ship, water: clamp((H + 5 - y) / 16) * (1 - 0.95 * inside) };
}
