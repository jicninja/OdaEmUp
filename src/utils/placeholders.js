export function makePlaceholderTexture(scene, key, width, height, color) {
  if (scene.textures.exists(key)) return;
  const texture = scene.textures.createCanvas(key, width, height);
  const ctx = texture.getContext();
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, width, height);
  texture.refresh();
}

export function makeAllPlayerPlaceholders(scene) {
  makePlaceholderTexture(scene, 'player_placeholder_idle', 64, 128, '#2e6fb5');
  makePlaceholderTexture(scene, 'player_placeholder_walk', 64, 128, '#2e6fb5');
  makePlaceholderTexture(scene, 'player_placeholder_attack', 96, 96, '#9fe1f5');
  makePlaceholderTexture(scene, 'player_placeholder_hurt', 64, 128, '#ff4b6e');
  makePlaceholderTexture(scene, 'player_placeholder_death', 64, 128, '#4a4a66');
}

export function makeAllEnemyPlaceholders(scene) {
  makePlaceholderTexture(scene, 'enemy_dummy', 64, 128, '#e04b3a');
}
