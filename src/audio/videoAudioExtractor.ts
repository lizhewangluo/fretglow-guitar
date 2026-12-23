/**
 * Zero-Dependency Pure-TypeScript ISOBMFF / QuickTime (.mov / .mp4 / .m4a / .m4v / .3gp) Audio Extractor
 *
 * Solves iOS Safari / WKWebView `AudioContext.decodeAudioData()` failures on iPhone `.mov`
 * screen recordings & camera videos without any server upload or heavy WASM bundle:
 * - Uses lazy `Blob.slice()` atom scanning so a 200 MB 4K `.mov` only reads ~1 MB of audio bytes.
 * - Handles QuickTime AudioSampleEntry v0 / v1 / v2 and nested `wave -> esds` atoms.
 * - Extracts AAC (`mp4a`) -> hardware-decodable ADTS `.aac` stream + clean audio-only `.m4a` fallback.
 * - Extracts QuickTime uncompressed PCM (`lpcm`/`sowt`/`twos`/`in24`/`fl32`/`raw `) -> standard 16-bit WAV.
 * - Extracts ALAC / MP3 / AC-3 / fragmented fMP4 (`moof/trun`) -> clean audio-only `.m4a` / `.mp3`.
 */

const AAC_SAMPLE_RATES = [
  96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350,
];

const ISOBMFF_BRANDS = new Set([
  'qt  ',
  'isom',
  'iso2',
  'iso3',
  'iso4',
  'iso5',
  'iso6',
  'mp41',
  'mp42',
  'M4A ',
  'M4B ',
  'M4V ',
  'M4P ',
  'avc1',
  'hvc1',
  'hev1',
  'dash',
  '3gp4',
  '3gp5',
  '3gp6',
  'f4v ',
]);

const PCM_FOURCCS = new Set(['lpcm', 'sowt', 'twos', 'in24', 'in32', 'fl32', 'fl64', 'raw ']);

export interface ExtractedAudioCandidate {
  buffer: ArrayBuffer;
  kind: 'adts-aac' | 'wav' | 'm4a' | 'mp3';
  codec: string;
  sampleRate: number;
  channels: number;
}

export interface VideoAudioExtractResult {
  candidates: ExtractedAudioCandidate[];
  hasMoov: boolean;
  hasAudioTrack: boolean;
  detectedCodec?: string;
}

interface AtomRange {
  type: string;
  start: number;
  headerSize: number;
  end: number;
}

interface AudioTrackMeta {
  trackId: number;
  timescale: number;
  durationTicks: number;
  codec: string;
  sampleRate: number;
  channels: number;
  bitsPerSample: number;
  lpcmFlags: number;
  audioObjectType: number;
  freqIndex: number;
  channelConfig: number;
  esdsObjectTypeInd: number;
  // Raw `stbl` tables
  stszFixedSize: number;
  stszSizes: Uint32Array;
  stszCount: number;
  stscEntries: Array<{ firstChunk: number; samplesPerChunk: number }>;
  chunkOffsets: number[];
  // Raw `trak` slice inside `moov` for optional audio-only M4A remux fallback
  trakBytes: Uint8Array;
  // Relative offsets inside `trakBytes` for patching `stco`/`co64`
  stcoRelOffset: number; // -1 if none
  co64RelOffset: number; // -1 if none
}

function readFourCC(view: DataView, offset: number): string {
  return String.fromCharCode(
    view.getUint8(offset),
    view.getUint8(offset + 1),
    view.getUint8(offset + 2),
    view.getUint8(offset + 3)
  );
}

function writeFourCC(view: DataView, offset: number, fourcc: string): void {
  for (let i = 0; i < 4; i++) {
    view.setUint8(offset + i, fourcc.charCodeAt(i) & 0xff);
  }
}

function readUint64(view: DataView, offset: number): number {
  const hi = view.getUint32(offset, false);
  const lo = view.getUint32(offset + 4, false);
  return hi * 0x100000000 + lo;
}

function nearestAacFreqIndex(sr: number): number {
  let bestIdx = 4; // 44100 Hz
  let bestDiff = Infinity;
  for (let i = 0; i < AAC_SAMPLE_RATES.length; i++) {
    const d = Math.abs(AAC_SAMPLE_RATES[i] - sr);
    if (d < bestDiff) {
      bestDiff = d;
      bestIdx = i;
    }
  }
  return bestIdx;
}

/** Fast 32-byte sniff to check whether a Blob/File is an ISOBMFF / QuickTime container (.mov / .mp4 / .m4a). */
export async function isIsoBmffContainer(file: Blob): Promise<{
  isIso: boolean;
  isVideoPreferred: boolean;
  majorBrand: string;
}> {
  if (file.size < 16) return { isIso: false, isVideoPreferred: false, majorBrand: '' };
  const head = await file.slice(0, 32).arrayBuffer();
  const view = new DataView(head);
  const name = file instanceof File ? file.name.toLowerCase() : '';
  const mime = (file.type || '').toLowerCase();

  let isIso = false;
  let majorBrand = '';
  const boxType = readFourCC(view, 4);
  if (boxType === 'ftyp' && head.byteLength >= 12) {
    majorBrand = readFourCC(view, 8);
    isIso = ISOBMFF_BRANDS.has(majorBrand) || true; // Any valid `ftyp` header is ISOBMFF!
  } else if (boxType === 'moov' || boxType === 'mdat' || boxType === 'wide' || boxType === 'free') {
    // Legacy QuickTime `.mov` without leading `ftyp`
    isIso = true;
    majorBrand = 'qt  ';
  }

  const isVideoExt = /\.(mov|mp4|m4v|3gp|3g2|f4v)$/i.test(name);
  const isVideoMime = mime.startsWith('video/');
  const isQuickTimeBrand = majorBrand === 'qt  ' || majorBrand === 'M4V ' || majorBrand === 'avc1' || majorBrand === 'hvc1';
  const isVideoPreferred = isIso && (isVideoExt || isVideoMime || isQuickTimeBrand || file.size > 12 * 1024 * 1024);

  return { isIso, isVideoPreferred, majorBrand };
}

