/**
 * Audio manager for Snake Quest 2.5D.
 * Loads procedural WAV sound effects & looping BGM tracks.
 */
class SoundManager {
  constructor() {
    this.musicMuted = false;
    this.sfxMuted = false;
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
      const audio = new Audio(`static/assets/audio/sfx_${name}.wav`);
      audio.preload = "auto";
      this.sfx[name] = audio;
    }

    const bgmNames = ["adventure", "boss", "victory"];
    for (const name of bgmNames) {
      const audio = new Audio(`static/assets/audio/bgm_${name}.wav`);
      audio.loop = true;
      audio.preload = "auto";
      audio.volume = name === "victory" ? 0.38 : 0.30;
      this.bgm[name] = audio;
    }
  }

  unlock() {
    if (this.unlocked) return;
    this.unlocked = true;
    if (this.currentBgmName && !this.musicMuted) {
      const track = this.bgm[this.currentBgmName];
      if (track && track.paused) {
        track.play().catch(() => {});
      }
    }
  }

  playSfx(name, volume = 0.65) {
    if (this.sfxMuted) return;
    const base = this.sfx[name];
    if (!base) return;
    const clone = base.cloneNode();
    clone.volume = volume;
    clone.play().catch(() => {});
  }

  playBgm(name) {
    if (this.currentBgmName === name) {
      if (!this.musicMuted && this.unlocked) {
        const cur = this.bgm[name];
        if (cur && cur.paused) cur.play().catch(() => {});
      }
      return;
    }
    this.stopBgm();
    this.currentBgmName = name;
    if (this.musicMuted || !this.unlocked) return;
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

  pauseBgm() {
    for (const track of Object.values(this.bgm)) {
      if (!track.paused) track.pause();
    }
  }

  resumeBgm() {
    if (this.musicMuted || !this.unlocked || !this.currentBgmName) return;
    const track = this.bgm[this.currentBgmName];
    if (track && track.paused) track.play().catch(() => {});
  }

  toggleMusic() {
    this.musicMuted = !this.musicMuted;
    if (this.musicMuted) {
      this.pauseBgm();
    } else {
      this.resumeBgm();
    }
    return this.musicMuted;
  }

  toggleSfx() {
    this.sfxMuted = !this.sfxMuted;
    return this.sfxMuted;
  }
}

window.soundManager = new SoundManager();
