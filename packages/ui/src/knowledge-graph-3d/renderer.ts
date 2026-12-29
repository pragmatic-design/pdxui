import type { createCamera } from './space';

const header = `#version 300 es
precision highp float;
uniform mat4 matrix;
uniform vec3 target;
uniform vec2 halfSize;
layout(location=0) in vec4 a;
layout(location=1) in vec4 b;
layout(location=2) in vec4 style;
out vec2 pos;
flat out vec4 paint;
vec2 corner() {
    return vec2(gl_VertexID & 1, gl_VertexID >> 1);
}
`;

const nodeVertex = header + `
flat out float shape;
void main() {
    vec4 clip = matrix * vec4(a.xyz - target, 1.);
    pos = corner() * 2. - 1.;
    shape = b.x;
    gl_Position = clip;
    gl_Position.xy += pos * a.w * 1.65 * clip.w / halfSize;
    paint = style;
}`;

// Points keep a full hit area and selection outline. Stars fold all five tips into a half-sector.
const nodeFragment = `#version 300 es
precision highp float;
in vec2 pos;
flat in vec4 paint;
flat in float shape;
out vec4 color;
void main() {
    vec2 p = pos * 1.65;
    vec2 d = abs(p);
    float r = shape == 1. ? d.x + d.y : shape == 2. ? max(d.x, d.y) : length(p);
    float outline = r;
    if (shape == 3. || shape == 5.) r *= 2.4;
    if (shape == 4.) {
        vec2 q = vec2(d.x, p.y);
        vec2 a = vec2(-.309017, -.951057);
        q -= 2. * max(dot(q, a), 0.) * a;
        vec2 b = vec2(.809017, -.587785);
        q -= 2. * max(dot(q, b), 0.) * b;
        r = q.y + 2.05 * abs(q.x);
    }
    float aa = max(fwidth(r), .01);
    float shell = 1. - smoothstep(.96 - aa, .96 + aa, r);
    float ring = 1. - smoothstep(.065, .065 + max(fwidth(outline), .01), abs(outline - 1.32));
    float glow = (1. - smoothstep(.65, 1.65, r)) * .42;
    vec3 n = vec3(p, sqrt(max(0., 1. - dot(p,p))));
    float light = clamp(dot(n, vec3(-.44, .62, .65)), 0., 1.);
    vec3 tint = paint.rgb * (.62 + .5 * light) + vec3(.38 * pow(light, 14.));
    if (shape >= 3.) tint = paint.rgb;
    if (shape == 5.) {
        glow = (1. - smoothstep(.12, 1.65, outline)) * .78;
        tint = mix(paint.rgb, vec3(1.), 1. - smoothstep(.0, .45, outline));
    }
    float emphasis = step(1., paint.a);
    float alpha = max(shell, max(ring * emphasis, glow));
    if (alpha < .01) discard;
    color = vec4(mix(tint, vec3(1.), ring * emphasis), alpha * min(1., paint.a + .18));
}`;

// A screen-space strip makes the line width, dashes and arrowheads independent of device zoom.
const linkVertex = header + `
flat out float span;
void main() {
    vec4 start = matrix * vec4(a.xyz - target, 1.);
    vec4 end = matrix * vec4(b.xyz - target, 1.);
    vec2 p = start.xy / start.w * halfSize;
    vec2 v = end.xy / end.w * halfSize - p;
    float size = max(.001, length(v));
    vec2 unit = v / size;
    span = size - a.w - b.w;
    pos = vec2(corner().x * max(0., span), (corner().y * 2. - 1.) * 6.);
    vec2 point = p + unit * (a.w + pos.x) + vec2(-unit.y, unit.x) * pos.y;
    gl_Position = vec4(point / halfSize, 0., 1.);
    paint = style;
}`;