/** Lazily scan top-level atoms using tiny 16-byte `Blob.slice()` reads — never loads `mdat` pixels into RAM! */
async function scanTopLevelAtoms(file: Blob): Promise<AtomRange[]> {
  const atoms: AtomRange[] = [];
  let pos = 0;
  const fileSize = file.size;
  let guard = 0;

  while (pos + 8 <= fileSize && guard < 2048) {
    guard += 1;
    const hdrBuf = await file.slice(pos, Math.min(fileSize, pos + 16)).arrayBuffer();
    if (hdrBuf.byteLength < 8) break;
    const view = new DataView(hdrBuf);
    const size32 = view.getUint32(0, false);
    const type = readFourCC(view, 4);

    let headerSize = 8;
    let atomSize = size32;
    if (size32 === 1) {
      if (hdrBuf.byteLength < 16) break;
      atomSize = readUint64(view, 8);
      headerSize = 16;
    } else if (size32 === 0) {
      atomSize = fileSize - pos;
    }

    if (atomSize < headerSize || pos + atomSize > fileSize + 8) {
      break;
    }

    const end = Math.min(fileSize, pos + atomSize);
    atoms.push({ type, start: pos, headerSize, end });
    pos = end;
  }

  return atoms;
}

/** Iterate child atoms inside an in-memory Uint8Array slice [start, end). */
function listChildAtoms(bytes: Uint8Array, start: number, end: number): AtomRange[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const out: AtomRange[] = [];
  let pos = start;
  let guard = 0;

  while (pos + 8 <= end && guard < 4096) {
    guard += 1;
    const size32 = view.getUint32(pos, false);
    const type = readFourCC(view, pos + 4);
    let headerSize = 8;
    let atomSize = size32;
    if (size32 === 1) {
      if (pos + 16 > end) break;
      atomSize = readUint64(view, pos + 8);
      headerSize = 16;
    } else if (size32 === 0) {
      atomSize = end - pos;
    }
    if (atomSize < headerSize || pos + atomSize > end) break;
    out.push({ type, start: pos, headerSize, end: pos + atomSize });
    pos += atomSize;
  }
  return out;
}

function findChild(bytes: Uint8Array, start: number, end: number, type: string): AtomRange | null {
  const children = listChildAtoms(bytes, start, end);
  for (const c of children) {
    if (c.type === type) return c;
  }
  return null;
}

/** Parse ISO 14496-1 `esds` descriptor chain to extract AAC AudioSpecificConfig (objectType, freqIdx, chanCfg). */
function parseEsds(
  bytes: Uint8Array,
  start: number,
  end: number
): { objectTypeInd: number; audioObjectType: number; freqIndex: number; channelConfig: number } | null {
  // FullBox: skip 4 bytes (version + flags)
  let p = start + 4;
  if (p >= end) return null;

  const readDescLen = (): number => {
    let len = 0;
    for (let i = 0; i < 4 && p < end; i++) {
      const b = bytes[p++];
      len = (len << 7) | (b & 0x7f);
      if ((b & 0x80) === 0) break;
    }
    return len;
  };

  let objectTypeInd = 0x40; // MPEG-4 Audio default

  // Walk nested descriptors (0x03 ES_Descr -> 0x04 DecoderConfigDescr -> 0x05 DecSpecificInfo)
  while (p + 2 < end) {
    const tag = bytes[p++];
    const len = readDescLen();
    const descEnd = Math.min(end, p + len);

    if (tag === 0x03) {
      // ES_Descriptor: 2-byte ES_ID + 1-byte flags
      if (p + 3 > descEnd) break;
      const flags = bytes[p + 2];
      p += 3;
      if (flags & 0x80) p += 2; // dependsOn_ES_ID
      if (flags & 0x40) {
        if (p < descEnd) p += 1 + bytes[p]; // URL_length + URL
      }
      if (flags & 0x20) p += 2; // OCR_ES_Id
      continue;
    }

    if (tag === 0x04) {
      // DecoderConfigDescriptor: 1-byte objectTypeIndication + 12 bytes fixed fields
      if (p + 13 > descEnd) break;
      objectTypeInd = bytes[p];
      p += 13;
      continue;
    }

    if (tag === 0x05) {
      // AudioSpecificConfig (at least 2 bytes)
      if (p + 2 > descEnd) break;
      const b0 = bytes[p];
      const b1 = bytes[p + 1];
      let audioObjectType = (b0 >> 3) & 0x1f;
      let freqIndex = ((b0 & 0x07) << 1) | ((b1 >> 7) & 0x01);
      let channelConfig = (b1 >> 3) & 0x0f;

      // Extended audioObjectType (31) or explicit 24-bit frequency (15)
      if (audioObjectType === 31 && p + 3 <= descEnd) {
        const b2 = bytes[p + 2];
        audioObjectType = 32 + (((b0 & 0x07) << 3) | ((b1 >> 5) & 0x07));
        freqIndex = (b1 >> 1) & 0x0f;
        channelConfig = ((b1 & 0x01) << 3) | ((b2 >> 5) & 0x07);
      }

      // If HE-AAC / SBR (5) or PS (29), ADTS base profile must be AAC-LC (2)
      if (audioObjectType === 5 || audioObjectType === 29) {
        audioObjectType = 2;
      }

      return { objectTypeInd, audioObjectType, freqIndex, channelConfig };
    }

    // Unknown descriptor tag — skip its payload
    p = descEnd;
  }

  return null;
}

