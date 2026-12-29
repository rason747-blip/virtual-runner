#include "engine.h"
#include <math.h>
#include <stdatomic.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>
#define MINIMP3_IMPLEMENTATION
#define MINIMP3_NO_STDIO
#include "minimp3_ex.h"
#define B 128          // 한 번에 계산하는 길이
#define MAXTAP 512
#define PI 3.14159265358979f
typedef struct { float b0, b1, b2, a1, a2, x1, x2, y1, y2; } Biquad;
typedef struct { const float *buf; int n; double pos; float rate, gain; int wait; int kind; int in; float cut; } Shot; // 발소리와 숨소리 한 번
typedef struct { int age, foot; float f0, gain, end, len; } Thump;                                               // 발이 닿는 낮은 울림
typedef struct { _Atomic int state; float *buf; int n, pos, wait, hey; } Word;                          // 0 빈칸 1 재생 2 그만 3 끝남
typedef struct { float hist[2 * MAXTAP]; int at; float cur[2][MAXTAP]; int fresh; } Pan;

#define WET 8192
// 자리마다 왼발, 오른발(feet 칸씩), 머리(head 칸)에서 두 귀까지의 울림. wet 은 옅은 바깥 울림의 [귀][시각, 크기]
typedef struct { int points, feet, head, n; float step; int *at; float *amp, *ir; } Table;
static _Atomic(Table *) table;
static mp3dec_ex_t dec[FA_SLOTS]; static int ready[FA_SLOTS];
static float *sfx; static int sfxN;
static struct { int at, n; } spot[FA_CLOTH + 1][32]; static _Atomic int count[FA_CLOTH + 1];
static _Atomic float gGap = 3, gHeard = 3, gCad = 180, gEffort = 0, gWarm, gCalm, gPass, gHunt, gWin; static _Atomic float gLevel = 1, gFar; static _Atomic int gOther; static _Atomic int gOn, gQuiet, gFirm, gOne, gMale;
static Shot shots[24]; static Thump thumps[6]; static Word words[12];
static Biquad wind; static float gust, windHz = 400; static Biquad low[2], deep[2], dull[2], tone, hp, lp, thin, edge, air; static float far, late[16384]; static int lateAt; static Pan foot[2], head, headV; static Biquad toneV; static float vgap = 3, toneDbV, leanV, hey; static float send[WET]; static int sendAt; static float wetF, wetH;
static float gap = 3, near = 3, bus, duck = 1, breath, cloth, talk = 1.15f, lean, headLean, dullDb, toneDb, deepDb, sway, lowHz = 12000;
static double next = .1 * FA_RATE; static int step, lastSteps[8] = { -1, -1, -1, -1, -1, -1, -1, -1 }, stepAt, puff, out = 1, hard; static uint32_t seed = 2463534242u;
static float bob = 1; static int bobAge = 1 << 20, spoke; static float outL[B], outR[B]; static int left = 0;

static float rnd(void) { seed ^= seed << 13; seed ^= seed >> 17; seed ^= seed << 5; return (seed >> 8) / 16777216.f; }
static float clampf(float v, float a, float b) { return v < a ? a : v > b ? b : v; }
static float dB(float x) { return x ? 20 * log10f(x) : -1000; }
static float undB(float d) { return powf(10, .05f * d); }

