/*
 * Draws the turning car at any position between two rendered pictures. A small motion map (made from the exact 3D shape and
 * camera path) says how far every point travels from one picture to the next, so both can be shifted to the position wanted
 * and blended. That makes the motion continuous however slowly someone scrolls.
 */
const VERTEX = "attribute vec2 p;varying vec2 c;void main(){c=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}";
const FRAGMENT = `precision highp float;
varying vec2 c;uniform sampler2D a,b,sa,sb,f;uniform vec2 from,span,tile,grid,cell,reach;uniform float t,fine;
void main(){
  vec2 q=clamp((from+c*span)*tile,vec2(.5),tile-.5);
  vec2 v=(texture2D(f,(cell*tile+q)/(tile*grid)).rg*2.-1.)*reach/span;
  vec2 u=c-v*t,w=c+v*(1.-t);
  vec3 low=mix(texture2D(a,u).rgb,texture2D(b,w).rgb,t);
  if(fine>0.)low=mix(low,mix(texture2D(sa,u).rgb,texture2D(sb,w).rgb,t),fine);
  gl_FragColor=vec4(low,1.);
}`;
export type Area = { x: number[]; y: number[] };
export type Field = { tile: number[]; grid: number[]; reach: number[] };

export function turnPainter(canvas: HTMLCanvasElement, field: Field) {
  const gl = canvas.getContext("webgl", { alpha: false, antialias: false, depth: false, powerPreference: "high-performance" });
  if (!gl) return null;
  const program = gl.createProgram()!;
  for (const [kind, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(kind)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, "p");
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  const at = (name: string) => gl.getUniformLocation(program, name);
  const spot = { from: at("from"), span: at("span"), cell: at("cell"), t: at("t"), fine: at("fine") };
  ["a", "b", "sa", "sb", "f"].forEach((name, unit) => gl.uniform1i(at(name), unit));
  gl.uniform2f(at("tile"), field.tile[0], field.tile[1]);
  gl.uniform2f(at("grid"), field.grid[0], field.grid[1]);
  gl.uniform2f(at("reach"), field.reach[0], field.reach[1]);
  const upload = (bitmap: ImageBitmap) => {
    const texture = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE5);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    /* Four channels, as the bitmap has them: packing them into three makes the browser convert every pixel first. */
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bitmap);
    for (const edge of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, edge, gl.CLAMP_TO_EDGE);
    for (const filter of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, filter, gl.LINEAR);
    bitmap.close();
    return texture;
  };
  return {
    upload,
    drop: (texture: WebGLTexture) => gl.deleteTexture(texture),
    setArea({ x, y }: Area) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(spot.from, x[0], y[0]);
      gl.uniform2f(spot.span, x[1] - x[0], y[1] - y[0]);
    },
    setField(bitmap: ImageBitmap) {
      const texture = upload(bitmap);
      gl.activeTexture(gl.TEXTURE4);
      gl.bindTexture(gl.TEXTURE_2D, texture);
    },
    /* `low` and `high` are the pictures before and after the position, small and (when ready) sharp. `t` is how far it is between them. */
    paint(pair: number, t: number, low: [WebGLTexture, WebGLTexture], high: [WebGLTexture, WebGLTexture] | null, fine: number) {
      [...low, ...(high || low)].forEach((texture, unit) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, texture); });
      gl.uniform2f(spot.cell, pair % field.grid[0], Math.floor(pair / field.grid[0]));
      gl.uniform1f(spot.t, t);
      gl.uniform1f(spot.fine, high ? fine : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  };
}