/** Recursively search inside an AudioSampleEntry (and nested QuickTime `wave` atom) for an `esds` box. */
function findEsdsRecursive(bytes: Uint8Array, start: number, end: number): AtomRange | null {
  const kids = listChildAtoms(bytes, start, end);
  for (const k of kids) {
    if (k.type === 'esds') return k;
    if (k.type === 'wave' || k.type === 'mp4a') {
      const nested = findEsdsRecursive(bytes, k.start + k.headerSize, k.end);
      if (nested) return nested;
    }
  }
  return null;
}

/** Parse all `trak` atoms inside `moov` and return the best decodable `'soun'` audio track (preferring AAC/PCM over Spatial Audio `apac`). */
function parseAudioTrackFromMoov(moovBytes: Uint8Array): AudioTrackMeta | null {
  const view = new DataView(moovBytes.buffer, moovBytes.byteOffset, moovBytes.byteLength);
  const moovHeader = view.getUint32(0, false) === 1 ? 16 : 8;
  const topKids = listChildAtoms(moovBytes, moovHeader, moovBytes.byteLength);
  const foundTracks: AudioTrackMeta[] = [];

  for (const trak of topKids) {
    if (trak.type !== 'trak') continue;

    const tkhd = findChild(moovBytes, trak.start + trak.headerSize, trak.end, 'tkhd');
    let trackId = 1;
    if (tkhd) {
      const tkVer = moovBytes[tkhd.start + tkhd.headerSize];
      const idOff = tkhd.start + tkhd.headerSize + (tkVer === 1 ? 20 : 12);
      if (idOff + 4 <= tkhd.end) trackId = view.getUint32(idOff, false);
    }

    const mdia = findChild(moovBytes, trak.start + trak.headerSize, trak.end, 'mdia');
    if (!mdia) continue;

    const hdlr = findChild(moovBytes, mdia.start + mdia.headerSize, mdia.end, 'hdlr');
    if (!hdlr || hdlr.start + hdlr.headerSize + 12 > hdlr.end) continue;
    const handlerType = readFourCC(view, hdlr.start + hdlr.headerSize + 8);
    if (handlerType !== 'soun') continue;

    // Media header (`mdhd`) for timescale & duration
    let timescale = 44100;
    let durationTicks = 0;
    const mdhd = findChild(moovBytes, mdia.start + mdia.headerSize, mdia.end, 'mdhd');
    if (mdhd) {
      const p = mdhd.start + mdhd.headerSize;
      const ver = moovBytes[p];
      if (ver === 1 && p + 32 <= mdhd.end) {
        timescale = view.getUint32(p + 20, false) || 44100;
        durationTicks = readUint64(view, p + 24);
      } else if (p + 20 <= mdhd.end) {
        timescale = view.getUint32(p + 12, false) || 44100;
        durationTicks = view.getUint32(p + 16, false);
      }
    }

    const minf = findChild(moovBytes, mdia.start + mdia.headerSize, mdia.end, 'minf');
    if (!minf) continue;
    const stbl = findChild(moovBytes, minf.start + minf.headerSize, minf.end, 'stbl');
    if (!stbl) continue;
    const stblStart = stbl.start + stbl.headerSize;

    // 1) Parse `stsd` (handles QuickTime AudioSampleEntry v0 / v1 / v2 + nested `wave -> esds`!)
    const stsd = findChild(moovBytes, stblStart, stbl.end, 'stsd');
    if (!stsd || stsd.start + stsd.headerSize + 16 > stsd.end) continue;
    const entryStart = stsd.start + stsd.headerSize + 8; // version/flags(4) + entry_count(4)
    const entrySize = view.getUint32(entryStart, false);
    const entryEnd = Math.min(stsd.end, entryStart + entrySize);
    const codec = readFourCC(view, entryStart + 4);

    let channels = 2;
    let bitsPerSample = 16;
    let sampleRate = timescale;
    let lpcmFlags = 0;
    let childBoxStart = entryStart + 36; // default v0 (8 header + 28 AudioSampleEntry)

    if (entryStart + 36 <= entryEnd) {
      const qtVersion = view.getUint16(entryStart + 16, false);
      if (qtVersion === 2 && entryStart + 72 <= entryEnd) {
        // QuickTime Sound Sample Description v2 (64-byte payload after 8-byte box header)
        const srFloat = view.getFloat64(entryStart + 32, false);
        if (Number.isFinite(srFloat) && srFloat >= 8000 && srFloat <= 192000) {
          sampleRate = Math.round(srFloat);
        }
        const ch32 = view.getUint32(entryStart + 40, false);
        if (ch32 >= 1 && ch32 <= 8) channels = ch32;
        const bpc = view.getUint32(entryStart + 48, false);
        if (bpc >= 8 && bpc <= 64) bitsPerSample = bpc;
        lpcmFlags = view.getUint32(entryStart + 52, false);
        childBoxStart = entryStart + 72;
      } else {
        const ch16 = view.getUint16(entryStart + 24, false);
        if (ch16 >= 1 && ch16 <= 8) channels = ch16;
        const ss16 = view.getUint16(entryStart + 26, false);
        if (ss16 >= 8 && ss16 <= 64) bitsPerSample = ss16;
        const srFixedInt = view.getUint16(entryStart + 32, false);
        if (srFixedInt >= 8000) sampleRate = srFixedInt;
        childBoxStart = qtVersion === 1 ? entryStart + 52 : entryStart + 36;
      }
    }

    // Extract AAC AudioSpecificConfig from `esds` (directly or inside QuickTime `wave`)
    let audioObjectType = 2; // AAC-LC
    let freqIndex = nearestAacFreqIndex(sampleRate);
    let channelConfig = Math.min(7, Math.max(1, channels));
    let esdsObjectTypeInd = 0x40;

    if (childBoxStart < entryEnd) {
      const esdsBox = findEsdsRecursive(moovBytes, childBoxStart, entryEnd);
      if (esdsBox) {
        const parsed = parseEsds(moovBytes, esdsBox.start + esdsBox.headerSize, esdsBox.end);
        if (parsed) {
          esdsObjectTypeInd = parsed.objectTypeInd;
          if (parsed.audioObjectType > 0) audioObjectType = parsed.audioObjectType;
          if (parsed.freqIndex < AAC_SAMPLE_RATES.length) {
            freqIndex = parsed.freqIndex;
            sampleRate = AAC_SAMPLE_RATES[freqIndex];
          }
          if (parsed.channelConfig >= 1 && parsed.channelConfig <= 7) {
            channelConfig = parsed.channelConfig;
            channels = parsed.channelConfig;
          }
        }
      }
    }

    // 2) Parse `stsz` (Sample Sizes)
    let stszFixedSize = 0;
    let stszCount = 0;
    let stszSizes = new Uint32Array(0);
    const stsz = findChild(moovBytes, stblStart, stbl.end, 'stsz');
    if (stsz && stsz.start + stsz.headerSize + 12 <= stsz.end) {
      const p = stsz.start + stsz.headerSize;
      stszFixedSize = view.getUint32(p + 4, false);
      stszCount = view.getUint32(p + 8, false);
      if (stszFixedSize === 0 && stszCount > 0) {
        const avail = Math.min(stszCount, Math.floor((stsz.end - (p + 12)) / 4));
        stszSizes = new Uint32Array(avail);
        for (let i = 0; i < avail; i++) {
          stszSizes[i] = view.getUint32(p + 12 + i * 4, false);
        }
        stszCount = avail;
      }
    }

    // 3) Parse `stsc` (Sample-to-Chunk)
    const stscEntries: Array<{ firstChunk: number; samplesPerChunk: number }> = [];
    const stsc = findChild(moovBytes, stblStart, stbl.end, 'stsc');
    if (stsc && stsc.start + stsc.headerSize + 8 <= stsc.end) {
      const p = stsc.start + stsc.headerSize;
      const count = view.getUint32(p + 4, false);
      const maxEntries = Math.min(count, Math.floor((stsc.end - (p + 8)) / 12));
      for (let i = 0; i < maxEntries; i++) {
        stscEntries.push({
          firstChunk: view.getUint32(p + 8 + i * 12, false),
          samplesPerChunk: view.getUint32(p + 12 + i * 12, false),
        });
      }
    }

    // 4) Parse `stco` (32-bit) or `co64` (64-bit) Chunk Offsets
    const chunkOffsets: number[] = [];
    let stcoRelOffset = -1;
    let co64RelOffset = -1;

    const stco = findChild(moovBytes, stblStart, stbl.end, 'stco');
    if (stco && stco.start + stco.headerSize + 8 <= stco.end) {
      stcoRelOffset = stco.start - trak.start;
      const p = stco.start + stco.headerSize;
      const count = view.getUint32(p + 4, false);
      const maxEntries = Math.min(count, Math.floor((stco.end - (p + 8)) / 4));
      for (let i = 0; i < maxEntries; i++) {
        chunkOffsets.push(view.getUint32(p + 8 + i * 4, false));
      }
    } else {
      const co64 = findChild(moovBytes, stblStart, stbl.end, 'co64');
      if (co64 && co64.start + co64.headerSize + 8 <= co64.end) {
        co64RelOffset = co64.start - trak.start;
        const p = co64.start + co64.headerSize;
        const count = view.getUint32(p + 4, false);
        const maxEntries = Math.min(count, Math.floor((co64.end - (p + 8)) / 8));
        for (let i = 0; i < maxEntries; i++) {
          chunkOffsets.push(readUint64(view, p + 8 + i * 8));
        }
      }
    }

    foundTracks.push({
      trackId,
      timescale,
      durationTicks,
      codec,
      sampleRate,
      channels,
      bitsPerSample,
      lpcmFlags,
      audioObjectType,
      freqIndex,
      channelConfig,
      esdsObjectTypeInd,
      stszFixedSize,
      stszSizes,
      stszCount,
      stscEntries,
      chunkOffsets,
      trakBytes: moovBytes.slice(trak.start, trak.end),
      stcoRelOffset,
      co64RelOffset,
    });
  }

  if (foundTracks.length === 0) return null;

  const codecRank = (c: string): number => {
    if (c === 'mp4a' || c === 'aac ') return 0;
    if (PCM_FOURCCS.has(c)) return 1;
    if (c === '.mp3') return 2;
    if (c === 'alac') return 3;
    if (c === 'ac-3' || c === 'ec-3') return 4;
    return 10; // e.g., iPhone 16 Spatial Audio `apac` -> prefer fallback AAC track!
  };

  foundTracks.sort((a, b) => codecRank(a.codec) - codecRank(b.codec));
  return foundTracks[0];
}