int fa_init(const void *p, size_t bytes) {
  int32_t h[6]; float g[2]; if (bytes < 32) return 0; memcpy(h, p, 24); memcpy(g, (const char *)p + 24, 8); size_t P = h[1], F = h[2], T = h[3], n = h[4], N = P * (4 * F + 2 * T);
  if (h[0] != 0x32524145 || h[1] < 2 || h[1] > 999 || h[2] < 1 || h[2] > MAXTAP || h[3] < 1 || h[3] > MAXTAP || h[4] < 0 || h[4] > 999 || bytes != 32 + 8 * n + 2 * N) return 0;
  Table *t = malloc(sizeof *t); if (!t) return 0; *t = (Table){ h[1], h[2], h[3], h[4], g[0], malloc((2 * n + 1) * sizeof(int)), malloc((2 * n + 1) * sizeof(float)), malloc(N * sizeof(float)) }; if (!t->at || !t->amp || !t->ir) return 0;
  const int16_t *s = (const int16_t *)((const char *)p + 32); for (size_t i = 0; i < 2 * n; i++) { t->at[i] = s[2 * i] < WET - 2 * B ? s[2 * i] : WET - 2 * B; t->amp[i] = s[2 * i + 1] / 32767.f; }
  s += 4 * n; for (size_t i = 0; i < N; i++) t->ir[i] = s[i] * g[1];
  static Table *old; Table *was = atomic_exchange(&table, t); if (old) { free(old->at); free(old->amp); free(old->ir); free(old); } old = was; return 1; // 방금까지 쓰던 표는 다음에 바꿀 때 지운다
}
// mp3 조각을 풀어 44.1 kHz 로 바꾼다
static float *cut(int slot, double at, double len, int *n) {
  mp3dec_ex_t *d = &dec[slot]; int hz = d->info.hz; if (!ready[slot] || hz <= 0 || d->info.channels != 1) return NULL;
  const int W = 12; int from = (int)floor(at * hz) - W, need = (int)ceil(len * hz) + 2 * W + 2, skip = from < 0 ? -from : 0;
  float *in = calloc(need, sizeof *in); mp3d_sample_t *pcm = malloc(sizeof *pcm * need); if (!in || !pcm) { free(in); free(pcm); return NULL; }
  if (mp3dec_ex_seek(d, from + skip)) { free(in); free(pcm); return NULL; }
  size_t got = mp3dec_ex_read(d, pcm, need - skip); for (size_t i = 0; i < got; i++) in[i + skip] = pcm[i] / 32768.f; free(pcm);
  *n = (int)(len * FA_RATE); float *o = malloc(sizeof *o * (*n + 1)); if (!o) { free(in); return NULL; }
  for (int i = 0; i < *n; i++) {
    double x = at * hz - from + (double)i * hz / FA_RATE; int c = (int)floor(x); float v = 0, w = 0;
    for (int k = c - W + 1; k <= c + W; k++) { if (k < 0 || k >= need) continue; double t = x - k; float s = fabs(t) < 1e-6 ? 1 : (float)(sin(M_PI * t) / (M_PI * t)) * (.5f + .5f * cosf(PI * (float)t / W)); v += in[k] * s; w += s; }
    o[i] = w ? v / w : 0;
  }
  o[*n] = 0; free(in); return o;
}
int fa_load(int slot, const void *mp3, size_t bytes) {
  if (ready[slot]) { mp3dec_ex_close(&dec[slot]); ready[slot] = 0; }
  if (mp3dec_ex_open_buf(&dec[slot], mp3, bytes, MP3D_SEEK_TO_SAMPLE)) return 0;
  ready[slot] = 1; if (slot == FA_SFX && !sfx) sfx = cut(slot, 0, (double)dec[slot].samples / dec[slot].info.hz, &sfxN);
  return slot != FA_SFX || sfx != NULL;
}
void fa_sound(int kind, int i, float at, float len) { // kind + 3 은 남성 숨소리
  if (i >= 32) return; int a = (int)(at * FA_RATE), n = (int)(len * FA_RATE); if (a + n > sfxN) n = sfxN - a; if (n < 1) return;
  spot[kind][i].at = a; spot[kind][i].n = n; if (atomic_load(&count[kind]) < i + 1) atomic_store(&count[kind], i + 1);
}
void fa_set(float g, float cad, float effort, int on, int quiet, int firm, int one, int male, float heard, float warm, float calm, float pass, float hunt, float win) {
  gWarm = clampf(warm, 0, 1); gCalm = clampf(calm, 0, 1); gPass = clampf(pass, 0, 1); gHunt = clampf(hunt, 0, 1); gWin = clampf(win, 0, 1);
  gGap = clampf(g, -400, 400); gHeard = clampf(heard, 0, 400); gCad = cad; gEffort = effort; gQuiet = quiet; gFirm = firm; gOne = one; gMale = male; gOn = on;
}
void fa_next(float level, float far, int other) { gFar = clampf(far, -400, 400); gLevel = clampf(level, 0, 1); gOther = other; }
int fa_say(int slot, float at, float len, float delay) {
  for (int i = 0; i < 12; i++) if (atomic_load(&words[i].state) == 0) { Word *w = &words[i];
    w->buf = cut(slot, at, len, &w->n); if (!w->buf) return 0; w->pos = 0; w->hey = slot == FA_NEXT; w->wait = (int)(delay * FA_RATE); atomic_store_explicit(&w->state, 1, memory_order_release); return 1; }
  return 0;
}
void fa_hush(void) { for (int i = 0; i < 12; i++) { int one = 1; atomic_compare_exchange_strong(&words[i].state, &one, 2); } }
int fa_talking(void) {
  int t = 0; for (int i = 0; i < 12; i++) { int s = atomic_load_explicit(&words[i].state, memory_order_acquire); if (s == 3) { free(words[i].buf); words[i].buf = NULL; atomic_store(&words[i].state, 0); } else if (s == 1) t = 1; } return t;
}

