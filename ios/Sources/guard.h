// 애플의 소리 기능은 장치가 없거나 이상하면 Swift 가 잡을 수 없는 오류(NSException)로 앱을 꺼 버린다. 그것을 잡아 글로 돌려준다
#import <Foundation/Foundation.h>
NS_ASSUME_NONNULL_BEGIN
FOUNDATION_EXPORT NSString *_Nullable fa_try(void (NS_NOESCAPE ^work)(void)); // 잘 끝나면 nil
FOUNDATION_EXPORT void fa_watch(NSString *path);                              // 시험용: 앱이 꺼지면 이유를 기록 파일에 남긴다
NS_ASSUME_NONNULL_END
