(() => {
  'use strict';

  const bands = [60, 230, 910, 3600, 14000];
  const bandControls = document.querySelector('#band-controls');
  const plot = document.querySelector('#response-plot');
  const plotContext = plot.getContext('2d');
  const gains = bands.map(() => 0);
  const filterContext = new AudioContext();
  const filters = bands.map((frequency, index) => {
    const filter = filterContext.createBiquadFilter();
    filter.type = 'peaking';
    filter.frequency.value = frequency;
    filter.Q.value = 1.1;
    filter.gain.value = gains[index];
    return filter;
  });

  function formatHz(value) {
    return value >= 1000 ? `${(value / 1000).toFixed(value % 1000 ? 1 : 0)}k` : `${value}`;
  }

  function drawResponse() {
    const width = plot.width;
    const height = plot.height;
    const padding = { left: 60, right: 20, top: 18, bottom: 38 };
    const innerWidth = width - padding.left - padding.right;
    const innerHeight = height - padding.top - padding.bottom;
    const minFrequency = 20;
    const maxFrequency = 20000;
    const minDb = -18;
    const maxDb = 18;
    const sampleCount = 420;
    const frequencyArray = new Float32Array(sampleCount);
    for (let i = 0; i < sampleCount; i += 1) {
      frequencyArray[i] = minFrequency * Math.pow(maxFrequency / minFrequency, i / (sampleCount - 1));
    }
    const totalMagnitude = new Float32Array(sampleCount).fill(1);
    filters.forEach((filter) => {
      const magnitude = new Float32Array(sampleCount);
      const phase = new Float32Array(sampleCount);
      filter.getFrequencyResponse(frequencyArray, magnitude, phase);
      magnitude.forEach((value, index) => { totalMagnitude[index] *= value; });
    });
    const xFor = (frequency) => padding.left + Math.log(frequency / minFrequency) / Math.log(maxFrequency / minFrequency) * innerWidth;
    const yFor = (db) => padding.top + (maxDb - db) / (maxDb - minDb) * innerHeight;
    plotContext.clearRect(0, 0, width, height);
    plotContext.fillStyle = '#0b101a';
    plotContext.fillRect(0, 0, width, height);
    plotContext.font = '12px system-ui';
    plotContext.strokeStyle = '#263148';
    plotContext.fillStyle = '#8f9cb2';
    [-18, -9, 0, 9, 18].forEach((db) => {
      const y = yFor(db);
      plotContext.beginPath(); plotContext.moveTo(padding.left, y); plotContext.lineTo(width - padding.right, y); plotContext.stroke();
      plotContext.fillText(`${db} dB`, 10, y + 4);
    });
    [20, 60, 230, 910, 3600, 14000, 20000].forEach((frequency) => {
      const x = xFor(frequency);
      plotContext.beginPath(); plotContext.moveTo(x, padding.top); plotContext.lineTo(x, height - padding.bottom); plotContext.stroke();
      plotContext.fillText(formatHz(frequency), x - 12, height - 13);
    });
    plotContext.strokeStyle = '#83a7ff';
    plotContext.lineWidth = 2.2;
    plotContext.beginPath();
    totalMagnitude.forEach((magnitude, index) => {
      const db = 20 * Math.log10(Math.max(magnitude, 1e-8));
      const x = xFor(frequencyArray[index]);
      const y = yFor(Math.max(minDb, Math.min(maxDb, db)));
      if (index === 0) plotContext.moveTo(x, y); else plotContext.lineTo(x, y);
    });
    plotContext.stroke();
    plotContext.lineWidth = 1;
  }

  bands.forEach((frequency, index) => {
    const wrapper = document.createElement('div');
    wrapper.className = 'band';
    wrapper.innerHTML = `<label for="band-${index}"><span>${formatHz(frequency)} Hz</span><output id="gain-${index}">0 dB</output></label><input id="band-${index}" type="range" min="-12" max="12" step="0.1" value="0" aria-label="${frequency} Hz gain">`;
    wrapper.querySelector('input').addEventListener('input', (event) => {
      gains[index] = Number(event.target.value);
      filters[index].gain.value = gains[index];
      wrapper.querySelector('output').textContent = `${gains[index].toFixed(1)} dB`;
      drawResponse();
    });
    bandControls.append(wrapper);
  });

  function createToneBuffer(sampleRate, frequency, duration) {
    const length = Math.floor(sampleRate * duration);
    const samples = new Float32Array(length);
    for (let i = 0; i < length; i += 1) {
      const fade = Math.min(1, i / (sampleRate * 0.015), (length - i - 1) / (sampleRate * 0.015));
      samples[i] = Math.sin(2 * Math.PI * frequency * i / sampleRate) * 0.76 * Math.max(0, fade);
    }
    return samples;
  }

  function encodeWav(left, right, sampleRate) {
    const frameCount = left.length;
    const buffer = new ArrayBuffer(44 + frameCount * 4);
    const view = new DataView(buffer);
    const writeString = (offset, value) => [...value].forEach((character, index) => view.setUint8(offset + index, character.charCodeAt(0)));
    writeString(0, 'RIFF'); view.setUint32(4, 36 + frameCount * 4, true); writeString(8, 'WAVE'); writeString(12, 'fmt ');
    view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 2, true); view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 4, true); view.setUint16(32, 4, true); view.setUint16(34, 16, true); writeString(36, 'data'); view.setUint32(40, frameCount * 4, true);
    let offset = 44;
    for (let i = 0; i < frameCount; i += 1) {
      view.setInt16(offset, Math.max(-1, Math.min(1, left[i])) * 0x7fff, true); offset += 2;
      view.setInt16(offset, Math.max(-1, Math.min(1, right[i])) * 0x7fff, true); offset += 2;
    }
    return new Blob([buffer], { type: 'audio/wav' });
  }

  async function renderTone() {
    const frequency = Number(document.querySelector('#tone-select').value);
    const duration = Number(document.querySelector('#duration').value);
    const targetPeak = Number(document.querySelector('#target-peak').value);
    const sampleRate = 44100;
    const frameCount = Math.floor(sampleRate * duration);
    const offline = new OfflineAudioContext(2, frameCount, sampleRate);
    const oscillator = offline.createOscillator();
    const envelope = offline.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.value = frequency;
    envelope.gain.setValueAtTime(0, 0);
    envelope.gain.linearRampToValueAtTime(0.76, 0.015);
    envelope.gain.setValueAtTime(0.76, Math.max(0.015, duration - 0.015));
    envelope.gain.linearRampToValueAtTime(0, duration);
    oscillator.connect(envelope).connect(offline.destination);
    oscillator.start(0);
    oscillator.stop(duration);
    const rendered = await offline.startRendering();
    const source = rendered.getChannelData(0);
    const peak = source.reduce((highest, sample) => Math.max(highest, Math.abs(sample)), 0);
    const gain = targetPeak / peak;
    const left = Float32Array.from(source, (sample) => sample * gain);
    const renderedRight = rendered.getChannelData(1);
    const right = Float32Array.from(renderedRight, (sample, index) => sample * gain * (0.985 + Math.sin(index / sampleRate * 2) * 0.01));
    const blob = encodeWav(left, right, sampleRate);
    const url = URL.createObjectURL(blob);
    const download = document.querySelector('#download-wav');
    download.href = url; download.download = `webaudio-dsp-${frequency}hz.wav`; download.classList.remove('disabled'); download.removeAttribute('aria-disabled');
    document.querySelector('#render-status').textContent = `Rendered ${duration.toFixed(2)} s stereo WAV at ${sampleRate} Hz. Peak is ${(20 * Math.log10(targetPeak)).toFixed(1)} dBFS.`;
    return { left, right, sampleRate };
  }

  document.querySelector('#target-peak').addEventListener('input', (event) => {
    document.querySelector('#target-output').textContent = `${(20 * Math.log10(Number(event.target.value))).toFixed(1)} dBFS`;
  });
  document.querySelector('#render-wav').addEventListener('click', renderTone);
  document.querySelector('#preview-tone').addEventListener('click', async () => {
    const rendered = await renderTone();
    const audioBuffer = filterContext.createBuffer(2, rendered.left.length, rendered.sampleRate);
    audioBuffer.copyToChannel(rendered.left, 0); audioBuffer.copyToChannel(rendered.right, 1);
    const source = filterContext.createBufferSource(); source.buffer = audioBuffer; source.connect(filterContext.destination); source.start();
  });

  const irregular = new Map([['every', 2], ['quiet', 2], ['fire', 2], ['hour', 2], ['choir', 2], ['power', 2], ['rhythm', 2], ['beautiful', 3], ['memory', 3]]);
  const vowelGroups = /[aeiouy]+/gi;
  function syllables(word) {
    const clean = word.toLowerCase().replace(/[^a-z']/g, '').replace(/^'/, '').replace(/'$/, '');
    if (!clean) return 0;
    if (irregular.has(clean)) return irregular.get(clean);
    const normalized = clean.replace(/e$/, '').replace(/le$/, 'le');
    const groups = normalized.match(vowelGroups);
    return Math.max(1, groups ? groups.length : 1);
  }
  function stressCount(word) {
    const count = syllables(word);
    return count > 2 ? 2 : 1;
  }
  function endCluster(line) {
    const words = line.toLowerCase().match(/[a-z']+/g) || [];
    const last = words.at(-1) || '';
    const vowelMatch = [...last].map((character, index) => /[aeiouy]/.test(character) ? index : -1).filter((index) => index >= 0).at(-1);
    return vowelMatch === undefined ? '—' : last.slice(vowelMatch).replace(/e$/, '') || last;
  }
  function analyzeLyrics() {
    const lines = document.querySelector('#lyrics-input').value.split(/\r?\n/).filter((line) => line.trim());
    const rows = lines.map((line) => {
      const words = line.match(/[A-Za-z']+/g) || [];
      return { line, syllableCount: words.reduce((sum, word) => sum + syllables(word), 0), stress: words.reduce((sum, word) => sum + stressCount(word), 0), cluster: endCluster(line) };
    });
    document.querySelector('#lyric-results').innerHTML = rows.map((row) => `<tr><td>${row.line.replace(/</g, '&lt;')}</td><td>${row.syllableCount}</td><td>${row.stress}</td><td><code>${row.cluster}</code></td></tr>`).join('');
    const totalSyllables = rows.reduce((sum, row) => sum + row.syllableCount, 0);
    const clusters = new Set(rows.map((row) => row.cluster).filter((cluster) => cluster !== '—'));
    document.querySelector('#lyric-summary').innerHTML = `<span>${rows.length} lines</span><span>${totalSyllables} syllables</span><span>${clusters.size} end clusters</span>`;
  }
  document.querySelector('#lyrics-input').addEventListener('input', analyzeLyrics);
  analyzeLyrics(); drawResponse();
})();
