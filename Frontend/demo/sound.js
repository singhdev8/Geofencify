// A short ringtone made in the browser, so there is no sound file to load.
let audio;
let timer;

function ringOnce() {
  [0, 0.16, 0.32, 0.48].forEach((delay, i) => {
    const start = audio.currentTime + delay;
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    tone.type = "triangle";
    tone.frequency.value = i % 2 ? 988 : 784;
    volume.gain.setValueAtTime(0.0001, start);
    volume.gain.exponentialRampToValueAtTime(0.14, start + 0.02);
    volume.gain.exponentialRampToValueAtTime(0.0001, start + 0.15);
    tone.connect(volume).connect(audio.destination);
    tone.start(start);
    tone.stop(start + 0.16);
  });
}

export const ringtone = {
  start() {
    audio ??= new AudioContext();
    audio.resume();
    clearInterval(timer);
    ringOnce();
    timer = setInterval(ringOnce, 1300);
  },
  stop() {
    clearInterval(timer);
    timer = undefined;
    audio?.suspend();
  },
};