interface ChunkReadPlan {
  chunkIndex: number;
  fileOffset: number;
  byteLength: number;
  sampleSizes: number[]; // individual sample byte sizes inside this chunk (for AAC/MP3 framing)
}

/** Build the ordered list of audio chunks (capped safely to ~600s AAC / 190s PCM so huge movies stay mobile-RAM safe). */
function buildChunkReadPlans(meta: AudioTrackMeta, maxAudioBytes = 12 * 1024 * 1024): ChunkReadPlan[] {
  const plans: ChunkReadPlan[] = [];
  const totalChunks = meta.chunkOffsets.length;
  if (totalChunks === 0 || meta.stscEntries.length === 0) return plans;

  const isPcm = PCM_FOURCCS.has(meta.codec);
  const pcmFrameBytes = Math.max(1, meta.channels * Math.max(1, Math.floor(meta.bitsPerSample / 8)));
  const maxSamples = isPcm ? Math.floor(meta.sampleRate * 190) : Math.ceil((meta.sampleRate / 1024) * 600) + 64;

  let sampleCursor = 0;
  let totalBytes = 0;
  let stscIdx = 0;

  for (let cIdx = 0; cIdx < totalChunks; cIdx++) {
    const chunkNum1 = cIdx + 1;
    while (stscIdx + 1 < meta.stscEntries.length && meta.stscEntries[stscIdx + 1].firstChunk <= chunkNum1) {
      stscIdx += 1;
    }
    const samplesInChunk = meta.stscEntries[stscIdx].samplesPerChunk;
    if (samplesInChunk <= 0) continue;

    if (isPcm) {
      // QuickTime PCM: stszFixedSize may be 0 or 1 while each sample is actually 1 PCM audio frame!
      const bytesPerSample = meta.stszFixedSize > 1 ? meta.stszFixedSize : pcmFrameBytes;
      const remainingSamples = meta.stszCount > 0 ? Math.max(0, meta.stszCount - sampleCursor) : samplesInChunk;
      const takeSamples = Math.min(samplesInChunk, remainingSamples);
      if (takeSamples <= 0) break;
      const chunkBytes = takeSamples * bytesPerSample;
      plans.push({
        chunkIndex: cIdx,
        fileOffset: meta.chunkOffsets[cIdx],
        byteLength: chunkBytes,
        sampleSizes: [chunkBytes],
      });
      sampleCursor += takeSamples;
      totalBytes += chunkBytes;
    } else {
      const sampleSizes: number[] = [];
      let chunkBytes = 0;
      for (let s = 0; s < samplesInChunk; s++) {
        if (sampleCursor >= meta.stszCount) break;
        const sz = meta.stszFixedSize > 0 ? meta.stszFixedSize : meta.stszSizes[sampleCursor];
        sampleCursor += 1;
        if (sz > 0) {
          sampleSizes.push(sz);
          chunkBytes += sz;
        }
      }
      if (chunkBytes === 0) break;
      plans.push({
        chunkIndex: cIdx,
        fileOffset: meta.chunkOffsets[cIdx],
        byteLength: chunkBytes,
        sampleSizes,
      });
      totalBytes += chunkBytes;
    }

    if (sampleCursor >= maxSamples || totalBytes >= maxAudioBytes) break;
    if (meta.stszCount > 0 && sampleCursor >= meta.stszCount) break;
  }

  return plans;
}

