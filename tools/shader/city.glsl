input_vec4 in_zones;
input_vec4 in_extra;
input_texture_2d in_light;
input_texture_2d in_grain;
output_vec4 result;

// Blue hour: a cool dome, paler near the horizon, with the last warmth low on the left.
vec3 skyColor(vec3 d)
{
	float h = clamp(d.y, 0.0, 1.0);
	vec3 c = mix(vec3(0.50, 0.55, 0.66), vec3(0.17, 0.29, 0.52), sqrt(h));
	float west = clamp(0.35 - d.x * 0.75 - d.z * 0.35, 0.0, 1.0);
	c += vec3(0.42, 0.20, 0.07) * west * pow(1.0 - h, 5.0);
	return mix(c, vec3(0.10, 0.10, 0.11), smoothstep(0.0, 0.25, -d.y));
}
// A line thinner than a pixel is drawn one pixel wide and paler instead: the same ink, but it cannot flicker as the head moves.
float joint(float x, float every, float wide, float px)
{
	float f = abs(fract(x / every + 0.5) - 0.5) * every;
	float w = max(wide, px);
	return (1.0 - smoothstep(w * 0.5, w * 1.5, f)) * wide / w;
}

void main()
{
	vec4 c = system.getSurfaceColor();
	vec2 uv = system.getSurfaceUVCoord0();
	vec3 n = normalize(system.getSurfaceNormalObjectSpace());
	vec3 pos = system.getSurfacePositionObjectSpace();
	vec3 toEye = system.getCameraPosition() - system.getSurfacePositionWorldSpace();
	vec3 v = normalize((system.getMatrixWorldInverse() * vec4(toEye, 0.0)).xyz);

	// District power and switch-on order, exactly as the story sets them.
	float zone = floor(uv.x + 0.0005);
	float order = clamp(uv.x - zone, 0.0, 0.95);
	float p = zone < 0.5 ? in_zones.x : zone < 1.5 ? in_zones.y : zone < 2.5 ? in_zones.z : zone < 3.5 ? in_zones.w : zone < 4.5 ? in_extra.x : in_extra.w;
	float front = p * 1.05 - order;
	float lit = smoothstep(0.0, 0.05, front);
	float t = system.getTimeElapsed();

	if (in_extra.z > 0.5)
	{
		// Light pools: soft in the middle, fading into the pavement. extra.y walks the heartbeat through the lamps.
		float wave = (order - in_extra.y * 0.40) * 20.0;
		float beat = 1.0 + step(0.001, in_extra.y) * 0.9 * exp(-wave * wave);
		result = vec4(c.rgb * c.r * 2.4 * lit * max(1.0, p) * beat, 1.0);
	}
	else
	{
		float isWindow = step(0.1, c.a) * step(c.a, 0.6);
		float isLight = step(0.6, c.a);
		float kind = floor(uv.y + 0.001) * (1.0 - isWindow) * (1.0 - isLight);
		float loose = step(31.5, kind);
		kind -= 32.0 * loose;
		float level = step(0.5, n.y);

		// Baked light: r = open sky, g = height of the surface seen from above, b = lamp light (on water: mirrored city light).
		vec2 at = pos.xz + n.xz * 0.36 * (1.0 - level);
		vec2 mapUV = vec2((at.x + 30.5) / 61.0, 1.0 - (at.y + 31.0) / 45.0);
		vec4 map = mix(in_light.sample(mapUV), vec4(0.92, 0.0, 0.0, 1.0), loose);
		float top = map.g * 16.0 - 0.5;
		float covered = smoothstep(0.24, 0.55, top - pos.y) * (1.0 - loose);
		float open = mix(mix(map.r * 0.72, 1.0, smoothstep(0.0, 3.2, pos.y - top)), map.r, max(level, loose));
		open *= mix(1.0, 0.52, covered) * mix(1.0, 0.45, step(n.y, -0.5));

		// One broad cool sky from the upper left, a little bounce from the ground, and no second key.
		vec3 light = mix(vec3(0.17, 0.165, 0.17), vec3(0.47, 0.56, 0.74), 0.5 + 0.5 * n.y) * open;
		light += vec3(0.66, 0.65, 0.66) * max(dot(n, vec3(-0.52, 0.70, 0.49)), 0.0) * open * open;
		light *= mix(vec3(0.66, 0.74, 0.86), vec3(1.0), smoothstep(0.0, 0.9, p));
		// Street and entrance lamps on the walls beside them.
		light += vec3(1.05, 0.60, 0.27) * map.b * 0.40 * min(p, 1.15) * (1.0 - level) * exp(-max(pos.y - 0.8, 0.0) * 1.1);
		vec3 toMast = pos - vec3(-8.5, 12.0, -11.5);
		light += vec3(0.75, 0.88, 1.0) * in_extra.y * exp(-dot(toMast, toMast) * 0.012);

		float facing = clamp(dot(n, v), 0.02, 1.0);
		float graze = pow(1.0 - facing, 5.0);
		// Reads inside a branch give their own mip level. Without it the GPU works out every branch for every pixel (17 fps close up, not 25).
		float mip = log2(length(toEye) * 0.42 / max(facing, 0.25));
		float px = length(toEye) * 0.00036 * inversesqrt(facing); // three quarters of a pixel, in cm on the model
		vec3 bounce = reflect(-v, n);
		vec3 along = vec3(abs(n.z), 0.0, abs(n.x));
		vec2 q = mix(vec2(dot(pos, along), pos.y), pos.xz, level);
		vec4 grain = in_grain.sample(q * 0.17);
		vec3 albedo = c.rgb * c.rgb;
		albedo = max(mix(vec3(dot(albedo, vec3(0.3, 0.6, 0.1))), albedo, kind > 4.5 && kind < 8.5 ? 1.0 : 1.32), vec3(0.0)); // bright additive optics wash colour out
		vec3 color;

		if (isWindow > 0.5)
		{
			// Rooms behind glass, traced per pixel. rg = bays along the facade and height in the storey, b = how many are occupied.
			float shape = (c.a - 0.2) * 10.0;
			float seed = uv.y * 91.0 + zone * 13.0;
			float span = 1.0 + floor(system.getRandomFloat(vec2(seed, 3.7)) * 2.6);
			float room = floor(c.r / span);
			vec4 h = system.getRandomVec4(vec2(room * 17.3 + 5.0, seed * 7.7 + 1.0));
			float bay = floor(c.r);
			float hb = system.getRandomFloat(vec2(bay * 11.9 + 2.0, seed * 5.3 + 9.0));
			float on = step(h.x, c.b) * smoothstep(0.0, 0.05, front - (h.z - 0.5) * 0.07);
			vec3 ray = vec3(-dot(v, along), -v.y, max(dot(v, n), 0.05));
			vec3 box = vec3(span * shape, 1.0, 1.25);
			vec3 start = vec3(fract(c.r / span) * box.x, c.g, 0.0);
			vec3 far3 = (step(vec3(0.0), ray) * box - start) / (ray + vec3(0.0001) * (step(vec3(0.0), ray) * 2.0 - 1.0));
			float reach = min(far3.x, min(far3.y, far3.z));
			vec3 hit = start + ray * reach;
			float back = step(far3.z, reach + 0.0001);
			float floorHit = (1.0 - back) * step(far3.y, reach + 0.0001) * step(ray.y, 0.0);
			vec3 lamp = hit - vec3(box.x * 0.5, 1.0, 0.55);
			float glow = 0.34 + 0.95 * exp(-dot(lamp, lamp) * 1.1);
			float shelf = step(hit.y, 0.22 + 0.36 * system.getRandomFloat(vec2(floor(hit.x * 2.6) + 3.0, seed * 3.1 + room))) * back;
			float tone = mix(mix(0.80, 0.95, back), 0.46, floorHit) * mix(1.0, 0.42, shelf);
			vec3 hue = mix(vec3(1.0, 0.43, 0.10), vec3(1.0, 0.64, 0.30), h.y);
			vec3 inside = hue * glow * tone * (0.95 + 1.25 * h.w);
			// Some blinds are down, each to its own height.
			float drop = 1.0 - (0.18 + 0.55 * fract(hb * 7.0));
			float blind = step(hb, 0.36) * smoothstep(drop - 0.02, drop + 0.02, c.g);
			inside = mix(inside, hue * (0.42 + 0.26 * h.w) * (0.86 + 0.14 * sin(c.g * 75.0) * (1.0 - smoothstep(0.012, 0.030, px))), blind);
			vec3 dim = vec3(0.040, 0.054, 0.078) * (0.7 + 0.6 * hb) + vec3(0.05, 0.055, 0.06) * blind;
			inside = mix(dim, inside * (1.0 + 0.4 * lit * (1.0 - smoothstep(0.05, 0.2, front))) * max(1.0, p), on);
			// Each pane hangs a hair out of true, so the sky breaks from one to the next.
			vec3 tilt = bounce + along * (hb - 0.5) * 0.10 + vec3(0.0, (fract(hb * 5.0) - 0.5) * 0.12, 0.0);
			float shine = 0.24 + 0.76 * graze;
			color = inside * (1.0 - shine) + skyColor(normalize(tilt)) * shine * mix(0.45, 1.0, open);
			color *= 1.0 - 0.45 * smoothstep(0.70, 0.88, c.g); // under the lintel
			float f = fract(c.r);
			float bar = max(1.0, px / 0.024), post = max(1.0, px / 0.0275);
			float frame = max((1.0 - smoothstep(0.018 * bar, 0.030 * bar, abs(f - 0.5) * shape)) / bar, (1.0 - smoothstep(0.02 * post, 0.035 * post, min(f, 1.0 - f) * shape)) / post);
			color = mix(color, vec3(0.075, 0.08, 0.085) * light + inside * 0.05, frame * 0.9);
		}
		else if (isLight > 0.5)
		{
			float keep = step(c.a, 0.9);
			vec3 off = mix(vec3(0.10, 0.11, 0.12) * (light + 0.1), albedo * 0.45, keep);
			color = mix(off, albedo * 1.35 * max(1.0, p), lit);
		}
		else if (kind > 5.5 && kind < 6.5)
		{
			// River: dark water, a broken sky, and the lamps and windows of the far bank drawn out toward the viewer.
			vec4 w1 = in_grain.sampleLod(pos.xz * vec2(0.10, 0.22) + vec2(t * 0.006, t * 0.004), max(mip - 2.6, 0.0));
			vec4 w2 = in_grain.sampleLod(pos.xz * vec2(0.31, 0.62) - vec2(t * 0.009, t * 0.003), max(mip - 1.2, 0.0));
			vec2 slope = (w1.gb - 0.5) * 0.55 + (w2.gb - 0.5) * 0.45;
			vec3 wn = normalize(vec3(slope.x * 0.30, 1.0, slope.y * 0.55));
			float wg = 0.03 + 0.97 * pow(1.0 - clamp(dot(wn, v), 0.0, 1.0), 4.0);
			vec4 mirror = in_light.sampleLod(mapUV + slope * vec2(0.010, 0.030), 0.0);
			color = vec3(0.018, 0.052, 0.062) * (0.6 + 0.8 * open) + skyColor(reflect(-v, wn)) * wg * 0.75 * (0.35 + 0.65 * open);
			color += vec3(1.0, 0.56, 0.24) * mirror.b * (0.35 + 1.1 * smoothstep(0.38, 0.66, w2.g)) * min(p, 1.15) * 0.75;
		}
		else
		{
			float stain = grain.g - 0.5;
			float fine = grain.r - 0.5;
			float shine = 0.0;
			if (kind < 0.5) albedo *= 1.0 + 0.30 * stain + 0.10 * fine;
			else if (kind < 1.5) { albedo *= 1.0 + 0.34 * stain + 0.12 * fine; albedo *= 1.0 - 0.22 * max(joint(q.x, 1.15, 0.022, px), joint(q.y, 0.92, 0.022, px)); shine = 0.03; }
			else if (kind < 2.5) { albedo *= 0.35; shine = 0.16; }
			else if (kind < 3.5) { albedo *= 0.62 + 0.15 * stain; shine = 0.24; }
			else if (kind < 4.5)
			{
				float patchy = smoothstep(0.56, 0.60, in_grain.sampleLod(q * 0.045, max(mip - 4.5, 0.0)).b);
				albedo *= (1.0 + 0.30 * stain + 0.42 * fine) * mix(1.0, 0.80, patchy);
				shine = 0.05;
			}
			else if (kind < 5.5) { albedo *= 0.95 + 1.1 * in_grain.sampleLod(vec2(pos.x + pos.y * 0.6, pos.z - pos.y * 0.8) * 0.55, max(mip - 0.9, 0.0)).b; light += vec3(0.16, 0.20, 0.08); }
			else if (kind < 7.5) { vec2 slab = floor(q / 0.46); albedo *= (1.0 + 0.22 * stain + 0.10 * fine) * (0.93 + 0.14 * system.getRandomFloat(slab + 40.0)); albedo *= 1.0 - 0.20 * max(joint(q.x, 0.46, 0.018, px), joint(q.y, 0.46, 0.018, px)); }
			else if (kind < 8.5) { albedo *= 0.62 + 0.80 * grain.g; albedo = mix(albedo, vec3(0.27, 0.21, 0.13), smoothstep(0.58, 0.74, grain.b) * 0.65); albedo *= 1.0 + 0.5 * fine; }
			else if (kind < 9.5) { albedo *= 1.0 + 0.60 * stain + 0.18 * fine; albedo *= 1.0 - 0.16 * joint(q.x, 1.3, 0.03, px); }
			else if (kind < 10.5) { float cell = max(joint(q.x, 0.25, 0.012, px), joint(q.y, 0.25, 0.012, px)); albedo = mix(albedo * 0.7, vec3(0.16, 0.17, 0.19), cell * 0.5); shine = 0.15; }
			else { albedo *= (1.0 + 0.40 * stain) * (0.80 + 0.32 * smoothstep(0.15, 0.6, abs(fract(q.x / 0.17) - 0.5) * 2.0)); shine = 0.05; }
			color = albedo * light;
			if (shine > 0.0) color += skyColor(bounce) * (shine + (1.0 - shine) * graze * 0.5) * open * (kind > 2.5 && kind < 3.5 ? albedo * 2.2 + 0.05 : vec3(1.0));
		}
		// Filmic curve, then display gamma. Warm highlights roll off instead of clipping.
		vec3 x = color * (isWindow > 0.5 ? 1.24 : 1.02);
		x = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14);
		result = vec4(sqrt(clamp(x, 0.0, 1.0)), 1.0);
	}
}
