export class Overlay {
  draw(ctx, game) {
    const width = game.camera.viewportWidth;
    const height = game.camera.viewportHeight;
    ctx.save?.();
    ctx.fillStyle = 'rgba(20, 26, 29, 0.78)';
    ctx.fillRect(10, 10, 216, 47);
    ctx.fillStyle = '#f2e8c9';
    ctx.font = '12px monospace';
    ctx.textBaseline = 'top';
    ctx.fillText(game.map.region.name, 18, 17);
    ctx.fillStyle = '#d0d6b3';
    ctx.fillText(`Gathered ${game.exploration.gathered} · Seen ${game.seenCount}`, 18, 34);

    if (game.message) {
      ctx.fillStyle = 'rgba(18, 22, 27, 0.88)';
      ctx.fillRect(10, height - 52, Math.max(220, width - 20), 42);
      ctx.fillStyle = '#fff0c4';
      ctx.fillText(game.message, 19, height - 38, Math.max(180, width - 40));
    } else {
      const prompt = game.getPrompt();
      if (prompt) {
        ctx.fillStyle = 'rgba(18, 22, 27, 0.75)';
        ctx.fillRect(width / 2 - 120, height - 30, 240, 22);
        ctx.fillStyle = '#fff0c4';
        ctx.textAlign = 'center';
        ctx.fillText(prompt, width / 2, height - 25);
        ctx.textAlign = 'start';
      }
    }
    ctx.restore?.();
  }
}
