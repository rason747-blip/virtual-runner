// 엔진 소리를 파일로 뽑는다: render <friend 폴더> <hrtf> <출력.f32> gap on one male effort firm 말할슬롯 at len
#include "../Sources/engine.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
#include <math.h>
static void *rd(const char *d, const char *f, size_t *n) { char p[512]; snprintf(p, 512, "%s/%s", d, f); FILE *h = fopen(p, "rb"); if (!h) { puts(p); exit(1); } fseek(h, 0, 2); *n = ftell(h); rewind(h); void *b = malloc(*n); if (fread(b, 1, *n, h) != *n) exit(1); fclose(h); return b; }
int main(int c, char **v) {
  size_t n; void *b; int male = atoi(v[7]); b = rd(".", v[2], &n); if (!fa_init(b, n)) return puts("표 오류"), 1;
  const char *f[] = { "sfx.mp3", male ? "m.mp3" : "f.mp3", male ? "lead-m.mp3" : "lead-f.mp3", male ? "shout-m.mp3" : "shout-f.mp3", male ? "next-m.mp3" : "next-f.mp3" }; for (int i = 0; i < 5; i++) { b = rd(v[1], f[i], &n); if (!fa_load(i, b, n)) return puts("소리 오류"), 1; }
  int k, i; float at, len; while (scanf("%d %d %f %f", &k, &i, &at, &len) == 4) fa_sound(k, i, at, len);
  fa_set(atof(v[4]), 172, atof(v[8]), atoi(v[5]), 0, atoi(v[9]), atoi(v[6]), male, c > 13 ? atof(v[13]) : fabsf(atof(v[4])), c > 14 ? atof(v[14]) : 0, c > 15 ? atof(v[15]) : 0, c > 16 ? atof(v[16]) : 0, c > 17 ? atof(v[17]) : 0, c > 18 ? atof(v[18]) : 0);
  if (c > 21) fa_next(atof(v[19]), atof(v[20]), atoi(v[21]));
  int N = FA_RATE * 7; float *l = malloc(4 * N), *r = malloc(4 * N); clock_t t = clock(); int said = 0;
  for (int p = 0; p < N; p += 512) { if (!said && p > FA_RATE * 2 && atoi(v[10])) { said = 1; if (!fa_say(atoi(v[10]), atof(v[11]), atof(v[12]), 0)) puts("말 실패"); } fa_render(l + p, r + p, N - p < 512 ? N - p : 512); }
  fprintf(stderr, "계산 부담 %.2f%%\n", 100. * (clock() - t) / CLOCKS_PER_SEC / 7); FILE *o = fopen(v[3], "wb"); fwrite(l, 4, N, o); fwrite(r, 4, N, o); fclose(o); return 0;
}
