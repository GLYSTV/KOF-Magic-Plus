package com.glystv.kofarcade;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.SocketTimeoutException;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Una conexión TCP directa entre dos teléfonos: un mensaje por línea.
 * Java puro (sin clases de Android). Cada instancia sirve para una sola partida.
 */
public class LanSocket {
    public static final int PORT = 47624;
    private static final int SILENCE_MS = 15000;
    private static final int MAX_LINE = 65536;

    public interface Listener {
        void onConnected();
        void onMessage(String line);
        void onClosed(String reason);
    }

    private final Listener listener;
    private final ExecutorService writer = Executors.newSingleThreadExecutor();
    private ServerSocket server;
    private Socket socket;
    private OutputStream out;
    private volatile boolean closed;

    public LanSocket(Listener listener) {
        this.listener = listener;
    }

    /** Abre la sala y espera a UN solo jugador. Lanza error si el puerto está ocupado. */
    public void host(int port) throws IOException {
        ServerSocket s = new ServerSocket();
        s.setReuseAddress(true);
        s.bind(new InetSocketAddress(port));
        server = s;
        new Thread(() -> {
            try {
                Socket c = s.accept();
                s.close();
                run(c);
            } catch (IOException e) {
                fail("No se pudo aceptar al jugador");
            }
        }, "lan-host").start();
    }

    public void join(String ip, int port) {
        new Thread(() -> {
            Socket c = new Socket();
            synchronized (this) {
                if (closed) return;
                socket = c;
            }
            try {
                c.connect(new InetSocketAddress(ip, port), 6000);
                run(c);
            } catch (IOException e) {
                fail("No se encontró la sala en " + ip);
            }
        }, "lan-join").start();
    }

    private void run(Socket c) throws IOException {
        synchronized (this) {
            if (closed) {
                c.close();
                return;
            }
            socket = c;
            c.setTcpNoDelay(true);
            c.setSoTimeout(SILENCE_MS);
            out = c.getOutputStream();
        }
        listener.onConnected();
        try {
            BufferedReader in = new BufferedReader(new InputStreamReader(c.getInputStream(), "UTF-8"));
            StringBuilder line = new StringBuilder();
            int ch;
            while ((ch = in.read()) >= 0) {
                if (ch == '\n') {
                    if (!closed) listener.onMessage(line.toString());
                    line.setLength(0);
                } else {
                    line.append((char) ch);
                    if (line.length() > MAX_LINE) throw new IOException("mensaje demasiado largo");
                }
            }
            fail("El otro jugador se desconectó");
        } catch (SocketTimeoutException e) {
            fail("El otro jugador dejó de responder");
        } catch (IOException e) {
            fail("Se perdió la conexión");
        }
    }

    public synchronized void send(final String line) {
        if (closed || out == null) return;
        final OutputStream o = out;
        writer.execute(() -> {
            try {
                o.write((line + "\n").getBytes("UTF-8"));
                o.flush();
            } catch (IOException e) {
                fail("Se perdió la conexión");
            }
        });
    }

    /** Cierre voluntario: envía lo pendiente y no avisa al propio dispositivo. */
    public synchronized void close() {
        if (closed) return;
        closed = true;
        // La sala se libera ya, para poder crear otra inmediatamente.
        try { if (server != null) server.close(); } catch (IOException ignored) { }
        writer.execute(this::release);
        writer.shutdown();
    }

    private void fail(String reason) {
        synchronized (this) {
            if (closed) return;
            closed = true;
            writer.shutdown();
        }
        release();
        listener.onClosed(reason);
    }

    private synchronized void release() {
        try { if (server != null) server.close(); } catch (IOException ignored) { }
        try { if (socket != null) socket.close(); } catch (IOException ignored) { }
    }

    /** Direcciones IPv4 de la red local (Wi-Fi o punto de acceso), la Wi-Fi primero. */
    public static List<String> localIps() {
        List<String> first = new ArrayList<>();
        List<String> rest = new ArrayList<>();
        try {
            for (NetworkInterface n : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!n.isUp() || n.isLoopback()) continue;
                String name = n.getName();
                for (InetAddress a : Collections.list(n.getInetAddresses())) {
                    if (!(a instanceof Inet4Address) || !a.isSiteLocalAddress()) continue;
                    if (name.startsWith("wlan") || name.startsWith("ap") || name.startsWith("swlan")) first.add(a.getHostAddress());
                    else rest.add(a.getHostAddress());
                }
            }
        } catch (IOException ignored) { }
        first.addAll(rest);
        return first;
    }
}
