package uz.gapdaftari.app;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Gap kuni eslatmalari. Ro'yxatni sahifa beradi, telefonning o'zi vaqtida ko'rsatadi: internet kerak emas. */
public final class Eslatma extends BroadcastReceiver {
    static final String ISH = "uz.gapdaftari.app.ESLAT";
    private static final String KANAL = "gap";
    private static final long ESKI = 36L * 3600 * 1000; // bundan eskisi ko'rsatilmaydi

    private static SharedPreferences xotira(Context c) {
        return c.getSharedPreferences("eslatma", Context.MODE_PRIVATE);
    }

    static boolean bor(Context c) {
        return xotira(c).getBoolean("bor", false);
    }

    static void yoq(Context c, boolean ha) {
        xotira(c).edit().putBoolean("bor", ha).putLong("oxirgi", System.currentTimeMillis()).apply();
        rejala(c);
    }

    static void saqla(Context c, String royxat) {
        xotira(c).edit().putString("royxat", royxat).putLong("oxirgi", System.currentTimeMillis()).apply();
        rejala(c);
    }

    private static JSONArray royxat(Context c) {
        try {
            return new JSONArray(xotira(c).getString("royxat", "[]"));
        } catch (JSONException e) {
            return new JSONArray();
        }
    }

    private static void rejala(Context c) {
        AlarmManager a = c.getSystemService(AlarmManager.class);
        PendingIntent p = PendingIntent.getBroadcast(c, 1, new Intent(ISH).setClass(c, Eslatma.class),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        a.cancel(p);
        if (!bor(c)) return;
        long hozir = System.currentTimeMillis(), yaqin = Long.MAX_VALUE;
        JSONArray r = royxat(c);
        for (int i = 0; i < r.length(); i++) {
            long t = r.optJSONObject(i) == null ? 0 : r.optJSONObject(i).optLong("t");
            if (t > hozir && t < yaqin) yaqin = t;
        }
        if (yaqin != Long.MAX_VALUE) a.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, yaqin, p);
    }

    @Override
    public void onReceive(Context c, Intent i) {
        if (bor(c)) {
            long hozir = System.currentTimeMillis(), oxirgi = Math.max(xotira(c).getLong("oxirgi", hozir), hozir - ESKI);
            JSONArray r = royxat(c);
            for (int k = 0; k < r.length(); k++) {
                JSONObject o = r.optJSONObject(k);
                if (o != null && o.optLong("t") > oxirgi && o.optLong("t") <= hozir) korsat(c, k + 1, o.optString("s"), o.optString("m"));
            }
            xotira(c).edit().putLong("oxirgi", hozir).apply();
        }
        rejala(c);
    }

    private static void korsat(Context c, int raqam, String sarlavha, String matn) {
        NotificationManager m = c.getSystemService(NotificationManager.class);
        m.createNotificationChannel(new NotificationChannel(KANAL, "Gap kuni", NotificationManager.IMPORTANCE_DEFAULT));
        PendingIntent och = PendingIntent.getActivity(c, 0,
                new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        // qulf ekranida ham ko'rinadi, shuning uchun summa yozilmaydi
        m.notify(raqam, new Notification.Builder(c, KANAL)
                .setSmallIcon(R.drawable.xabar)
                .setColor(0xffa8123e)
                .setContentTitle(sarlavha)
                .setContentText(matn)
                .setStyle(new Notification.BigTextStyle().bigText(matn))
                .setContentIntent(och)
                .setAutoCancel(true)
                .build());
    }
}
