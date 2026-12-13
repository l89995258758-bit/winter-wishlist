/* Звуки сайта: собираются прямо в браузере, без файлов.
   Включены ли звуки — решает открытка (или кнопка звука в верхней полосе); состояние передаётся сообщением { wlSound }. */
(function () {
  let ac = null, out = null, on = false;
  const kids = () => [...document.querySelectorAll('iframe')].map((f) => f.contentWindow).filter(Boolean);
  function ctx() {
    if (!on) return null;
    try {
      if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.gain.value = .9; out.connect(ac.destination); }
      if (ac.state === 'suspended') ac.resume();
    } catch (e) { return null; }
    return ac;
  }
  function set(v, relay) {
    on = !!v;
    if (out) { const t = ac.currentTime; out.gain.cancelScheduledValues(t); out.gain.setValueAtTime(on ? .9 : 0, t); } // выключили — тишина сразу
    if (relay !== false) kids().forEach((w) => { try { w.postMessage({ wlSound: on }, '*'); } catch (e) {} });
    document.dispatchEvent(new CustomEvent('wlsound', { detail: on }));
  }
  addEventListener('message', (e) => { const d = e.data; if (d && typeof d.wlSound === 'boolean') set(d.wlSound); });

  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  function env(g, t, peak, a, len) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + len); }
  function tone(t, f, vol, len, type, partials) {
    const g = ac.createGain(); env(g, t, vol, .004, len); g.connect(out);
    (partials || [[1, 1]]).forEach(([r, a]) => { const o = ac.createOscillator(), ga = ac.createGain(); o.type = type || 'sine'; o.frequency.value = f * r; ga.gain.value = a; o.connect(ga).connect(g); o.start(t); o.stop(t + len + .05); });
  }
  function noise(t, len, vol, type, freq, q) {
    const n = Math.max(1, Math.floor(ac.sampleRate * len)), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.5);
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = b; f.type = type; f.frequency.value = freq; f.Q.value = q || 1; g.gain.value = vol;
    s.connect(f).connect(g).connect(out); s.start(t);
  }
  const GLASS = [[1, 1], [2.76, .3], [5.4, .1]];
  const S = {
    /* «бульк» — переключение в меню */
    bulk() { const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(260, t); o.frequency.exponentialRampToValueAtTime(820, t + .09); o.frequency.exponentialRampToValueAtTime(600, t + .16);
      env(g, t, .32, .008, .2); o.connect(g).connect(out); o.start(t); o.stop(t + .25); },
    /* стеклянный «дзынь» — шар друга */
    ding() { const t = ac.currentTime; tone(t, hz(88), .12, 1.3, 'sine', GLASS); tone(t + .01, hz(95), .05, .9, 'sine', GLASS); },
    /* хруст: трещины бегут по льду (ms — сколько бегут) */
    crack(ms) { const t0 = ac.currentTime, dur = (ms || 700) / 1000;
      noise(t0, .06, .7, 'bandpass', 1800, 1.4);
      for (let i = 0; i < 16; i++) { const k = i / 16, t = t0 + .03 + Math.pow(k, .8) * dur; noise(t, .02 + Math.random() * .03, .35 + Math.random() * .35, 'bandpass', 2200 + Math.random() * 3500, 2); } },
    /* лёд разлетается: глухой удар и звон осколков */
    shatter() { const t0 = ac.currentTime;
      noise(t0, .25, .55, 'lowpass', 900, .7); noise(t0, .12, .5, 'highpass', 3500, .7);
      for (let i = 0; i < 22; i++) { const t = t0 + .02 + Math.random() * .9; tone(t, 1800 + Math.random() * 4200, .025 + Math.random() * .035, .25 + Math.random() * .35, 'sine', GLASS); } },
    /* коробка уменьшается и уезжает вниз экрана: мягкий «вжух» вниз и лёгкий стук */
    dockDown() { const t = ac.currentTime, n = Math.floor(ac.sampleRate * .6), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = b; f.type = 'bandpass'; f.Q.value = 1.4; f.frequency.setValueAtTime(2400, t); f.frequency.exponentialRampToValueAtTime(420, t + .55);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.16, t + .12); g.gain.linearRampToValueAtTime(0, t + .58);
      s.connect(f).connect(g).connect(out); s.start(t);
      const o = ac.createOscillator(), go = ac.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(880, t); o.frequency.exponentialRampToValueAtTime(330, t + .5);
      env(go, t, .05, .05, .55); o.connect(go).connect(out); o.start(t); o.stop(t + .6);
      tone(t + .6, hz(67), .1, .35, 'sine', [[1, 1], [2, .25]]); },
    /* коробка возвращается наверх: тот же звук, только вверх и тише */
    dockUp() { const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(330, t); o.frequency.exponentialRampToValueAtTime(820, t + .45);
      env(g, t, .05, .06, .5); o.connect(g).connect(out); o.start(t); o.stop(t + .55);
      noise(t, .45, .06, 'bandpass', 1500, 1); },
    /* пружинящий «джамп» — подарок влетел в коробку */
    jump() { const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
      o.type = 'triangle'; o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(700, t + .1); o.frequency.exponentialRampToValueAtTime(440, t + .2); o.frequency.exponentialRampToValueAtTime(520, t + .28);
      env(g, t, .22, .01, .32); o.connect(g).connect(out); o.start(t); o.stop(t + .36);
      tone(t + .12, hz(91), .07, .9, 'sine', GLASS); }
  };
  window.SFX = {
    play(name, arg) { if (!ctx() || !S[name]) return; try { S[name](arg); } catch (e) {} },
    get on() { return on; },
    set,
    relay: () => set(on)
  };
})();
