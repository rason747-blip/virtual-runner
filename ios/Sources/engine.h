// 친구의 발소리, 숨소리, 목소리를 만드는 소리 엔진. 웹판 friend/sound.js 의 소리 연결을 그대로 옮긴 것
#ifndef FRIEND_ENGINE_H
#define FRIEND_ENGINE_H
#include <stddef.h>
#define FA_RATE 44100
enum { FA_SFX, FA_ONE, FA_TWO, FA_FAR, FA_NEXT, FA_SLOTS };               // 효과음, 목소리 파일 두 개, 외치는 목소리, 다음 사람의 목소리
enum { FA_STEP, FA_IN, FA_OUT, FA_STEP2, FA_KINDS = 6 };                   // 발소리, 들숨, 날숨, 다음 사람의 발소리. 남성의 숨은 +3 (4, 5)
int  fa_init(const void *ears, size_t bytes);                    // 귀 울림 표(ears-N.bin). 소리가 나는 중에 바꿔도 된다
int  fa_load(int slot, const void *mp3, size_t bytes);           // bytes 는 부른 쪽이 계속 들고 있어야 한다
void fa_sound(int kind, int index, float at, float len);         // 효과음 자리(초). kind + 6 이면 at 은 그 숨이 들리기 시작하는 때
void fa_next(float level, float far, int other); // 다음 사람. level: 가까운 사람의 몸 소리 크기(0~1), far: 친구까지의 거리(m), other: 가까운 사람이 친구가 아닌지
void fa_set(float gap, float cad, float effort, int on, int quiet, int firm, int one, int male, float heard, float warm, float calm, float pass, float hunt, float win); // heard: 발소리가 들리는 거리(m), warm: 발맞춤, calm: 고요, pass: 스쳐 지나감, hunt: 쫓는 맛, win: 제치는 순간(0~1)
int  fa_say(int slot, float at, float len, float delay);         // 말하기. 성공하면 1
void fa_hush(void);
int  fa_talking(void);                                           // 말하는 중이면 1. 다 쓴 말도 여기서 정리한다
void fa_render(float *left, float *right, int frames);           // 소리 스레드에서만 부른다
#endif