static void lowpass(Biquad *q, float hz) { // Web Audio 와 같은 식, Q = 1 dB
  float w = 2 * PI * hz / FA_RATE, a = sinf(w) / 2 * powf(10, -1 / 20.f), c = cosf(w), n = 1 / (1 + a);
  q->b0 = q->b2 = (1 - c) / 2 * n; q->b1 = (1 - c) * n; q->a1 = -2 * c * n; q->a2 = (1 - a) * n;
}
static void highpass(Biquad *q, float hz) {
  float w = 2 * PI * hz / FA_RATE, a = sinf(w) / 2 * powf(10, -1 / 20.f), c = cosf(w), n = 1 / (1 + a);
  q->b0 = q->b2 = (1 + c) / 2 * n; q->b1 = -(1 + c) * n; q->a1 = -2 * c * n; q->a2 = (1 - a) * n;
}
static void bandpass(Biquad *q, float hz, float Q) {
  float w = 2 * PI * hz / FA_RATE, a = sinf(w) / (2 * Q), n = 1 / (1 + a); q->b0 = a * n; q->b1 = 0; q->b2 = -a * n; q->a1 = -2 * cosf(w) * n; q->a2 = (1 - a) * n;
}
static void peak(Biquad *q, float hz, float Q, float db) {
  float A = powf(10, db / 40), w = 2 * PI * hz / FA_RATE, a = sinf(w) / (2 * Q), c = cosf(w), n = 1 / (1 + a / A);
  q->b0 = (1 + a * A) * n; q->b1 = q->a1 = -2 * c * n; q->b2 = (1 - a * A) * n; q->a2 = (1 - a / A) * n;
}
static void shelf(Biquad *q, float hz, float db) {
  float A = powf(10, db / 40), w = 2 * PI * hz / FA_RATE, c = cosf(w), s = sinf(w) * sqrtf(2 * A), n = 1 / ((A + 1) - (A - 1) * c + s); // 2·alpha·√A, S = 1
  q->b0 = A * ((A + 1) + (A - 1) * c + s) * n; q->b1 = -2 * A * ((A - 1) + (A + 1) * c) * n; q->b2 = A * ((A + 1) + (A - 1) * c - s) * n;
  q->a1 = 2 * ((A - 1) - (A + 1) * c) * n; q->a2 = ((A + 1) - (A - 1) * c - s) * n;
}
static void lowshelf(Biquad *q, float hz, float db) {
  float A = powf(10, db / 40), w = 2 * PI * hz / FA_RATE, c = cosf(w), s = sinf(w) * sqrtf(2 * A), n = 1 / ((A + 1) + (A - 1) * c + s);
  q->b0 = A * ((A + 1) - (A - 1) * c + s) * n; q->b1 = 2 * A * ((A - 1) - (A + 1) * c) * n; q->b2 = A * ((A + 1) - (A - 1) * c - s) * n;
  q->a1 = -2 * ((A - 1) + (A + 1) * c) * n; q->a2 = ((A + 1) + (A - 1) * c - s) * n;
}
static void filter(Biquad *q, float *v) {
  for (int i = 0; i < B; i++) { float x = v[i], y = q->b0 * x + q->b1 * q->x1 + q->b2 * q->x2 - q->a1 * q->y1 - q->a2 * q->y2; q->x2 = q->x1; q->x1 = x; q->y2 = q->y1; q->y1 = fabsf(y) < 1e-15f ? 0 : y; v[i] = y; }
}
// 한 줄로 이은 친구의 자리(앞뒤 거리)에 맞는 귀 울림을 입힌다. 움직일 때는 앞뒤 값을 섞어 매끄럽게 넘긴다
static void pan(const Table *H, Pan *p, int kind, float gap, const float *in, float *l, float *r) {
#if defined(__clang__)
#pragma clang fp reassociate(on) contract(fast)  // 여러 개씩 묶어 계산하게 한다
#endif
  int T = kind == 2 ? H->head : H->feet, row = 4 * H->feet + 2 * H->head; float u = clampf(asinhf(gap / .6f) / H->step + (H->points - 1) / 2.f, 0, H->points - 1.001f); int c = (int)u; float m = u - c, now[2][MAXTAP];
  for (int e = 0; e < 2; e++) { const float *a = H->ir + c * row + (kind * 2 * H->feet) + e * T, *b = a + row; for (int k = 0; k < T; k++) now[e][k] = a[k] + (b[k] - a[k]) * m; }
  if (p->fresh) { for (int e = 0; e < 2; e++) memcpy(p->cur[e], now[e], T * sizeof(float)); p->fresh = 0; }
  int same = !memcmp(p->cur[0], now[0], T * sizeof(float)) && !memcmp(p->cur[1], now[1], T * sizeof(float));
  for (int i = 0; i < B; i++) {
    p->at = p->at ? p->at - 1 : T - 1; p->hist[p->at] = p->hist[p->at + T] = in[i]; const float *h = p->hist + p->at; float f = (i + 1.f) / B;
    for (int e = 0; e < 2; e++) { float a = 0, b = 0; const float *n = now[e], *o = p->cur[e];
      for (int k = 0; k < T; k++) a += h[k] * n[k];
      if (!same) { for (int k = 0; k < T; k++) b += h[k] * o[k]; a = b + (a - b) * f; }
      (e ? r : l)[i] = a; }
  }
  for (int e = 0; e < 2; e++) memcpy(p->cur[e], now[e], T * sizeof(float));
}

