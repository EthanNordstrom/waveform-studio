// Video export: frame-perfect MP4 with WebCodecs and mp4-muxer, MediaRecorder fallback
'use strict';

// ---------- export: frame-perfect MP4 with WebCodecs ----------
async function pickVideo(W, H, fps, bitrate){
  if (!window.VideoEncoder) return null;
  for (const codec of ['avc1.640034', 'avc1.640033', 'avc1.4d0034', 'avc1.42e034']){
    const cfg = {codec, width: W, height: H, bitrate, framerate: fps, avc: {format: 'avc'}, latencyMode: 'quality'};
    try { const r = await VideoEncoder.isConfigSupported(cfg); if (r.supported) return cfg; } catch(e){}
  }
  return null;
}
async function pickAudio(){
  if (!window.AudioEncoder) return null;
  for (const [codec, mux, bitrate] of [['mp4a.40.2', 'aac', 320000], ['opus', 'opus', 256000]]){
    const cfg = {codec, sampleRate: 48000, numberOfChannels: 2, bitrate};
    try { const r = await AudioEncoder.isConfigSupported(cfg); if (r.supported) return {cfg, mux}; } catch(e){}
  }
  return null;
}
async function startExport(){
  if (!buf || exporting) return;
  msg(''); pause();
  const start = S.useRange ? inT : 0, end = S.useRange && outT != null ? outT : dur;
  if (end - start < 0.5){ msg('The In/Out range is too short.'); return; }
  const W = cv.width, H = cv.height, fps = +S.fps, bitrate = Math.round(Math.min(60e6, W * H * fps * 0.13 * +S.quality));
  const vcfg = window.Mp4Muxer ? await pickVideo(W, H, fps, bitrate) : null, acfg = vcfg ? await pickAudio() : null;
  if (!vcfg || !acfg) return startLive(start, end);
  exporting = {offline: true, cancelled: false, start, end};
  setRecBtn(true);
  try {
    status('Preparing audio…');
    const sr = 48000, n = Math.ceil((end - start) * sr);
    const o = new OfflineAudioContext(2, n, sr), s = o.createBufferSource(); s.buffer = buf; s.connect(o.destination); s.start(0, start, end - start);
    const ab = await o.startRendering(), L = ab.getChannelData(0), R = ab.getChannelData(1);
    const parts = []; let seqOK = true, at = 0;
    const muxer = new Mp4Muxer.Muxer({
      target: new Mp4Muxer.StreamTarget({onData: (d, p) => { if (p !== at) seqOK = false; parts.push({d: d.slice(), p}); at = p + d.byteLength; }, chunked: true}),
      video: {codec: 'avc', width: W, height: H, frameRate: fps},
      audio: {codec: acfg.mux, numberOfChannels: 2, sampleRate: sr},
      fastStart: 'fragmented', firstTimestampBehavior: 'offset'
    });
    let err = null;
    const ve = new VideoEncoder({output: (c, m) => muxer.addVideoChunk(c, m), error: e => err = e}); ve.configure(vcfg);
    const ae = new AudioEncoder({output: (c, m) => muxer.addAudioChunk(c, m), error: e => err = e}); ae.configure(acfg.cfg);
    const AB = 2048; let aPos = 0;
    const pushAudio = until => {
      while (aPos < Math.min(n, until)){
        const k = Math.min(AB, n - aPos), d = new Float32Array(k * 2); d.set(L.subarray(aPos, aPos + k), 0); d.set(R.subarray(aPos, aPos + k), k);
        const ad = new AudioData({format: 'f32-planar', sampleRate: sr, numberOfFrames: k, numberOfChannels: 2, timestamp: Math.round(aPos / sr * 1e6), data: d});
        ae.encode(ad); ad.close(); aPos += k;
      }
    };
    const N = Math.round((end - start) * fps), t0 = performance.now();
    for (let f = 0; f < N; f++){
      if (exporting.cancelled || err) break;
      pushAudio(Math.ceil((f + 2) / fps * sr));
      const t = start + f / fps + S.sync / 1000;
      draw(t, true);
      const vf = new VideoFrame(cv, {timestamp: Math.round(f * 1e6 / fps), duration: Math.round(1e6 / fps)});
      ve.encode(vf, {keyFrame: f % (fps * 2) === 0}); vf.close();
      while (ve.encodeQueueSize > 6 || ae.encodeQueueSize > 20) await new Promise(r => setTimeout(r, 1));
      if (f % 15 === 0){
        const el = (performance.now() - t0) / 1000, eta = f ? el / f * (N - f) : 0;
        status('Exporting ' + Math.round(f / N * 100) + '%  ·  frame ' + f + ' of ' + N + (f > 30 ? '  ·  about ' + Math.ceil(eta) + ' s left' : ''));
        $('time').textContent = fmt(t) + ' / ' + fmt(dur); $('scrub').value = t;
        await tick();
      }
    }
    if (err) throw err;
    if (exporting.cancelled){ ve.close(); ae.close(); msg('Export cancelled.'); return; }
    pushAudio(n);
    status('Finishing file…');
    await ve.flush(); await ae.flush(); muxer.finalize();
    let blob;
    if (seqOK) blob = new Blob(parts.map(x => x.d), {type: 'video/mp4'});
    else { const size = parts.reduce((m, x) => Math.max(m, x.p + x.d.byteLength), 0), all = new Uint8Array(size); for (const x of parts) all.set(x.d, x.p); blob = new Blob([all], {type: 'video/mp4'}); }
    lastBlob = blob; lastBlob.ext = 'mp4'; lastBlob.note = acfg.mux === 'opus' ? ' Heads up: this browser could only encode Opus audio. YouTube is fine with it, but for Instagram export from Chrome or Edge on a Mac or Windows computer so the audio is AAC.' : '';
    offerSave();
  } catch(e){
    msg('Export failed (' + (e && e.message || e) + '). Try a smaller video size, or 30 fps.');
  } finally {
    exporting = null; status(''); setRecBtn(false); pos = start;
  }
}

