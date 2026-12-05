/**
 * Lightweight Pure-TypeScript Standard MIDI (.mid / .midi) Chord Progression Extractor
 * Parses note-on events per bar directly in browser (zero dependencies, Chrome 55+ safe!)
 * and deduces a playable guitar chord progression.
 */

import { CHROMATIC_SHARP } from '../data/musicTheory';

function readVarLen(data: Uint8Array, pos: { i: number }): number {
  let value = 0;
  for (let count = 0; count < 4 && pos.i < data.length; count++) {
    const b = data[pos.i++];
    value = (value << 7) | (b & 0x7f);
    if ((b & 0x80) === 0) break;
  }
  return value;
}

function guessChordFromPitchClasses(pcs: number[]): string | null {
  if (pcs.length === 0) return null;
  const counts = new Map<number, number>();
  pcs.forEach((p) => counts.set(p, (counts.get(p) ?? 0) + 1));
  const unique = Array.from(counts.keys());

  let bestName: string = CHROMATIC_SHARP[unique[0]];
  let bestScore = -1;

  const templates: { suffix: string; ivs: number[] }[] = [
    { suffix: '', ivs: [0, 4, 7] },
    { suffix: 'm', ivs: [0, 3, 7] },
    { suffix: '7', ivs: [0, 4, 7, 10] },
    { suffix: 'maj7', ivs: [0, 4, 7, 11] },
    { suffix: 'm7', ivs: [0, 3, 7, 10] },
  ];

  for (let root = 0; root < 12; root++) {
    for (const tpl of templates) {
      let score = 0;
      tpl.ivs.forEach((iv) => {
        const pc = (root + iv) % 12;
        if (counts.has(pc)) score += (counts.get(pc) ?? 0) * (iv === 0 ? 2.2 : 1.5);
      });
      if (score > bestScore) {
        bestScore = score;
        bestName = `${CHROMATIC_SHARP[root]}${tpl.suffix}`;
      }
    }
  }
  return bestName;
}

export function extractChordsFromMidiBuffer(buffer: ArrayBuffer): {
  chords: string[];
  bpm: number;
  estimatedKey: string;
} {
  const data = new Uint8Array(buffer);
  if (data.length < 14 || data[0] !== 0x4d || data[1] !== 0x54 || data[2] !== 0x68 || data[3] !== 0x64) {
    throw new Error('不是有效的标准 MIDI (.mid) 文件');
  }

  const ticksPerBeat = (data[12] << 8) | data[13];
  const barTicks = Math.max(1, ticksPerBeat * 4);
  let bpm = 92;
  const barNotes = new Map<number, number[]>();

  let offset = 14;
  while (offset + 8 <= data.length) {
    const isTrack =
      data[offset] === 0x4d &&
      data[offset + 1] === 0x54 &&
      data[offset + 2] === 0x72 &&
      data[offset + 3] === 0x6b;
    const chunkLen =
      (data[offset + 4] << 24) |
      (data[offset + 5] << 16) |
      (data[offset + 6] << 8) |
      data[offset + 7];
    offset += 8;
    const trackEnd = Math.min(data.length, offset + chunkLen);

    if (isTrack) {
      const pos = { i: offset };
      let absTick = 0;
      let runningStatus = 0;

      while (pos.i < trackEnd) {
        absTick += readVarLen(data, pos);
        if (pos.i >= trackEnd) break;

        let status = data[pos.i];
        if (status < 0x80) {
          status = runningStatus;
        } else {
          pos.i++;
          if (status < 0xf0) runningStatus = status;
        }

        const type = status & 0xf0;
        const channel = status & 0x0f;

        if (status === 0xff) {
          // Meta event
          const metaType = data[pos.i++];
          const len = readVarLen(data, pos);
          if (metaType === 0x51 && len === 3 && pos.i + 3 <= trackEnd) {
            const usPerBeat = (data[pos.i] << 16) | (data[pos.i + 1] << 8) | data[pos.i + 2];
            if (usPerBeat > 0) bpm = Math.max(50, Math.min(180, Math.round(60000000 / usPerBeat)));
          }
          pos.i += len;
        } else if (status === 0xf0 || status === 0xf7) {
          const len = readVarLen(data, pos);
          pos.i += len;
        } else if (type === 0x90) {
          const note = data[pos.i++];
          const vel = data[pos.i++];
          // Ignore channel 9 (GM percussion drums)
          if (vel > 0 && channel !== 9) {
            const barIdx = Math.floor(absTick / barTicks);
            const list = barNotes.get(barIdx) ?? [];
            list.push(note % 12);
            barNotes.set(barIdx, list);
          }
        } else if (type === 0x80 || type === 0xa0 || type === 0xb0 || type === 0xe0) {
          pos.i += 2;
        } else if (type === 0xc0 || type === 0xd0) {
          pos.i += 1;
        } else {
          break;
        }
      }
    }
    offset = trackEnd;
  }

  const maxBar = Math.min(31, Math.max(0, ...Array.from(barNotes.keys())));
  const chords: string[] = [];
  for (let b = 0; b <= maxBar; b++) {
    const notes = barNotes.get(b) ?? [];
    const guessed = guessChordFromPitchClasses(notes);
    if (guessed) chords.push(guessed);
    else if (chords.length > 0) chords.push(chords[chords.length - 1]);
  }

  const finalChords = chords.length > 0 ? chords.slice(0, 32) : ['C', 'G', 'Am', 'F'];
  const keyRoot = finalChords[0].match(/^([A-G][#b]?m?)/)?.[1] ?? 'C';
  return { chords: finalChords, bpm, estimatedKey: keyRoot };
}