// 큰 소리를 눌러 주는 압축기. WebKit DynamicsCompressorKernel 의 계산을 C 로 옮겼다. 아래는 그 허가 문구다
/*
 * Copyright (C) 2011 Google Inc. All rights reserved.
 *
 * Redistribution and use in source and binary forms, with or without
 * modification, are permitted provided that the following conditions
 * are met:
 *
 * 1.  Redistributions of source code must retain the above copyright
 *     notice, this list of conditions and the following disclaimer.
 * 2.  Redistributions in binary form must reproduce the above copyright
 *     notice, this list of conditions and the following disclaimer in the
 *     documentation and/or other materials provided with the distribution.
 * 3.  Neither the name of Apple Inc. ("Apple") nor the names of
 *     its contributors may be used to endorse or promote products derived
 *     from this software without specific prior written permission.
 *
 * THIS SOFTWARE IS PROVIDED BY APPLE AND ITS CONTRIBUTORS "AS IS" AND ANY
 * EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED
 * WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
 * DISCLAIMED. IN NO EVENT SHALL APPLE OR ITS CONTRIBUTORS BE LIABLE FOR ANY
 * DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES
 * (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES;
 * LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND
 * ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
 * (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF
 * THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
 */
static struct { float k, thr, knee, ykneeDb, master, a[5]; float detector, gain, maxDiff; float d[2][1024]; int w; int init; } C;
static float kneeCurve(float x, float k) { return x < C.thr ? x : C.thr + (1 - expf(-k * (x - C.thr))) / k; }
static float saturate(float x) { return x < C.knee ? kneeCurve(x, C.k) : undB(C.ykneeDb + (dB(x) - 20) / 12); } // 문턱 -10 dB, 무릎 30 dB, 12:1
static void compInit(void) {
  C.thr = undB(-10); C.knee = undB(20); float lo = .1f, hi = 10000, k = 5, x = undB(20);
  for (int i = 0; i < 15; i++) { float x2 = x * 1.001f, s = (dB(kneeCurve(x2, k)) - dB(kneeCurve(x, k))) / (dB(x2) - dB(x)); if (s < 1 / 12.f) hi = k; else lo = k; k = sqrtf(lo * hi); }
  C.k = k; C.ykneeDb = dB(kneeCurve(C.knee, k)); C.master = powf(1 / saturate(1), .6f); C.gain = 1; C.maxDiff = -1; C.w = (int)(.006f * FA_RATE);
  float f = .25f * FA_RATE, y1 = f * .09f, y2 = f * .16f, y3 = f * .42f, y4 = f * .98f;
  C.a[0] = y1; C.a[1] = -1.5788320352845888f * y1 + 2.3305837032074286f * y2 - .9141194204840429f * y3 + .1623677525612032f * y4;
  C.a[2] = .5334142869106424f * y1 - 1.272736789213631f * y2 + .9258856042207512f * y3 - .18656310191776226f * y4;
  C.a[3] = .08783463138207234f * y1 - .1694162967925622f * y2 + .08588057951595272f * y3 - .00429891410546283f * y4;
  C.a[4] = -.042416883008123074f * y1 + .1115693827987602f * y2 - .09764676325265872f * y3 + .028494263462021576f * y4; C.init = 1;
}
static void compress(float *l, float *r) {
  if (!C.init) compInit(); const int pre = (int)(.006f * FA_RATE);
  for (int at = 0; at < B; at += 32) {
    if (!isfinite(C.detector)) C.detector = 1; float want = asinf(C.detector) / (.5f * PI), rate, diff = dB(C.gain / want);
    if (want > C.gain) { C.maxDiff = -1; if (!isfinite(diff)) diff = -1; float x = .25f * (clampf(diff, -12, 0) + 12); rate = undB(5 / (C.a[0] + x * (C.a[1] + x * (C.a[2] + x * (C.a[3] + x * C.a[4]))))); }
    else { if (!isfinite(diff)) diff = 1; if (C.maxDiff == -1 || C.maxDiff < diff) C.maxDiff = diff; rate = 1 - powf(.25f / fmaxf(.5f, C.maxDiff), 1 / (.003f * FA_RATE)); }
    for (int i = at; i < at + 32; i++) {
      C.d[0][C.w] = l[i]; C.d[1][C.w] = r[i]; float in = fmaxf(fabsf(l[i]), fabsf(r[i])), att = in <= .0001f ? 1 : saturate(in) / in;
      float rel = undB(fmaxf(2, -dB(att)) / (.0025f * FA_RATE)) - 1; C.detector = fminf(1, C.detector + (att - C.detector) * (att > C.detector ? rel : 1));
      if (rate < 1) C.gain += (want - C.gain) * rate; else C.gain = fminf(1, C.gain * rate);
      float g = C.master * sinf(.5f * PI * C.gain); int rd = (C.w - pre) & 1023; l[i] = C.d[0][rd] * g; r[i] = C.d[1][rd] * g; C.w = (C.w + 1) & 1023;
    }
  }
}

