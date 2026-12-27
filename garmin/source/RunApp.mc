import Toybox.Lang;
using Toybox.Activity;
using Toybox.Application;
using Toybox.Graphics;
using Toybox.System;
using Toybox.Timer;
using Toybox.WatchUi;

class RunApp extends Application.AppBase {
    var run as Run;
    function initialize() { AppBase.initialize(); run = new Run(); }
    function onStart(state as Dictionary?) as Void { run.open(); }
    function onStop(state as Dictionary?) as Void { run.close(); }
    function onSettingsChanged() as Void { run.loadCode(); }
    function getInitialView() { return [new RunView(run), new RunKeys(run)]; }
}

class RunView extends WatchUi.View {
    hidden var run as Run;
    hidden var timer as Timer.Timer;
    hidden var left as Number = 4;
    function initialize(r as Run) { View.initialize(); run = r; timer = new Timer.Timer(); timer.start(method(:tick), 1000, true); }

    function tick() as Void {
        run.tick();
        if (run.state == SAVED) { left -= 1; if (left <= 0) { timer.stop(); System.exit(); } }
        WatchUi.requestUpdate();
    }

    function text(id as ResourceId) as String { return WatchUi.loadResource(id) as String; }

    function onUpdate(dc as Graphics.Dc) as Void {
        var w = dc.getWidth(), h = dc.getHeight(), x = w / 2, mid = Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER;
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_BLACK); dc.clear();
        var i = Activity.getActivityInfo(), v = i != null && i.currentSpeed != null ? i.currentSpeed : 0.0;
        dc.setColor(run.link == 1 ? Graphics.COLOR_GREEN : run.link == 0 ? Graphics.COLOR_LT_GRAY : Graphics.COLOR_ORANGE, Graphics.COLOR_TRANSPARENT);
        dc.drawText(x, h * 0.11, Graphics.FONT_XTINY, text(run.link == 1 ? Rez.Strings.LinkOk : run.link == -2 ? Rez.Strings.LinkSet : run.link == 0 ? Rez.Strings.LinkWait : Rez.Strings.LinkNo), mid);
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
        dc.drawText(x, h * 0.31, Graphics.FONT_NUMBER_MEDIUM, pace(v), mid);
        var m = i != null && i.elapsedDistance != null ? i.elapsedDistance : 0.0, beat = i != null ? i.currentHeartRate : null;
        dc.drawText(w * 0.30, h * 0.54, Graphics.FONT_MEDIUM, (m / 1000.0).format("%.2f"), mid);
        dc.drawText(w * 0.70, h * 0.54, Graphics.FONT_MEDIUM, beat != null ? beat.toString() : "--", mid);
        dc.setColor(Graphics.COLOR_LT_GRAY, Graphics.COLOR_TRANSPARENT);
        dc.drawText(w * 0.30, h * 0.65, Graphics.FONT_XTINY, text(Rez.Strings.Km), mid);
        dc.drawText(w * 0.70, h * 0.65, Graphics.FONT_XTINY, "bpm", mid);
        dc.setColor(run.state == RUNNING ? Graphics.COLOR_WHITE : Graphics.COLOR_YELLOW, Graphics.COLOR_TRANSPARENT);
        var low = run.state == SAVED ? text(run.kept ? Rez.Strings.Saved : Rez.Strings.Dropped) : run.state == PAUSED ? text(Rez.Strings.Paused) : run.state == READY ? text(run.gps >= 3 ? Rez.Strings.Ready : Rez.Strings.Gps) : clock(i != null && i.timerTime != null ? i.timerTime / 1000 : 0);
        dc.drawText(x, h * 0.80, Graphics.FONT_SMALL, low, mid);
    }

    function pace(v as Float) as String { if (v < 0.6) { return "--:--"; } var s = (1000.0 / v + 0.5).toNumber(); return (s / 60) + ":" + (s % 60).format("%02d"); }
    function clock(s as Number) as String { var m = (s / 60) % 60, t = m.format("%02d") + ":" + (s % 60).format("%02d"); return s >= 3600 ? (s / 3600) + ":" + t : t; }
}

// 화면 터치로는 멈추지 않게 버튼만 받는다
class RunKeys extends WatchUi.InputDelegate {
    hidden var run as Run;
    function initialize(r as Run) { InputDelegate.initialize(); run = r; }
    function onKey(e as WatchUi.KeyEvent) as Boolean {
        var k = e.getKey();
        if (k == WatchUi.KEY_ENTER) { run.toggle(); WatchUi.requestUpdate(); return true; }
        if (k == WatchUi.KEY_ESC) {
            if (run.state == READY) { return false; }
            if (run.state == RUNNING) { run.session.addLap(); }
            if (run.state == PAUSED) {
                var m = new WatchUi.Menu2({ :title => Rez.Strings.Paused });
                m.addItem(new WatchUi.MenuItem(Rez.Strings.Resume, null, :resume, null));
                m.addItem(new WatchUi.MenuItem(Rez.Strings.Save, null, :save, null));
                m.addItem(new WatchUi.MenuItem(Rez.Strings.Discard, null, :discard, null));
                WatchUi.pushView(m, new RunMenu(run), WatchUi.SLIDE_LEFT);
            }
            return true;
        }
        return true;
    }
    function onSwipe(e as WatchUi.SwipeEvent) as Boolean { return true; }
    function onTap(e as WatchUi.ClickEvent) as Boolean { return true; }
}

class RunMenu extends WatchUi.Menu2InputDelegate {
    hidden var run as Run;
    function initialize(r as Run) { Menu2InputDelegate.initialize(); run = r; }
    function onSelect(item as WatchUi.MenuItem) as Void {
        var id = item.getId();
        if (id == :discard) { WatchUi.pushView(new WatchUi.Confirmation(WatchUi.loadResource(Rez.Strings.Sure) as String), new RunDrop(run), WatchUi.SLIDE_LEFT); return; }
        if (id == :resume) { run.toggle(); } else { run.finish(true); }
        WatchUi.popView(WatchUi.SLIDE_RIGHT);
    }
}

class RunDrop extends WatchUi.ConfirmationDelegate {
    hidden var run as Run;
    function initialize(r as Run) { ConfirmationDelegate.initialize(); run = r; }
    function onResponse(r as WatchUi.Confirm) as Boolean {
        if (r == WatchUi.CONFIRM_YES) { run.finish(false); WatchUi.popView(WatchUi.SLIDE_RIGHT); }
        return true;
    }
}
