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
typedef struct { const float *buf; int n; double pos; float rate, gain; int wait; int breath; } Shot; // 발소리와 숨소리 한 번
typedef struct { int age; float f0, gain; } Thump;                                               // 발이 닿는 낮은 울림
typedef struct { _Atomic int state; float *buf; int n, pos, wait; } Word;                          // 0 빈칸 1 재생 2 그만 3 끝남
typedef struct { float hist[2 * MAXTAP]; int at; int cell; float mix; float cur[2][MAXTAP]; int fresh; } Pan;

static struct { int points, taps; float scale; const float *ir; } H;  // ir[방향][높이][귀][taps]
static mp3dec_ex_t dec[FA_SLOTS]; static int ready[FA_SLOTS];
static float *sfx; static int sfxN;
static struct { int at, n; } spot[FA_CLOTH + 1][32]; static _Atomic int count[FA_CLOTH + 1];
static _Atomic float gGap = 3, gHeard = 3, gCad = 180, gEffort = 0; static _Atomic int gOn, gQuiet, gFirm, gOne, gMale;
static Shot shots[24]; static Thump thumps[6]; static Word words[12];
static Biquad low, dull, tone; static Pan foot, head;
static float gap = 3, near = 3, bus, duck = 1, breath, cloth, talk = 1.15f, lean, headLean, dullDb, toneDb, lowHz = 12000;
static double next = .1 * FA_RATE; static int step, lastStep = -1, puff, out = 1, hard; static uint32_t seed = 2463534242u;
static float outL[B], outR[B]; static int left = 0;

static float rnd(void) { seed ^= seed << 13; seed ^= seed >> 17; seed ^= seed << 5; return (seed >> 8) / 16777216.f; }
static float clampf(float v, float a, float b) { return v < a ? a : v > b ? b : v; }
static float dB(float x) { return x ? 20 * log10f(x) : -1000; }
static float undB(float d) { return powf(10, .05f * d); }

