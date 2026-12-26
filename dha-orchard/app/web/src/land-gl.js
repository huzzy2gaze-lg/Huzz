// Small helpers for WebGL2 (src/land.js). No library: the live land needs only a few programs, so the page stays light.
export function program(gl, vs, fs) { // both parts compile at the same time in the background; the result is read later, in ready()
  const p = gl.createProgram(), parts = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([t, src]) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); return s; });
  gl.linkProgram(p); const q = { p, set: null };
  q.ready = () => {
    if (q.set) return q;
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error("shader: " + (parts.map((s) => gl.getShaderInfoLog(s)).join(" ") || gl.getProgramInfoLog(p) || "context lost"));
    q.set = {}; parts.forEach((s) => gl.deleteShader(s)); let unit = 0;
    const kind = { [gl.FLOAT]: "1f", [gl.FLOAT_VEC2]: "2fv", [gl.FLOAT_VEC3]: "3fv", [gl.FLOAT_VEC4]: "4fv" }; gl.useProgram(p);
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const u = gl.getActiveUniform(p, i), n = u.name.replace("[0]", ""), at = gl.getUniformLocation(p, u.name);
      if (u.type === gl.SAMPLER_2D) { const k = unit++; gl.uniform1i(at, k); q.set[n] = (t) => { gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, t); }; }
      else if (u.type === gl.FLOAT_MAT4) q.set[n] = (v) => gl.uniformMatrix4fv(at, false, v);
      else if (u.type === gl.FLOAT_MAT3) q.set[n] = (v) => gl.uniformMatrix3fv(at, false, v);
      else { const f = u.size > 1 ? "uniform1fv" : "uniform" + kind[u.type]; q.set[n] = (v) => gl[f](at, v); }
    }
    return q;
  };
  q.use = (values) => { q.ready(); gl.useProgram(p); for (const k in values) if (q.set[k]) q.set[k](values[k]); return q; };
  return q;
}
export function mesh(gl, vertex, index, layout, inst) { // layout: [place, numbers, type, normalized, stride, offset]
  const vao = gl.createVertexArray(), bufs = []; gl.bindVertexArray(vao);
  const fill = (data, list, div) => { const b = gl.createBuffer(); bufs.push(b); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); for (const [at, n, type, norm, stride, off] of list) { gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, n, type, norm, stride, off); if (div) gl.vertexAttribDivisor(at, 1); } };
  if (vertex) fill(vertex, layout); if (inst) fill(inst.data, inst.layout, true);
  if (index) { const b = gl.createBuffer(); bufs.push(b); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW); }
  gl.bindVertexArray(null); return { vao, n: index ? index.length : 0, type: index instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, free() { bufs.forEach((b) => gl.deleteBuffer(b)); gl.deleteVertexArray(vao); } };
}
export function texture(gl, src, { mip = false, wrap = gl.CLAMP_TO_EDGE, soft = 1, alpha = false } = {}) { // src: a picture, or { w, h, format } for an empty one. The first row of a picture is at v = 0
  const t = gl.createTexture(), w = src.w || src.width, h = src.h || src.height; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t);
  const levels = mip ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1; gl.texStorage2D(gl.TEXTURE_2D, levels, src.format || gl.RGBA8, w, h);
  if (!src.w) {
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, alpha); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, src); if (mip) gl.generateMipmap(gl.TEXTURE_2D);
  }
  const near = src.format === gl.DEPTH_COMPONENT24, par = (k, v) => gl.texParameteri(gl.TEXTURE_2D, k, v);
  par(gl.TEXTURE_MIN_FILTER, near ? gl.NEAREST : mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); par(gl.TEXTURE_MAG_FILTER, near ? gl.NEAREST : gl.LINEAR); par(gl.TEXTURE_WRAP_S, wrap); par(gl.TEXTURE_WRAP_T, wrap);
  const x = soft > 1 && gl.getExtension("EXT_texture_filter_anisotropic"); if (x) gl.texParameterf(gl.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(soft, gl.getParameter(x.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  return { t, w, h };
}
// a picture file as a bitmap, decoded away from the main thread where the browser can. limit: longest side; wait: a good moment for the work
export async function picture(url, { signal, priority, limit = 8192, wait } = {}) {
  const r = await fetch(url, { signal, priority }); if (!r.ok || !/^image\//.test(r.headers.get("content-type") || "image/")) throw new Error("no picture " + url);
  const blob = await r.blob(), opt = { premultiplyAlpha: "none", colorSpaceConversion: "none" }; let b; if (wait) await wait();                       // Safari unpacks a picture on the main thread: not while the camera flies
  try { b = await createImageBitmap(blob, opt); } catch { try { b = await createImageBitmap(blob); } catch { b = new Image(); b.src = URL.createObjectURL(blob); await b.decode(); URL.revokeObjectURL(b.src); b.close = () => {}; } }
  const long = Math.max(b.width, b.height);
  if (long > limit) try { const k = limit / long, s = await createImageBitmap(b, { ...opt, resizeWidth: Math.round(b.width * k), resizeHeight: Math.round(b.height * k), resizeQuality: "high" }); if (Math.max(s.width, s.height) <= limit) { b.close(); b = s; } else s.close(); } catch { /* the full picture then */ }
  return b;
}