const linkFragment = `#version 300 es
precision highp float;
in vec2 pos;
flat in vec4 paint;
flat in float span;
out vec4 color;
void main() {
    if (span <= 0.) discard;
    float d = span - pos.x;
    float strength = abs(paint.a);
    bool directed = strength <= 1.;
    if (!directed) strength -= 1.;
    float width = strength > .85 ? 1.35 : .65;
    bool dashed = paint.a < 0.;
    float head = strength > .85 ? 9. : 7.;
    bool arrow = directed && span > head * 1.6 && d < head;
    if (dashed && !arrow && mod(pos.x, 10.) > 5.5) discard;
    float line = arrow ? d * .48 : width;
    float alpha = 1. - smoothstep(line - .45, line + .45, abs(pos.y));
    color = vec4(paint.rgb, alpha * strength);
}`;

export function createSpaceRenderer(canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: true, preserveDrawingBuffer: false });
    if (!gl) throw new Error('knowledge.webgl');
    const cleanup: (() => void)[] = [];
    function release() {
        for (const free of cleanup.splice(0)) free();
        if (!gl!.isContextLost()) gl!.getExtension('WEBGL_lose_context')?.loseContext();
    }
    function layer(context: WebGL2RenderingContext, vertex: string, fragment: string) {
        const g = context;
        const program = g.createProgram();
        if (!program) throw new Error('knowledge.program');
        cleanup.push(() => g.deleteProgram(program));
        for (const [type, source] of [[g.VERTEX_SHADER, vertex], [g.FRAGMENT_SHADER, fragment]] as const) {
            const shader = g.createShader(type);
            if (!shader) throw new Error('knowledge.shader');
            g.shaderSource(shader, source);
            g.compileShader(shader);
            g.attachShader(program, shader);
            g.deleteShader(shader);
        }
        g.linkProgram(program);
        if (!g.getProgramParameter(program, g.LINK_STATUS)) {
            throw new Error(g.getProgramInfoLog(program) || 'knowledge.link');
        }
        const vao = g.createVertexArray();
        const buffer = g.createBuffer();
        cleanup.push(() => { g.deleteVertexArray(vao); g.deleteBuffer(buffer); });
        if (!vao || !buffer) throw new Error('knowledge.buffer');
        g.bindVertexArray(vao);
        g.bindBuffer(g.ARRAY_BUFFER, buffer);
        for (let i = 0; i < 3; i++) {
            g.enableVertexAttribArray(i);
            g.vertexAttribPointer(i, 4, g.FLOAT, false, 48, i * 16);
            g.vertexAttribDivisor(i, 1);
        }
        const matrix = g.getUniformLocation(program, 'matrix');
        const halfSize = g.getUniformLocation(program, 'halfSize');
        const target = g.getUniformLocation(program, 'target');
        let data = new Float32Array(0);
        let count = 0;
        return {
            begin(length: number) {
                count = length;
                if (data.length < length * 12 || data.length > length * 24) {
                    data = new Float32Array(length * 12);
                    g.bindBuffer(g.ARRAY_BUFFER, buffer);
                    g.bufferData(g.ARRAY_BUFFER, data.byteLength, g.DYNAMIC_DRAW);
                }
                return data;
            },
            upload() {
                if (!count) return;
                g.bindBuffer(g.ARRAY_BUFFER, buffer);
                g.bufferSubData(g.ARRAY_BUFFER, 0, data, 0, count * 12);
            },
            draw(camera: ReturnType<typeof createCamera>, width: number, height: number) {
                if (!count) return;
                g.useProgram(program);
                g.bindVertexArray(vao);
                g.uniformMatrix4fv(matrix, false, camera.matrix);
                g.uniform2f(halfSize, width / 2, height / 2);
                const { x, y, z } = camera.target;
                g.uniform3f(target, x, y, z);
                g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, count);
            },
        };
    }
    try {
        const nodes = layer(gl, nodeVertex, nodeFragment);
        const links = layer(gl, linkVertex, linkFragment);
        gl.enable(gl.BLEND);
        gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        return {
            nodes, links, release,
            draw(camera: ReturnType<typeof createCamera>, width: number, height: number) {
                gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
                gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
                gl.disable(gl.DEPTH_TEST);
                links.draw(camera, width, height);
                gl.enable(gl.DEPTH_TEST);
                nodes.draw(camera, width, height);
            },
        };
    } catch (error) {
        release();
        throw error;
    }
}
