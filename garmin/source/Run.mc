import Toybox.Lang;
using Toybox.Activity;
using Toybox.ActivityRecording;
using Toybox.Application;
using Toybox.Communications;
using Toybox.Position;
using Toybox.Sensor;
using Toybox.System;
using Toybox.UserProfile;
using Toybox.WatchUi;

// 0 준비, 1 달리는 중, 2 일시정지, 3 저장함
enum { READY = 0, RUNNING = 1, PAUSED = 2, SAVED = 3 }

// 달리기 기록과 전송. 전송이 안 돼도 시계 기록은 그대로 남는다
class Run {
    var state as Number = READY;
    var gps as Number = 0;
    var kept as Boolean = true; // 끝낼 때 저장했는지
    var link as Number = 0; // 0 모름, 1 됨, -1 안 됨, -2 코드 없음
    var session as ActivityRecording.Session?;
    var code as String = "";
    hidden var busy as Boolean = false;
    hidden var sentAt as Number = -99999;
    hidden var fails as Number = 0;
    hidden var low as Number = 0; // 시계에 설정된 달리기 존2의 아래와 위. 모르면 0
    hidden var high as Number = 0;

    function initialize() { loadCode(); }

    function loadCode() as Void {
        var c = Application.Properties.getValue("code");
        code = c instanceof String ? c : "";
        link = code.length() < 20 ? -2 : 0;
    }

    // 존마다의 경계: [존1 최소, 존1 최대, 존2 최대, ...]
    function loadZone() as Void {
        var z = UserProfile.getHeartRateZones(UserProfile.HR_ZONE_SPORT_RUNNING);
        if (z != null && z.size() > 2 && z[1] != null && z[2] != null && z[2] > z[1]) { low = z[1] + 1; high = z[2]; }
    }

    function open() as Void {
        loadZone();
        Sensor.setEnabledSensors([Sensor.SENSOR_HEARTRATE]);
        Position.enableLocationEvents(Position.LOCATION_CONTINUOUS, method(:onPosition));
    }

    function close() as Void {
        if (session != null) { // 앱이 갑자기 닫혀도 기록을 잃지 않게 저장한다
            if (session.isRecording()) { session.stop(); }
            session.save();
            session = null;
        }
        Position.enableLocationEvents(Position.LOCATION_DISABLE, method(:onPosition));
        Sensor.setEnabledSensors([]);
    }

    function onPosition(info as Position.Info) as Void { gps = info.accuracy == null ? 0 : info.accuracy as Number; }

    function toggle() as Void {
        if (state == SAVED) { return; }
        if (state == RUNNING) { session.stop(); state = PAUSED; }
        else {
            if (session == null) {
                session = ActivityRecording.createSession({ :name => "Run", :sport => Activity.SPORT_RUNNING, :subSport => Activity.SUB_SPORT_GENERIC });
            }
            session.start();
            state = RUNNING;
        }
        sentAt = -99999; // 시작과 멈춤은 바로 알린다
        send();
    }

    function finish(keep as Boolean) as Void {
        if (session != null) {
            if (keep) { session.save(); } else { session.discard(); }
            session = null;
        }
        kept = keep; state = SAVED; busy = false; sentAt = -99999;
        send();
    }

    // 1초마다 불린다. 한 번에 하나만 보내고, 실패가 이어지면 뜸하게 보낸다
    function tick() as Void {
        var now = System.getTimer(), since = now - sentAt;
        if (busy && since > 15000) { busy = false; }
        if (since >= (state == RUNNING ? (fails > 3 ? 8000 : 2000) : 4000)) { send(); }
    }

    function send() as Void {
        if (busy || link == -2) { return; }
        var i = Activity.getActivityInfo();
        var d = { "n" => System.getTimer(), "s" => state } as Dictionary<Object, Object>;
        if (high > 0) { d.put("l", low); d.put("m", high); }
        if (i != null) {
            if (i.currentSpeed != null) { d.put("v", i.currentSpeed); }
            d.put("d", i.elapsedDistance != null ? i.elapsedDistance : 0);
            if (i.currentHeartRate != null) { d.put("h", i.currentHeartRate); }
            if (i.currentCadence != null) { d.put("c", i.currentCadence); }
            if (i.totalAscent != null) { d.put("u", i.totalAscent); }
            if (i.altitude != null) { d.put("a", i.altitude); }
            if (i.calories != null) { d.put("k", i.calories); }
            if (i has :currentPower && i.currentPower != null) { d.put("w", i.currentPower); }
        }
        busy = true; sentAt = System.getTimer();
        Communications.makeWebRequest(code + ".json", d, {
            :method => Communications.HTTP_REQUEST_METHOD_PUT,
            :headers => { "Content-Type" => Communications.REQUEST_CONTENT_TYPE_JSON },
            :responseType => Communications.HTTP_RESPONSE_CONTENT_TYPE_JSON
        }, method(:onSent));
    }

    function onSent(status as Number, data as Dictionary or String or Null) as Void {
        busy = false;
        if (status == 200) { link = 1; fails = 0; } else { fails += 1; if (fails > 1) { link = -1; } }
        WatchUi.requestUpdate();
    }
}