// fallback: real-time capture for browsers without WebCodecs
let rec = null;
function pickMime(){ return ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find(m => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || ''; }
async function startLive(start, end){
  if (!window.MediaRecorder || !cv.captureStream){ msg('This browser cannot export video. Use Chrome or Edge on a computer.'); return; }
  ctx(); await actx.resume();
  const dest = actx.createMediaStreamDestination(); outNode.connect(dest);
  const vs = cv.captureStream(+S.fps), mime = pickMime();
  rec = new MediaRecorder(new MediaStream([...vs.getVideoTracks(), ...dest.stream.getAudioTracks()]), {mimeType: mime || undefined, videoBitsPerSecond: Math.round(cv.width * cv.height * +S.fps * .12 * +S.quality), audioBitsPerSecond: 320000});
  const chunks = [];
  rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
  exporting = {offline: false, start, end, cancelled: false, dest, vs, mime: rec.mimeType || mime};
  rec.onstop = () => {
    const x = exporting; exporting = null; status(''); outNode.disconnect(x.dest); x.vs.getTracks().forEach(t => t.stop()); setRecBtn(false);
    if (x.cancelled){ msg('Recording cancelled.'); return; }
    lastBlob = new Blob(chunks, {type: x.mime || 'video/webm'}); lastBlob.ext = /mp4/.test(x.mime) ? 'mp4' : 'webm'; offerSave();
  };
  pos = start; rec.start(1000); setRecBtn(true);
  setTimeout(() => { if (exporting) play(); }, 250);
}
function finishLive(){ pause(); if (rec && rec.state !== 'inactive') rec.stop(); }
function cancelExport(){ if (!exporting) return; exporting.cancelled = true; if (!exporting.offline) finishLive(); }
function setRecBtn(on){ $('rec').classList.toggle('on', on); $('recTxt').textContent = on ? 'Cancel export' : 'Export video'; }

function offerSave(){
  const name = (S.title || 'waveform').replace(/[\\/:*?"<>|]+/g, '').trim() + ' waveform.' + lastBlob.ext;
  const wrap = document.createElement('div');
  const t = document.createElement('div'); t.textContent = 'Video ready: ' + (lastBlob.size / 1048576).toFixed(1) + ' MB ' + lastBlob.ext.toUpperCase() + ', ' + cv.width + '×' + cv.height + ' at ' + S.fps + ' fps.' + (lastBlob.note || '');
  const b = document.createElement('button'); b.textContent = 'Save video'; b.className = 'main';
  b.addEventListener('click', () => saveBlob(name));
  wrap.append(t, b); msg(wrap); saveBlob(name);
}
async function saveBlob(name){
  const dl = await Promise.race([dlP, new Promise(r => setTimeout(() => r(null), 2500))]);
  if (dl){ try { await dl.save({filename: name, data: lastBlob}); return; } catch(e){ if (e && (e.code === 'declined' || e.code === 'rate_limited')) return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(lastBlob); a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
