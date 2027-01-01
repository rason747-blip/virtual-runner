#import "guard.h"
#include <execinfo.h>
#include <fcntl.h>
#include <signal.h>
#include <string.h>
#include <unistd.h>

NSString *fa_try(void (NS_NOESCAPE ^work)(void)) {
  @try { work(); return nil; } @catch (NSException *e) { return [NSString stringWithFormat:@"%@: %@", e.name, e.reason ?: @""]; }
}

static int out = -1;
static void say(const char *s) { if (write(out, s, strlen(s)) < 0) { } }
static void stack(void) { void *a[24]; int n = backtrace(a, 24); backtrace_symbols_fd(a, n, out); }
static void died(int sig) {
  char t[] = "CRASH signal 00\n"; t[13] = '0' + sig / 10; t[14] = '0' + sig % 10; say(t); stack();
  signal(sig, SIG_DFL); raise(sig);
}
static void thrown(NSException *e) { say("CRASH "); say([NSString stringWithFormat:@"%@: %@\n", e.name, e.reason].UTF8String); }
void fa_watch(NSString *path) {
  out = open(path.fileSystemRepresentation, O_WRONLY | O_CREAT | O_APPEND, 0644); if (out < 0) return;
  NSSetUncaughtExceptionHandler(thrown); int all[] = { SIGABRT, SIGSEGV, SIGBUS, SIGILL, SIGTRAP, SIGFPE }; for (int i = 0; i < 6; i++) signal(all[i], died);
}
