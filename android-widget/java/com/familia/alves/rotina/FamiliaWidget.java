package com.familia.alves.rotina;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.widget.RemoteViews;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

public class FamiliaWidget extends AppWidgetProvider {
    private static final String ATUALIZAR = "com.familia.alves.rotina.WIDGET_ATUALIZAR";

    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        for (int id : ids) mgr.updateAppWidget(id, montar(ctx));
    }

    @Override
    public void onReceive(Context ctx, Intent intent) {
        super.onReceive(ctx, intent);
        if (ATUALIZAR.equals(intent.getAction())) atualizarTodos(ctx);
    }

    static void atualizarTodos(Context ctx) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        for (int id : mgr.getAppWidgetIds(new ComponentName(ctx, FamiliaWidget.class))) {
            mgr.updateAppWidget(id, montar(ctx));
        }
    }

    private static PendingIntent abrir(Context ctx, String atalho) {
        Intent i = new Intent(ctx, MainActivity.class);
        i.putExtra("atalho", atalho);
        i.setData(Uri.parse("familiaalves://widget/" + atalho));
        i.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(ctx, atalho.hashCode(), i,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static RemoteViews montar(Context ctx) {
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_familia);
        Date agora = new Date();
        v.setTextViewText(R.id.w_data, new SimpleDateFormat("EEE, dd/MM", new Locale("pt", "BR")).format(agora));

        String hoje = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(agora);
        String hora = new SimpleDateFormat("HH:mm", Locale.US).format(agora);
        List<String> linhas = new ArrayList<>();
        String salvo = ctx.getSharedPreferences("widget_familia", Context.MODE_PRIVATE).getString("eventos", null);
        try {
            JSONArray a = new JSONArray(salvo == null ? "[]" : salvo);
            for (int k = 0; k < a.length(); k++) {
                JSONObject e = a.getJSONObject(k);
                String t = e.optString("t");
                if (!hoje.equals(e.optString("d")) || (!t.isEmpty() && t.compareTo(hora) < 0)) continue;
                linhas.add((t.isEmpty() ? "Hoje" : t) + " \u00b7 " + e.optString("n"));
            }
        } catch (Exception ignored) { }

        v.removeAllViews(R.id.w_flipper);
        int total = linhas.size();
        if (total == 0) linhas.add(salvo == null ? "Abra o app para sincronizar" : "Nada mais para hoje");
        for (int k = 0; k < linhas.size(); k++) {
            RemoteViews item = new RemoteViews(ctx.getPackageName(), R.layout.widget_evento);
            item.setTextViewText(R.id.w_evento, linhas.get(k));
            item.setTextViewText(R.id.w_contador, total > 1 ? (k + 1) + "/" + total : "");
            v.addView(R.id.w_flipper, item);
        }

        v.setOnClickPendingIntent(R.id.w_faixa, abrir(ctx, "agenda"));
        v.setOnClickPendingIntent(R.id.w_agenda, abrir(ctx, "agenda"));
        v.setOnClickPendingIntent(R.id.w_abastecer, abrir(ctx, "abastecer"));
        v.setOnClickPendingIntent(R.id.w_mercado, abrir(ctx, "mercado"));
        v.setOnClickPendingIntent(R.id.w_mural, abrir(ctx, "mural"));
        v.setOnClickPendingIntent(R.id.w_mais, abrir(ctx, "novo_item"));
        Intent r = new Intent(ctx, FamiliaWidget.class).setAction(ATUALIZAR);
        v.setOnClickPendingIntent(R.id.w_atualizar, PendingIntent.getBroadcast(ctx, 0, r,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        return v;
    }
}