/** Fallback sample reader for fragmented MP4 (`moof -> traf -> trun`) when `stco` is empty. */
async function collectFragmentedAudioPlans(
  file: Blob,
  topAtoms: AtomRange[],
  trackId: number,
  maxAudioBytes = 8 * 1024 * 1024
): Promise<ChunkReadPlan[]> {
  const plans: ChunkReadPlan[] = [];
  let totalBytes = 0;

  for (const atom of topAtoms) {
    if (atom.type !== 'moof') continue;
    const moofBytes = new Uint8Array(await file.slice(atom.start, atom.end).arrayBuffer());
    const view = new DataView(moofBytes.buffer, moofBytes.byteOffset, moofBytes.byteLength);
    const trafs = listChildAtoms(moofBytes, atom.headerSize, moofBytes.byteLength).filter((c) => c.type === 'traf');

    for (const traf of trafs) {
      const tfhd = findChild(moofBytes, traf.start + traf.headerSize, traf.end, 'tfhd');
      if (!tfhd) continue;
      const p = tfhd.start + tfhd.headerSize;
      const flags = (moofBytes[p + 1] << 16) | (moofBytes[p + 2] << 8) | moofBytes[p + 3];
      const tid = view.getUint32(p + 4, false);
      if (tid !== trackId) continue;

      let cursor = p + 8;
      let baseDataOffset = atom.start;
      if (flags & 0x000001) {
        baseDataOffset = readUint64(view, cursor);
        cursor += 8;
      }
      if (flags & 0x000002) cursor += 4; // sample_description_index
      if (flags & 0x000008) cursor += 4; // default_sample_duration
      let defaultSampleSize = 0;
      if (flags & 0x000010) {
        defaultSampleSize = view.getUint32(cursor, false);
        cursor += 4;
      }

      const truns = listChildAtoms(moofBytes, traf.start + traf.headerSize, traf.end).filter((c) => c.type === 'trun');
      let runningOff = baseDataOffset;
      for (const trun of truns) {
        const tp = trun.start + trun.headerSize;
        const tflags = (moofBytes[tp + 1] << 16) | (moofBytes[tp + 2] << 8) | moofBytes[tp + 3];
        const sampleCount = view.getUint32(tp + 4, false);
        let tc = tp + 8;
        let dataOff = runningOff;
        if (tflags & 0x000001) {
          const rel = view.getInt32(tc, false);
          dataOff = baseDataOffset + rel;
          tc += 4;
        }
        if (tflags & 0x000004) tc += 4; // first_sample_flags

        const sampleSizes: number[] = [];
        let chunkBytes = 0;
        for (let i = 0; i < sampleCount; i++) {
          if (tflags & 0x000100) tc += 4; // duration
          let sz = defaultSampleSize;
          if (tflags & 0x000200) {
            sz = view.getUint32(tc, false);
            tc += 4;
          }
          if (tflags & 0x000400) tc += 4; // flags
          if (tflags & 0x000800) tc += 4; // composition_time_offset
          if (sz > 0) {
            sampleSizes.push(sz);
            chunkBytes += sz;
          }
        }
        if (chunkBytes > 0) {
          plans.push({
            chunkIndex: plans.length,
            fileOffset: dataOff,
            byteLength: chunkBytes,
            sampleSizes,
          });
          runningOff = dataOff + chunkBytes;
          totalBytes += chunkBytes;
        }
        if (totalBytes >= maxAudioBytes) return plans;
      }
    }
  }
  return plans;
}