int fa_init(const void *p, size_t bytes) {
  const int32_t *h = p; if (bytes < 12) return 0; H.points = h[0]; H.taps = h[1]; memcpy(&H.scale, h + 2, 4);
  if (H.taps > MAXTAP || bytes != 12 + sizeof(int16_t) * (size_t)H.points * 4 * H.taps) return 0;
  size_t n = (size_t)H.points * 4 * H.taps; float *f = malloc(n * sizeof *f); if (!f) return 0; const int16_t *s = (const int16_t *)(h + 3);
  for (size_t i = 0; i < n; i++) f[i] = s[i] * H.scale;
  H.ir = f; foot.fresh = head.fresh = 1; return 1;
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
void fa_set(float g, float cad, float effort, int on, int quiet, int firm, int one, int male, float heard) {
  gGap = clampf(g, -400, 400); gHeard = clampf(heard, 0, 400); gCad = cad; gEffort = effort; gQuiet = quiet; gFirm = firm; gOne = one; gMale = male; gOn = on;
}
int fa_say(int slot, float at, float len, float delay) {
  for (int i = 0; i < 12; i++) if (atomic_load(&words[i].state) == 0) { Word *w = &words[i];
    w->buf = cut(slot, at, len, &w->n); if (!w->buf) return 0; w->pos = 0; w->wait = (int)(delay * FA_RATE); atomic_store_explicit(&w->state, 1, memory_order_release); return 1; }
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
static void shelf(Biquad *q, float hz, float db) {
  float A = powf(10, db / 40), w = 2 * PI * hz / FA_RATE, c = cosf(w), s = sinf(w) * sqrtf(2 * A), n = 1 / ((A + 1) - (A - 1) * c + s); // 2·alpha·√A, S = 1
  q->b0 = A * ((A + 1) + (A - 1) * c + s) * n; q->b1 = -2 * A * ((A - 1) + (A + 1) * c) * n; q->b2 = A * ((A + 1) + (A - 1) * c - s) * n;
  q->a1 = 2 * ((A - 1) - (A + 1) * c) * n; q->a2 = ((A + 1) - (A - 1) * c - s) * n;
}
static void filter(Biquad *q, float *v) {
  for (int i = 0; i < B; i++) { float x = v[i], y = q->b0 * x + q->b1 * q->x1 + q->b2 * q->x2 - q->a1 * q->y1 - q->a2 * q->y2; q->x2 = q->x1; q->x1 = x; q->y2 = q->y1; q->y1 = fabsf(y) < 1e-15f ? 0 : y; v[i] = y; }
}
// 한 줄로 이은 친구의 자리(앞뒤 거리)에 맞는 귀 울림을 입힌다. 움직일 때는 앞뒤 값을 섞어 매끄럽게 넘긴다
static void pan(Pan *p, int height, const float *in, float *l, float *r) {
#if defined(__clang__)
#pragma clang fp reassociate(on) contract(fast)  // 여러 개씩 묶어 계산하게 한다
#endif
  int T = H.taps; float u = clampf(asinhf(gap / .6f) / .1f + (H.points - 1) / 2.f, 0, H.points - 1.001f); int c = (int)u; float m = u - c, now[2][MAXTAP];
  for (int e = 0; e < 2; e++) { const float *a = H.ir + ((c * 2 + height) * 2 + e) * T, *b = a + 4 * T; for (int k = 0; k < T; k++) now[e][k] = a[k] + (b[k] - a[k]) * m; }
  if (p->fresh) { memcpy(p->cur, now, sizeof now); p->fresh = 0; }
  int same = !memcmp(p->cur[0], now[0], T * sizeof(float));
  for (int i = 0; i < B; i++) {
    p->at = p->at ? p->at - 1 : T - 1; p->hist[p->at] = p->hist[p->at + T] = in[i]; const float *h = p->hist + p->at; float f = (i + 1.f) / B;
    for (int e = 0; e < 2; e++) { float a = 0, b = 0; const float *n = now[e], *o = p->cur[e];
      for (int k = 0; k < T; k++) a += h[k] * n[k];
      if (!same) { for (int k = 0; k < T; k++) b += h[k] * o[k]; a = b + (a - b) * f; }
      (e ? r : l)[i] = a; }
  }
  memcpy(p->cur, now, sizeof now);
}

// 큰 소리를 눌러 주는 압축기. WebKit DynamicsCompressorKernel(Google, Apple / BSD)의 계산을 옮겼다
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

static void play(int kind, int at, float gain, float rate, int isBreath) {
  int n = atomic_load(&count[kind]); if (!n) return; int i; do i = (int)(rnd() * n); while (kind == FA_STEP && n > 1 && i == lastStep); if (kind == FA_STEP) lastStep = i;
  for (int s = 0; s < 24; s++) if (!shots[s].buf) { shots[s] = (Shot){ sfx + spot[kind][i].at, spot[kind][i].n, 0, rate, gain, at, isBreath }; return; }
}
static void block(void) {
  float steps[B] = { 0 }, voice[B] = { 0 }, talking = 0, a, l1[B], r1[B], l2[B], r2[B]; int on = gOn, firm = gFirm, male = gMale, one = gOne;
  for (int i = 0; i < 12; i++) { int s = atomic_load_explicit(&words[i].state, memory_order_acquire); if (s == 2) atomic_store_explicit(&words[i].state, 3, memory_order_release); else if (s == 1) talking = 1; }
#define GO(v, to, sec) v += ((to) - v) * (1 - expf(-B / (FA_RATE * (sec))))
  GO(near, gHeard, .1f); GO(gap, gGap, .1f); a = fabsf(gap); float z = -gap, back = clampf((z - .2f) / 1.5f, 0, 1), front = clampf(-z / 2, 0, 1); // 뒤는 귓바퀴에 가려 어둡고 앞은 밝다
  float b0 = breath, c0 = cloth, t0 = talk, bus0 = bus * duck, le0 = lean, hl0 = headLean;
  GO(bus, on ? gQuiet ? .7f : 1 : 0, .15f); GO(duck, talking ? .6f : 1, talking ? .12f : .3f); GO(lean, .6f / (1 + a / 5), .1f); GO(headLean, .5f / (1 + a / 6), .1f);
  GO(toneDb, 2 * front - 9 * back, .1f); GO(dullDb, 2 * front - 8 * back, .1f); GO(lowHz, fmaxf(1100, 12000 / (1 + near / 5)), .1f);
  GO(breath, clampf((2.5f - gap) / 1.2f, 0, 1) * .92f / (1 + fmaxf(0, a - .5f) / 3.5f), .1f); GO(cloth, expf(-gap * gap / 2.5f), .1f); GO(talk, (gQuiet ? .8f : 1.15f) / (1 + fminf(a, 40) / 28), .1f);
  if (!on) next = .1 * FA_RATE;
  while (on && next < B) { // 다음 발걸음
    int t = next < 0 ? 0 : (int)next; float cad = gCad, eff = gEffort, want = gHeard, l = (firm ? step % 4 ? 1.05f : 1.6f : .85f + rnd() * .3f) / powf(1 + want / 5, 1.15f), iv = cad > 0 ? 60 / cad : .85f; int lf = step % 2;
    if (cad > 0) { // 멈춰 서 있을 때는 숨소리만 낸다
      for (int i = 0; i < 6; i++) if (!thumps[i].gain) { thumps[i] = (Thump){ -t, lf ? 118 : 106, .5f * l }; break; }
      play(FA_STEP, t, 1.5f * l, (lf ? 1.05f : .98f) * (.95f + rnd() * .1f), 0);
      play(FA_CLOTH, t + (int)(iv * .4f * FA_RATE), .5f * (.7f + rnd() * .6f), .9f + rnd() * .2f, 2);
    }
    hard = eff > (hard ? .4f : .55f); int blow = ++puff >= (hard || cad <= 0 ? 2 : 3); if (blow) { puff = 0; out ^= 1; } int c = out; // 편할 때는 세 걸음마다, 힘들 때는 두 걸음마다 숨을 쉰다
    if (blow && !talking) play((c ? FA_OUT : FA_IN) + (male ? 3 : 0), t, (c ? .5f : .3f) * (1 + .5f * eff) * (.85f + rnd() * .3f), (male && !c ? .84f : 1) * (.96f + rnd() * .1f), 1);
    step++; next += iv * (1 + (firm ? 0 : (rnd() - .5f) * .03f)) * FA_RATE;
  }
  if (on) next -= B;
  for (int s = 0; s < 6; s++) { Thump *h = &thumps[s]; if (!h->gain) continue; // 소리 높이가 118 → 46 Hz 로 떨어진다
    for (int i = 0; i < B; i++, h->age++) { if (h->age < 0) continue; float t = (float)h->age / FA_RATE; if (t >= .12f) { h->gain = 0; break; }
      float r = logf(46 / h->f0) / .08f, ph = t < .08f ? h->f0 * (expf(r * t) - 1) / r : h->f0 * (46 / h->f0 - 1) / r + 46 * (t - .08f), g = t < .004f ? h->gain * t / .004f : t < .1f ? h->gain * powf(.0001f / h->gain, (t - .004f) / .096f) : .0001f;
      steps[i] += g * sinf(2 * PI * ph); } }
  for (int s = 0; s < 24; s++) { Shot *h = &shots[s]; if (!h->buf) continue; float *o = h->breath ? voice : steps;
    for (int i = 0; i < B; i++) { if (h->wait > 0) { h->wait--; continue; } int k = (int)h->pos; if (k + 1 >= h->n) { h->buf = NULL; break; } float f = (float)(h->pos - k); o[i] += h->gain * (h->buf[k] + (h->buf[k + 1] - h->buf[k]) * f) * (h->breath == 1 ? b0 + (breath - b0) * i / B : h->breath ? c0 + (cloth - c0) * i / B : 1); h->pos += h->rate; } }
  for (int s = 0; s < 12; s++) { Word *w = &words[s]; if (atomic_load_explicit(&w->state, memory_order_acquire) != 1) continue;
    for (int i = 0; i < B; i++) { if (w->wait > 0) { w->wait--; continue; } if (w->pos >= w->n) { atomic_store_explicit(&w->state, 3, memory_order_release); break; } voice[i] += w->buf[w->pos++] * (t0 + (talk - t0) * i / B); } }
  lowpass(&low, lowHz); shelf(&dull, 3000, dullDb); shelf(&tone, 3500, toneDb); filter(&low, steps); filter(&dull, steps); filter(&tone, voice);
  if (one || !H.ir) { memcpy(l1, steps, sizeof l1); memcpy(r1, steps, sizeof r1); memcpy(l2, voice, sizeof l2); memcpy(r2, voice, sizeof r2); } else { pan(&foot, 0, steps, l1, r1); pan(&head, 1, voice, l2, r2); }
  for (int i = 0; i < B; i++) { float f = (i + 1.f) / B, g = bus0 + (bus * duck - bus0) * f, x = one ? 1 : 1 - (le0 + (lean - le0) * f), y = one ? 1 : 1 - (hl0 + (headLean - hl0) * f); outL[i] = l1[i] * g * x + l2[i] * y; outR[i] = r1[i] * g + r2[i]; } // 친구는 오른쪽에 있다
  compress(outL, outR);
}
void fa_render(float *l, float *r, int n) {
  while (n > 0) { if (!left) { block(); left = B; } int k = n < left ? n : left; memcpy(l, outL + B - left, k * sizeof *l); memcpy(r, outR + B - left, k * sizeof *r); l += k; r += k; n -= k; left -= k; }
}
