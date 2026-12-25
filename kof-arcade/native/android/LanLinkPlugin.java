package com.glystv.kofarcade;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;

/** Puente entre el juego (WebView) y la conexión Wi-Fi local. */
@CapacitorPlugin(name = "LanLink")
public class LanLinkPlugin extends Plugin {
    private LanSocket link;

    private synchronized LanSocket open(final int session) {
        if (link != null) link.close();
        link = new LanSocket(new LanSocket.Listener() {
            @Override public void onConnected() { emit(session, "open", ""); }
            @Override public void onMessage(String line) { emit(session, "data", line); }
            @Override public void onClosed(String reason) { emit(session, "close", reason); }
        });
        return link;
    }

    private void emit(int session, String type, String data) {
        JSObject event = new JSObject();
        event.put("session", session);
        event.put("type", type);
        event.put("data", data);
        notifyListeners("lan", event);
    }

    @PluginMethod
    public void host(PluginCall call) {
        try {
            open(call.getInt("session", 0)).host(LanSocket.PORT);
            JSArray ips = new JSArray();
            for (String ip : LanSocket.localIps()) ips.put(ip);
            JSObject result = new JSObject();
            result.put("ips", ips);
            call.resolve(result);
        } catch (IOException e) {
            call.reject("No se pudo crear la sala. Cierra la app y vuelve a abrirla.");
        }
    }

    @PluginMethod
    public void join(PluginCall call) {
        String ip = call.getString("ip", "");
        if (!ip.matches("\\d{1,3}(\\.\\d{1,3}){3}")) {
            call.reject("La IP no es válida");
            return;
        }
        open(call.getInt("session", 0)).join(ip, LanSocket.PORT);
        call.resolve();
    }

    @PluginMethod
    public synchronized void send(PluginCall call) {
        if (link != null) link.send(call.getString("data", ""));
        call.resolve();
    }

    @PluginMethod
    public synchronized void close(PluginCall call) {
        if (link != null) link.close();
        link = null;
        call.resolve();
    }

    @Override
    protected void handleOnDestroy() {
        if (link != null) link.close();
    }
}