/** Read only the needed audio chunks from the file using coalesced `Blob.slice()` batches (minimal RAM!). */
async function readAudioChunkPayloads(file: Blob, plans: ChunkReadPlan[]): Promise<Uint8Array[]> {
  if (plans.length === 0) return [];
  const results = new Array<Uint8Array>(plans.length);
  const MAX_GAP = 96 * 1024; // coalesce chunks within 96 KB
  const MAX_BATCH = 1024 * 1024; // max 1 MB per slice read

  let i = 0;
  while (i < plans.length) {
    let batchStart = plans[i].fileOffset;
    let batchEnd = batchStart + plans[i].byteLength;
    let j = i + 1;

    while (j < plans.length) {
      const nextStart = plans[j].fileOffset;
      const nextEnd = nextStart + plans[j].byteLength;
      if (nextStart >= batchStart && nextStart - batchEnd <= MAX_GAP && nextEnd - batchStart <= MAX_BATCH) {
        batchEnd = Math.max(batchEnd, nextEnd);
        j += 1;
      } else {
        break;
      }
    }

    const sliceBuf = new Uint8Array(await file.slice(batchStart, Math.min(file.size, batchEnd)).arrayBuffer());
    for (let k = i; k < j; k++) {
      const rel = plans[k].fileOffset - batchStart;
      const avail = Math.max(0, Math.min(plans[k].byteLength, sliceBuf.byteLength - rel));
      results[k] = sliceBuf.subarray(rel, rel + avail);
    }
    i = j;
  }

  return results;
}

/** Wrap raw AAC frames with standard 7-byte ADTS headers -> hardware-decoded natively on iOS Safari & Chrome! */
function buildAdtsAacBuffer(meta: AudioTrackMeta, plans: ChunkReadPlan[], payloads: Uint8Array[]): ArrayBuffer {
  let totalOut = 0;
  for (let i = 0; i < plans.length; i++) {
    const p = plans[i];
    const buf = payloads[i];
    let off = 0;
    for (const sz of p.sampleSizes) {
      if (off + sz > buf.byteLength) break;
      totalOut += 7 + sz;
      off += sz;
    }
  }

  const out = new Uint8Array(totalOut);
  const profile = Math.max(0, Math.min(3, (meta.audioObjectType || 2) - 1));
  const freqIdx = Math.max(0, Math.min(12, meta.freqIndex));
  const chanCfg = Math.max(1, Math.min(7, meta.channelConfig || meta.channels || 2));

  let w = 0;
  for (let i = 0; i < plans.length; i++) {
    const p = plans[i];
    const buf = payloads[i];
    let off = 0;
    for (const sz of p.sampleSizes) {
      if (off + sz > buf.byteLength) break;
      const frameLen = 7 + sz;
      out[w++] = 0xff;
      out[w++] = 0xf1; // MPEG-4, Layer 0, no CRC
      out[w++] = ((profile & 0x03) << 6) | ((freqIdx & 0x0f) << 2) | ((chanCfg >> 2) & 0x01);
      out[w++] = ((chanCfg & 0x03) << 6) | ((frameLen >> 11) & 0x03);
      out[w++] = (frameLen >> 3) & 0xff;
      out[w++] = ((frameLen & 0x07) << 5) | 0x1f;
      out[w++] = 0xfc;
      out.set(buf.subarray(off, off + sz), w);
      w += sz;
      off += sz;
    }
  }

  return out.buffer;
}