static void play(int kind, int at, float gain, float rate, int to) {
  int n = atomic_load(&count[kind]), i, again, from = 0; if (!n) return;
  if (kind != FA_STEP && kind != FA_CLOTH && n > 1) { n /= 2; if (hard) from = n; } // 숨은 앞의 절반이 편한 숨, 뒤의 절반이 조금 찬 숨
  do { i = from + (int)(rnd() * n); again = 0; if (kind == FA_STEP && n > 8) for (int k = 0; k < 8; k++) again |= lastSteps[k] == i; } while (again); if (kind == FA_STEP) lastSteps[stepAt++ & 7] = i;
  for (int s = 0; s < 24; s++) if (!shots[s].buf) { shots[s] = (Shot){ sfx + spot[kind][i].at, spot[kind][i].n, 0, rate, gain, at, to, kind == FA_IN || kind == FA_IN + 3, 0 }; return; }
}
static float soft(float x) { float a = fabsf(x); return a < .7f ? x : copysignf(.7f + .28f * tanhf((a - .7f) / .28f), x); }
static void block(void) {
  const Table *H = atomic_load_explicit(&table, memory_order_acquire); static const Table *was; if (H != was) { was = H; foot[0].fresh = foot[1].fresh = head.fresh = headV.fresh = 1; }
  float steps[2][B] = { { 0 } }, wl[B] = { 0 }, wr[B] = { 0 }, l3[B], r3[B], voice[B] = { 0 }, said[B] = { 0 }, talking = 0, hailing = 0, a, l1[B], r1[B], l2[B], r2[B], l4[B] = { 0 }, r4[B] = { 0 }; int on = gOn, firm = gFirm, male = gMale, one = gOne, other = gOther;
  for (int i = 0; i < 12; i++) { int s = atomic_load_explicit(&words[i].state, memory_order_acquire); if (s == 2) atomic_store_explicit(&words[i].state, 3, memory_order_release); else if (s == 1) { talking = 1; if (words[i].hey) hailing = 1; } }
#define GO(v, to, sec) v += ((to) - v) * (1 - expf(-B / (FA_RATE * (sec))))
  GO(near, gHeard, .1f); float lv = gLevel; if (lv > 0) GO(gap, gGap, .15f); else gap = gGap; if (other) GO(vgap, gFar, .15f); else vgap = gap; float aV = fabsf(vgap); float W = gWarm, U = gHunt, V = gWin, Q = gCalm * (1 - U), P = gPass; a = fabsf(gap); float z = -gap, back = clampf((z - .2f) / 1.5f, 0, 1); // 뒤는 귓바퀴에 가려 어둡고 앞은 밝다
  float b0 = breath, c0 = cloth, t0 = talk, y0 = hey, bus0 = bus * duck, le0 = lean, hl0 = headLean, vl0 = leanV;
  GO(bus, on ? gQuiet ? .7f : 1 : 0, .15f); GO(duck, talking ? .6f + .25f * expf(-a / 3) : 1, talking ? .12f : .3f); { float u = clampf(gap / 5, 0, 1), off = 1 - u * u * (3 - 2 * u); GO(lean, off * (.6f + .2f * V) / (1 + a / 5), .1f); GO(headLean, off * (.5f + .25f * V) / (1 + a / 6), .1f); u = clampf(vgap / 5, 0, 1); GO(leanV, (1 - u * u * (3 - 2 * u)) * (.5f + .25f * V) / (1 + aV / 6), .1f); } // 앞으로 갈수록 정면으로 모인다
  GO(toneDb, -7 * back, .1f); GO(toneDbV, -7 * clampf((-vgap - .2f) / 1.5f, 0, 1), .1f); GO(dullDb, -6 * back, .1f); GO(lowHz, fmaxf(1100, 14000 / (1 + near / (12 + 6 * U))) * (1 - .4f * W * (1 - U)), .1f); GO(deepDb, 4 * W + (3 - 2 * W) * V, .1f);
  GO(breath, lv * clampf((1.8f + 5.7f * U - gap) / (1.2f + 3 * U), 0, 1) * .92f / (1 + fmaxf(0, a - .5f) / (gap < 0 ? 5 : 3.5f)) * (1 - .88f * Q) * (1 + .25f * P + .25f * V), .1f); GO(cloth, lv * expf(-gap * gap / 2.5f) * (1 - .6f * Q) * (1 + 1.2f * P), .1f); GO(hey, 1.15f / (1 + fminf(a, 40) / 28), .1f); GO(talk, (gQuiet ? .8f : 1.15f) / (1 + fminf(aV, 40) / 28) / (1 + fmaxf(0, fminf(aV, 120) - 20) / 45), .1f);
  if (!on) next = .1 * FA_RATE;
  int landed = -1, mouth = talking && (!other || hailing); // 입은 하나다. 말하기 직전에 내쉬던 숨을 거두고 짧게 들이쉰다
  if (mouth && !spoke) { int busy = 0; for (int s = 0; s < 24; s++) if (shots[s].buf && shots[s].kind == 2) { if (shots[s].in) busy = 1; else shots[s].cut = 1; } if (!busy && on && gGap <= 8) play(FA_IN + (male ? 3 : 0), 0, .34f, 1.5f, 2); }
  if (!mouth && spoke) { out = 1; puff = 9; } spoke = mouth; // 말이 끝나면 곧바로 들이쉰다
  while (on && next < B) { // 다음 발걸음
    int t = next < 0 ? 0 : (int)next; float cad = gCad, low = other ? .88f : 1, eff = fmaxf(gEffort, .85f * U), bend = 1 + .06f * V * tanhf(gap), want = gHeard; sway = sway * .9f + (rnd() - .5f) * .09f; // 사람처럼 몇 걸음에 걸쳐 힘이 실렸다 빠진다
    float l = lv * (firm ? step % 4 ? 1.05f : 1.6f : (.93f + rnd() * .14f + sway) * (step % 2 ? 1.03f : .97f)) * (1 + .12f * V) / powf(1 + want / (5 + 3 * U), 1.15f), iv = cad > 0 ? 60 / cad : .85f; int lf = step % 2;
    if (cad > 0) { // 멈춰 서 있을 때는 숨소리만 낸다
      for (int i = 0; i < 6; i++) if (!thumps[i].gain) { thumps[i] = (Thump){ -t, lf, (lf ? 118 : 106) * low * (1 - .08f * eff - .06f * W), .5f * l * (.85f + .35f * eff + .25f * W + .15f * P), 46 * low * (1 - .08f * eff - .06f * W), .1f + .04f * W }; break; }
      play(FA_STEP, t, 1.5f * l * (.93f + .1f * eff - .1f * W + .15f * P), bend * (other ? .9f : 1) * (lf ? 1.05f : .98f) * (1.02f - .06f * eff) * (.95f + rnd() * .1f), lf);
      play(FA_CLOTH, t + (int)(.015f * FA_RATE), (lf ? .58f : .4f) * (.8f + rnd() * .4f), .9f + rnd() * .2f, 3); landed = t; // 옷은 발이 닿으며 몸이 눌릴 때 스친다
    }
    hard = eff > (hard ? .4f : .55f); int blow = ++puff >= (hard || cad <= 0 ? 2 : 3); if (blow) { puff = 0; out ^= 1; } int c = out; // 편할 때는 세 걸음마다, 힘들 때는 두 걸음마다 숨을 쉰다
    if (blow && !(talking && (!other || hailing))) play((c ? FA_OUT : FA_IN) + (male ? 3 : 0), t, (c ? .5f : .3f) * (1 + .5f * eff) * (.85f + rnd() * .3f), (.96f + rnd() * .1f), 2);
    step++; next += iv * (1 + (firm ? 0 : (rnd() - .5f) * .03f)) * FA_RATE;
  }
  if (on) next -= B;
  for (int s = 0; s < 6; s++) { Thump *h = &thumps[s]; if (!h->gain) continue; // 소리 높이가 118 → 46 Hz 로 떨어진다
    for (int i = 0; i < B; i++, h->age++) { if (h->age < 0) continue; float t = (float)h->age / FA_RATE; if (t >= h->len + .02f) { h->gain = 0; break; }
      float r = logf(h->end / h->f0) / .08f, ph = t < .08f ? h->f0 * (expf(r * t) - 1) / r : (h->end - h->f0) / r + h->end * (t - .08f), g = t < .004f ? h->gain * t / .004f : t < h->len ? h->gain * powf(.0001f / h->gain, (t - .004f) / (h->len - .004f)) : .0001f;
      steps[h->foot][i] += g * sinf(2 * PI * ph); } }
  for (int s = 0; s < 24; s++) { Shot *h = &shots[s]; if (!h->buf) continue; float *o = h->kind > 1 ? voice : steps[h->kind];
    for (int i = 0; i < B; i++) { if (h->wait > 0) { h->wait--; continue; } if (h->cut) h->gain *= .99925f; int k = (int)h->pos; if (k + 1 >= h->n) { h->buf = NULL; break; } float f = (float)(h->pos - k); o[i] += h->gain * (h->buf[k] + (h->buf[k + 1] - h->buf[k]) * f) * (h->kind == 2 ? b0 + (breath - b0) * i / B : h->kind == 3 ? c0 + (cloth - c0) * i / B : 1); h->pos += h->rate; } }
  float sway1[B]; for (int i = 0; i < B; i++) { if (i == landed) bobAge = 0; int hit = bobAge < .08f * FA_RATE, idle = bobAge > FA_RATE; bob += ((idle ? 1 : hit ? .86f : 1.056f) - bob) * (hit ? 1 / (.015f * FA_RATE) : 1 / (.05f * FA_RATE)); if (!idle) bobAge++; sway1[i] = bob; voice[i] *= bob; } // 발이 닿을 때마다 숨, 옷, 말이 함께 살짝 출렁인다
  float g0 = gust; GO(windHz, 350 + 1150 * V, .1f); GO(gust, lv * 1.2f * V * V * (gQuiet ? .7f : 1), .1f); // 제치는 순간의 바람. 친구와 같은 자리에서 앞에서 뒤로 스친다
  if (gust > 1e-5f) { float w[B]; for (int i = 0; i < B; i++) w[i] = rnd() * 2 - 1; bandpass(&wind, windHz, .7f); filter(&wind, w); for (int i = 0; i < B; i++) voice[i] += w[i] * (g0 + (gust - g0) * i / B); }
  for (int s = 0; s < 12; s++) { Word *w = &words[s]; if (atomic_load_explicit(&w->state, memory_order_acquire) != 1) continue;
    for (int i = 0; i < B; i++) { if (w->wait > 0) { w->wait--; continue; } if (w->pos >= w->n) { atomic_store_explicit(&w->state, 3, memory_order_release); break; } float x = w->buf[w->pos++]; if (w->hey) voice[i] += sway1[i] * x * (y0 + (hey - y0) * i / B); else said[i] += (other ? 1 : sway1[i]) * x * (t0 + (talk - t0) * i / B); } }
  // 멀리서 외치는 목소리: 낮은 소리는 흩어지고, 힘준 소리가 남고, 메아리가 늦게 따라온다
  float r0 = far; GO(far, clampf((aV - 8) / 40, 0, 1), .1f); highpass(&thin, 80 + 340 * far); peak(&edge, 2200, .8f, 4 * far); lowpass(&air, 14000 - 9000 * far); filter(&thin, said); filter(&edge, said); filter(&air, said); float call[B]; memcpy(call, said, sizeof call); shelf(&toneV, 3500, toneDbV); filter(&toneV, call); // 친구의 말은 따로 놓는다
  float f0 = wetF, h0 = wetH; GO(wetF, on ? .09f * sqrtf(1 + near / 5) * fminf(1, .3f + near / 20) : 0, .1f); GO(wetH, .06f, .1f);
  for (int k = 0; k < 2; k++) { lowpass(&low[k], lowHz); lowshelf(&deep[k], 220, deepDb); shelf(&dull[k], 3000, dullDb); filter(&low[k], steps[k]); filter(&deep[k], steps[k]); filter(&dull[k], steps[k]); } shelf(&tone, 3500, toneDb); filter(&tone, voice);
  if (one || !H) { for (int i = 0; i < B; i++) l1[i] = r1[i] = steps[0][i] + steps[1][i]; for (int i = 0; i < B; i++) l2[i] = r2[i] = voice[i] + call[i]; }
  else {
    pan(H, &foot[0], 0, gap, steps[0], l1, r1); pan(H, &foot[1], 1, gap, steps[1], l3, r3); for (int i = 0; i < B; i++) { l1[i] += l3[i]; r1[i] += r3[i]; } pan(H, &head, 2, gap, voice, l2, r2); pan(H, &headV, 2, vgap, call, l4, r4);
    float s[B]; for (int i = 0; i < B; i++) { float f = (float)i / B; s[i] = (steps[0][i] + steps[1][i]) * (f0 + (wetF - f0) * f) + (voice[i] + call[i]) * (h0 + (wetH - h0) * f); }
    for (int i = 0; i < B; i++) { float r = r0 + (far - r0) * i / B; late[lateAt] = said[i]; s[i] += r * (.12f * said[i] + .11f * late[(lateAt - 7497) & 16383] + .04f * late[(lateAt - 13671) & 16383]); lateAt = (lateAt + 1) & 16383; } highpass(&hp, 300); lowpass(&lp, 4000); filter(&hp, s); filter(&lp, s); memcpy(send + sendAt, s, sizeof s);
    for (int e = 0; e < 2; e++) { float *o = e ? wr : wl; for (int k = 0; k < H->n; k++) { int q = (sendAt - H->at[e * H->n + k]) & (WET - 1); float g = H->amp[e * H->n + k]; for (int i = 0; i < B; i++) o[i] += g * send[(q + i) & (WET - 1)]; } }
    sendAt = (sendAt + B) & (WET - 1);
  }
  for (int i = 0; i < B; i++) { float f = (i + 1.f) / B, g = bus0 + (bus * duck - bus0) * f, x = one ? 1 : 1 - (le0 + (lean - le0) * f), y = one ? 1 : 1 - (hl0 + (headLean - hl0) * f), q = 1 - (vl0 + (leanV - vl0) * f); outL[i] = l1[i] * g * x + l2[i] * y + l4[i] * q + wl[i]; outR[i] = r1[i] * g + r2[i] + r4[i] + wr[i]; } // 친구는 오른쪽에 있다
  compress(outL, outR); for (int i = 0; i < B; i++) { outL[i] = soft(outL[i] * .85f); outR[i] = soft(outR[i] * .85f); } // 가장 큰 순간에도 찢어지지 않게
}
void fa_render(float *l, float *r, int n) {
  while (n > 0) { if (!left) { block(); left = B; } int k = n < left ? n : left; memcpy(l, outL + B - left, k * sizeof *l); memcpy(r, outR + B - left, k * sizeof *r); l += k; r += k; n -= k; left -= k; }
}
