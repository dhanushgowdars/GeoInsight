/**
 * How much the map should ask of this device: `full`, `light` or `none` (no WebGL).
 * ?graphics=full, light or none overrides the check, so each version can be tried on any machine.
 */
export const GRAPHICS = (() => {
  const asked = new URLSearchParams(location.search).get('graphics');
  if (['full', 'light', 'none'].includes(asked)) return asked;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return 'none';
    const name = gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /swiftshader|llvmpipe|software|basic render/i.test(name) || navigator.deviceMemory <= 2 ? 'light' : 'full';
  } catch {
    return 'light';
  }
})();
