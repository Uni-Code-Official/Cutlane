import { homography, validQuad, warpCornerPin, type Quad } from "./corner-pin";

const vertex = `attribute vec2 uv;
uniform mat3 warp;
varying vec2 tex;
void main() {
  vec3 point = warp * vec3(uv, 1.0);
  gl_Position = vec4(2.0 * point.x - point.z, point.z - 2.0 * point.y, 0.0, point.z);
  tex = uv;
}`;
const fragment = `precision mediump float;
uniform sampler2D picture;
varying vec2 tex;
void main() { gl_FragColor = texture2D(picture, tex); }`;

function gpuWarp(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: false, antialias: false });
  if (!gl) return;
  const program = gl.createProgram(), vertices = gl.createBuffer(), texture = gl.createTexture();
  if (!program || !vertices || !texture) return;
  for (const [type, input] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type);
    if (!shader) return;
    gl.shaderSource(shader, input);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return;
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);
  const warp = gl.getUniformLocation(program, "warp");
  const position = gl.getAttribLocation(program, "uv");
  gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return {
    draw(context: CanvasRenderingContext2D, matrix: number[]) {
      if (gl.isContextLost()) return false;
      const { width, height } = context.canvas;
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      gl.viewport(0, 0, width, height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      const [a, b, c, d, e, f, g, h] = matrix;
      gl.uniformMatrix3fv(warp, false, [a, d, g, b, e, h, c, f, 1]);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, context.canvas);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (gl.getError() !== gl.NO_ERROR) return false;
      context.clearRect(0, 0, width, height);
      context.drawImage(canvas, 0, 0);
      return true;
    },
    dispose() {
      gl.deleteTexture(texture); gl.deleteBuffer(vertices); gl.deleteProgram(program);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}

export function createCornerPinPainter(allowGpu = true) {
  const gpu = allowGpu ? gpuWarp(document.createElement("canvas")) : undefined;
  return {
    paint(context: CanvasRenderingContext2D, corners: Quad) {
      const matrix = validQuad(corners) && homography(corners);
      if (!matrix) return;
      if (!gpu?.draw(context, matrix)) warpCornerPin(context, corners);
    },
    dispose() { gpu?.dispose(); },
  };
}
