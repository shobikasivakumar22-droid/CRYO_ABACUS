'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { CryoAudio, AssetManager } = require('../js/audio.js');
const { GAME_CONFIG } = require('../js/config.js');

test('CryoAudio clamps music and SFX volumes safely', () => {
  const audio = new CryoAudio();
  audio.setMusicVolume(2.5);
  assert.equal(audio.musicVolume, 1);
  audio.setMusicVolume(-0.4);
  assert.equal(audio.musicVolume, 0);
  audio.setMusicVolume(Number.NaN);
  assert.equal(audio.musicVolume, 0.35);

  audio.setSfxVolume(1.8);
  assert.equal(audio.sfxVolume, 1);
  audio.setSfxVolume(-1);
  assert.equal(audio.sfxVolume, 0);
  audio.setSfxVolume(Number.NaN);
  assert.equal(audio.sfxVolume, 0.7);

  audio.setEnabled(false);
  assert.equal(audio.enabled, false);
  audio.playBeadLaunch();
  audio.playBeadCycle(2);
  audio.playHintPing(true);
});

test('AssetManager stores paths and returns null for missing assets', () => {
  const am = new AssetManager(GAME_CONFIG.ASSET_PATHS);
  assert.equal(am.getImage('missing'), null);
  assert.equal(am.getSound('missing'), null);
});
