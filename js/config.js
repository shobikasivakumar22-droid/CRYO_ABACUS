((root) => {
  'use strict';

  /**
   * Core configuration for CRYO_ABACUS – FROZEN DIMENSION.
   * Logical coordinate space is locked to 16:9 (1280x720).
   */
  const GAME_CONFIG = Object.freeze({
    TITLE: 'CRYO ABACUS',
    SUBTITLE: 'FROZEN DIMENSION',
    VERSION: '2.0.0',
    VIRTUAL_WIDTH: 1280,
    VIRTUAL_HEIGHT: 720,
    TOTAL_LEVELS: 5,
    MAX_DELTA_SECONDS: 0.05,
    FIXED_PHYSICS_STEP: 1 / 120,
    ASSET_PATHS: Object.freeze({
      images: 'assets/images/',
      sounds: 'assets/sounds/',
      sprites: 'assets/sprites/'
    }),
    MENU_BG_FILE: 'frozen_dimension_bg.jpg',
    STORAGE_KEYS: Object.freeze({
      settings: 'cryo_abacus_settings_v1',
      achievements: 'cryo_abacus_achievements_v1',
      progress: 'cryo_abacus_progress_v1'
    }),
    BEAD_COLORS: Object.freeze({
      1: '#72e6ff',
      2: '#68b5ff',
      3: '#b39cff',
      5: '#ffd166'
    }),
    THEME: Object.freeze({
      bgTop: '#040c18',
      bgBottom: '#0a2138',
      gridLine: 'rgba(104, 216, 255, 0.07)',
      accent: '#72e6ff',
      accentSoft: 'rgba(114, 230, 255, 0.24)',
      accentBright: '#ccf7ff',
      warning: '#ffd166',
      danger: '#ff8e9e',
      success: '#79f2be',
      textPrimary: '#eef9ff',
      textMuted: '#9bc5dc',
      panelBg: 'rgba(7, 20, 38, 0.84)',
      panelBorder: 'rgba(120, 232, 255, 0.36)'
    })
  });

  const GAME_STATES = Object.freeze({
    BOOT: 'BOOT',
    MENU: 'MENU',
    LEVEL_SELECT: 'LEVEL_SELECT',
    HOW_TO_PLAY: 'HOW_TO_PLAY',
    ACHIEVEMENTS: 'ACHIEVEMENTS',
    PLAYING: 'PLAYING',
    PAUSED: 'PAUSED',
    LEVEL_COMPLETE: 'LEVEL_COMPLETE',
    GAME_OVER: 'GAME_OVER',
    VICTORY: 'VICTORY',
    EXITED: 'EXITED'
  });

  const HAZARD_STATES = Object.freeze({
    INACTIVE: 'inactive',
    WARNING: 'warning',
    ACTIVE: 'active'
  });

  const exported = Object.freeze({
    GAME_CONFIG,
    GAME_STATES,
    HAZARD_STATES
  });

  root.CryoModules = root.CryoModules || {};
  root.CryoModules.Config = exported;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exported;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
