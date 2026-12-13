/**
 * Audio manager for Snake Quest 2.5D.
 * Loads procedural WAV sound effects & looping BGM tracks.
 */
class SoundManager {
  constructor() {
    this.muted = false;
    this.unlocked = false;
    this.sfx = {};
    this.bgm = {};
    this.currentBgmName = null;

    const sfxNames = [
      "lash",
      "trip",
      "grab",
      "wiggle",
      "escape",
      "portal",
      "net",
      "cage_hit",
      "cage_break",
      "gameover",
    ];
    for (const name of sfxNames) {
      const audio = new Audio(`/static/assets/audio/sfx_${name}.wav`);
      audio.preload = "auto";
      this.sfx[name] = audio;
    }

    const bgmNames = ["adventure", "boss", "victory"];
    for (const name of bgmNames) {
      const audio = new Audio(`/static/assets/audio/bgm_${name}.wav`);
      audio.loop = true;
      audio.preload = "auto";
      audio.volume = name === "victory" ? 0.38 : 0.30;
      this.bgm[name] = audio;
    }
  }

  unlock() {
    if (this.unlocked) return;
    this.unlocked = true;
    if (this.currentBgmName && !this.muted) {
      const track = this.bgm[this.currentBgmName];
      if (track && track.paused) {
        track.play().catch(() => {});
      }
    }
  }

  playSfx(name, volume = 0.65) {
    if (this.muted) return;
    const base = this.sfx[name];
    if (!base) return;
    const clone = base.cloneNode();
    clone.volume = volume;
    clone.play().catch(() => {});
  }

  playBgm(name) {
    if (this.currentBgmName === name) {
      if (!this.muted && this.unlocked) {
        const cur = this.bgm[name];
        if (cur && cur.paused) cur.play().catch(() => {});
      }
      return;
    }
    this.stopBgm();
    this.currentBgmName = name;
    if (this.muted || !this.unlocked) return;
    const track = this.bgm[name];
    if (track) {
      track.currentTime = 0;
      track.play().catch(() => {});
    }
  }

  stopBgm() {
    for (const track of Object.values(this.bgm)) {
      track.pause();
      track.currentTime = 0;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) {
      for (const track of Object.values(this.bgm)) {
        track.pause();
      }
    } else if (this.currentBgmName && this.unlocked) {
      const track = this.bgm[this.currentBgmName];
      if (track) track.play().catch(() => {});
    }
    return this.muted;
  }
}

window.soundManager = new SoundManager();