/** Convert QuickTime uncompressed PCM (`sowt`/`twos`/`lpcm`/`in24`/`fl32`/`raw `) directly to standard 16-bit WAV. */
function buildWavFromQuickTimePcm(meta: AudioTrackMeta, payloads: Uint8Array[]): ArrayBuffer {
  let rawTotal = 0;
  for (const p of payloads) rawTotal += p.byteLength;
  const raw = new Uint8Array(rawTotal);
  let pos = 0;
  for (const p of payloads) {
    raw.set(p, pos);
    pos += p.byteLength;
  }

  const codec = meta.codec;
  const bits = meta.bitsPerSample || 16;
  const channels = Math.max(1, Math.min(2, meta.channels || 2));
  const sampleRate = Math.max(8000, Math.min(192000, meta.sampleRate || 44100));
  // QuickTime `lpcm` formatSpecificFlags: bit 0 = isFloat, bit 1 = isBigEndian, bit 2 = isSignedInt
  const isFloat = codec === 'fl32' || codec === 'fl64' || (codec === 'lpcm' && (meta.lpcmFlags & 1) !== 0);
  const isBigEndian = codec === 'twos' || codec === 'in24' || codec === 'in32' || (codec === 'lpcm' && (meta.lpcmFlags & 2) !== 0);
  const bytesPerSample = Math.max(1, Math.floor(bits / 8));
  const totalSamples = Math.floor(raw.byteLength / bytesPerSample);
  const view = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);

  const pcm16Bytes = totalSamples * 2;
  const outBuf = new ArrayBuffer(44 + pcm16Bytes);
  const ov = new DataView(outBuf);

  writeFourCC(ov, 0, 'RIFF');
  ov.setUint32(4, 36 + pcm16Bytes, true);
  writeFourCC(ov, 8, 'WAVE');
  writeFourCC(ov, 12, 'fmt ');
  ov.setUint32(16, 16, true);
  ov.setUint16(20, 1, true); // PCM
  ov.setUint16(22, channels, true);
  ov.setUint32(24, sampleRate, true);
  ov.setUint32(28, sampleRate * channels * 2, true);
  ov.setUint16(32, channels * 2, true);
  ov.setUint16(34, 16, true);
  writeFourCC(ov, 36, 'data');
  ov.setUint32(40, pcm16Bytes, true);

  for (let i = 0; i < totalSamples; i++) {
    const off = i * bytesPerSample;
    let s16 = 0;
    if (isFloat && bytesPerSample === 4) {
      const f = view.getFloat32(off, !isBigEndian);
      s16 = Math.round(Math.max(-1, Math.min(1, f)) * 32767);
    } else if (isFloat && bytesPerSample === 8) {
      const f = view.getFloat64(off, !isBigEndian);
      s16 = Math.round(Math.max(-1, Math.min(1, f)) * 32767);
    } else if (codec === 'raw ' || bytesPerSample === 1) {
      s16 = (raw[off] - 128) << 8;
    } else if (bytesPerSample === 2) {
      s16 = view.getInt16(off, !isBigEndian);
    } else if (bytesPerSample === 3) {
      // 24-bit signed integer -> take top 16 bits
      s16 = isBigEndian
        ? view.getInt16(off, false)
        : view.getInt16(off + 1, true);
    } else if (bytesPerSample === 4) {
      s16 = view.getInt32(off, !isBigEndian) >> 16;
    }
    ov.setInt16(44 + i * 2, s16, true);
  }

  return outBuf;
}

/**
 * Build a clean audio-only `.m4a` container (`ftyp=M4A ` + `moov(mvhd + audio trak)` + contiguous `mdat`)
 * by stripping all video tracks and rewriting `stco`/`co64` offsets. Works for ALAC / AAC / AC-3 on iOS CoreAudio!
 */
function buildCleanAudioOnlyM4a(
  meta: AudioTrackMeta,
  mvhdBytes: Uint8Array | null,
  plans: ChunkReadPlan[],
  payloads: Uint8Array[]
): ArrayBuffer | null {
  if (meta.stcoRelOffset < 0 && meta.co64RelOffset < 0) return null;
  if (plans.length === 0 || plans.length !== meta.chunkOffsets.length) return null;

  // 1) Minimal standard `ftyp` for M4A (24 bytes)
  const ftyp = new Uint8Array(24);
  const fView = new DataView(ftyp.buffer);
  fView.setUint32(0, 24, false);
  writeFourCC(fView, 4, 'ftyp');
  writeFourCC(fView, 8, 'M4A ');
  fView.setUint32(12, 0, false);
  writeFourCC(fView, 16, 'M4A ');
  writeFourCC(fView, 20, 'isom');

  // 2) Synthesize minimal `mvhd` v0 (108 bytes) if original not present
  let mvhd = mvhdBytes;
  if (!mvhd) {
    mvhd = new Uint8Array(108);
    const mv = new DataView(mvhd.buffer);
    mv.setUint32(0, 108, false);
    writeFourCC(mv, 4, 'mvhd');
    mv.setUint32(20, meta.timescale || 44100, false);
    mv.setUint32(24, Math.min(0xffffffff, meta.durationTicks || 44100 * 60), false);
    mv.setUint32(28, 0x00010000, false); // rate 1.0
    mv.setUint16(32, 0x0100, false); // volume 1.0
    mv.setUint32(44, 0x00010000, false); // unity matrix
    mv.setUint32(60, 0x00010000, false);
    mv.setUint32(76, 0x40000000, false);
    mv.setUint32(104, meta.trackId + 1, false);
  }

  // 3) Clone `trak` and compute exact `mdat` data start offset
  const trakCopy = new Uint8Array(meta.trakBytes);
  const tView = new DataView(trakCopy.buffer, trakCopy.byteOffset, trakCopy.byteLength);
  const moovSize = 8 + mvhd.byteLength + trakCopy.byteLength;
  const mdatHeaderStart = ftyp.byteLength + moovSize;
  const mdatDataStart = mdatHeaderStart + 8;

  // 4) Patch every chunk offset inside `stco` or `co64` to point contiguously into our new `mdat`
  let running = mdatDataStart;
  if (meta.stcoRelOffset >= 0) {
    const p = meta.stcoRelOffset + 8;
    const count = tView.getUint32(p + 4, false);
    for (let i = 0; i < count && i < payloads.length; i++) {
      tView.setUint32(p + 8 + i * 4, running, false);
      running += payloads[i].byteLength;
    }
  } else if (meta.co64RelOffset >= 0) {
    const p = meta.co64RelOffset + 8;
    const count = tView.getUint32(p + 4, false);
    for (let i = 0; i < count && i < payloads.length; i++) {
      const hi = Math.floor(running / 0x100000000);
      const lo = running >>> 0;
      tView.setUint32(p + 8 + i * 8, hi, false);
      tView.setUint32(p + 12 + i * 8, lo, false);
      running += payloads[i].byteLength;
    }
  }

  const mdatPayloadSize = running - mdatDataStart;
  const totalSize = mdatDataStart + mdatPayloadSize;
  const out = new Uint8Array(totalSize);
  const oView = new DataView(out.buffer);

  let w = 0;
  out.set(ftyp, w);
  w += ftyp.byteLength;

  // `moov` header + `mvhd` + `trak`
  oView.setUint32(w, moovSize, false);
  writeFourCC(oView, w + 4, 'moov');
  w += 8;
  out.set(mvhd, w);
  w += mvhd.byteLength;
  out.set(trakCopy, w);
  w += trakCopy.byteLength;

  // `mdat` header + contiguous audio chunks
  oView.setUint32(w, 8 + mdatPayloadSize, false);
  writeFourCC(oView, w + 4, 'mdat');
  w += 8;
  for (const chunk of payloads) {
    out.set(chunk, w);
    w += chunk.byteLength;
  }

  return out.buffer;
}

