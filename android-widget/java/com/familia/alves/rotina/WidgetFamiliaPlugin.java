package com.familia.alves.rotina;

import android.content.Context;
import android.content.Intent;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "WidgetFamilia")
public class WidgetFamiliaPlugin extends Plugin {
    private String atalho;

    @Override
    public void load() {
        guardar(getActivity().getIntent());
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        guardar(intent);
    }

    private void guardar(Intent intent) {
        if (intent == null || (intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return;
        String valor = intent.getStringExtra("atalho");
        if (valor != null) {
            atalho = valor;
            intent.removeExtra("atalho");
        }
    }

    /** Recebe do app a lista de compromissos (JSON) e redesenha o widget. */
    @PluginMethod
    public void atualizar(PluginCall call) {
        Context ctx = getContext();
        ctx.getSharedPreferences("widget_familia", Context.MODE_PRIVATE)
           .edit().putString("eventos", call.getString("eventos", "[]")).apply();
        FamiliaWidget.atualizarTodos(ctx);
        call.resolve();
    }

    /** Devolve (uma única vez) o atalho tocado no widget. */
    @PluginMethod
    public void consumirAtalho(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("atalho", atalho == null ? "" : atalho);
        atalho = null;
        call.resolve(ret);
    }
}
