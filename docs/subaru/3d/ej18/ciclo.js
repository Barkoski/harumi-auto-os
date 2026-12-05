/* Factory bore, stroke and event angles: Subaru 1993 service manual, section 2-3. */
((global) => {
  const fire = [1, 3, 2, 4];
  const throwRadius = 37.5;
  // The 3D rig uses a representative rod length, pending metrology of the installed engine.
  const rodLength = 118;
  const wrap = (value, period) => ((value % period) + period) % period;
  const radians = angle => angle * Math.PI / 180;
  const phases = ['Expansão', 'Escape', 'Admissão', 'Compressão'];

  function valveLift(phase, open, close) {
    const progress = wrap(phase - open, 720) / (close - open);
    return progress >= 1 ? 0 : 5.8 * Math.sin(Math.PI * progress) ** 2;
  }
  function pose(number, side, angle) {
    const local = wrap(angle - fire.indexOf(number) * 180, 720);
    const pinX = side * throwRadius * Math.cos(radians(local));
    const pinY = side * throwRadius * Math.sin(radians(local));
    const smallEnd = pinX + side * Math.sqrt(rodLength ** 2 - pinY ** 2);
    return {
      phase: local, name: phases[Math.floor(local / 180)], pinX, pinY, smallEnd,
      rodAngle: Math.atan2(-side * pinY, side * (smallEnd - pinX)),
      intake: valveLift(local, 359, 599),
      exhaust: valveLift(local, 130, 366)
    };
  }
  global.EJ18Cycle = {fire, pose, radians, wrap};
})(globalThis);