/**
 * Extract one or more hardware-decodable audio ArrayBuffers from any QuickTime `.mov` / `.mp4` / `.m4a` Blob
 * using minimal memory (chunk-sliced reads of ONLY the audio track).
 */
export async function extractAudioFromVideo(file: Blob): Promise<VideoAudioExtractResult> {
  const topAtoms = await scanTopLevelAtoms(file);
  const moovAtom = topAtoms.find((a) => a.type === 'moov');
  if (!moovAtom) return { candidates: [], hasMoov: false, hasAudioTrack: false };

  // Read ONLY the `moov` metadata atom (typically 20–200 KB even on a 500 MB 4K video!)
  const moovBytes = new Uint8Array(await file.slice(moovAtom.start, moovAtom.end).arrayBuffer());
  const meta = parseAudioTrackFromMoov(moovBytes);
  if (!meta) return { candidates: [], hasMoov: true, hasAudioTrack: false };

  const mvhdAtom = findChild(moovBytes, moovAtom.headerSize, moovBytes.byteLength, 'mvhd');
  const mvhdBytes = mvhdAtom ? moovBytes.slice(mvhdAtom.start, mvhdAtom.end) : null;

  let plans = buildChunkReadPlans(meta);
  if (plans.length === 0) {
    plans = await collectFragmentedAudioPlans(file, topAtoms, meta.trackId);
  }
  if (plans.length === 0) {
    return { candidates: [], hasMoov: true, hasAudioTrack: true, detectedCodec: meta.codec };
  }

  const payloads = await readAudioChunkPayloads(file, plans);
  const candidates: ExtractedAudioCandidate[] = [];

  if (PCM_FOURCCS.has(meta.codec)) {
    const wavBuf = buildWavFromQuickTimePcm(meta, payloads);
    candidates.push({
      buffer: wavBuf,
      kind: 'wav',
      codec: meta.codec,
      sampleRate: meta.sampleRate,
      channels: meta.channels,
    });
    return { candidates, hasMoov: true, hasAudioTrack: true, detectedCodec: meta.codec };
  }

  // Raw MP3 inside MP4/MOV (`mp4a` with MPEG-1/2 Audio objectTypeIndication 0x69 / 0x6B or `.mp3`)
  if (meta.codec === '.mp3' || (meta.codec === 'mp4a' && (meta.esdsObjectTypeInd === 0x69 || meta.esdsObjectTypeInd === 0x6b))) {
    let total = 0;
    for (const p of payloads) total += p.byteLength;
    const merged = new Uint8Array(total);
    let w = 0;
    for (const p of payloads) {
      merged.set(p, w);
      w += p.byteLength;
    }
    candidates.push({
      buffer: merged.buffer,
      kind: 'mp3',
      codec: 'mp3',
      sampleRate: meta.sampleRate,
      channels: meta.channels,
    });
  }

  // AAC (`mp4a` / `aac `): Primary candidate = universally supported ADTS `.aac` stream!
  if (meta.codec === 'mp4a' || meta.codec === 'aac ') {
    const adtsBuf = buildAdtsAacBuffer(meta, plans, payloads);
    if (adtsBuf.byteLength > 32) {
      candidates.push({
        buffer: adtsBuf,
        kind: 'adts-aac',
        codec: meta.codec,
        sampleRate: meta.sampleRate,
        channels: meta.channels,
      });
    }
  }

  // Secondary candidate (also primary for ALAC / AC-3 / Opus): clean audio-only `.m4a` container!
  const cleanM4a = buildCleanAudioOnlyM4a(meta, mvhdBytes, plans, payloads);
  if (cleanM4a && cleanM4a.byteLength > 64) {
    candidates.push({
      buffer: cleanM4a,
      kind: 'm4a',
      codec: meta.codec,
      sampleRate: meta.sampleRate,
      channels: meta.channels,
    });
  }

  return { candidates, hasMoov: true, hasAudioTrack: true, detectedCodec: meta.codec };
}
