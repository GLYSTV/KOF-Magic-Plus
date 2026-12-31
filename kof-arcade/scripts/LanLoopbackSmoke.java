package com.glystv.kofarcade;
import java.net.ServerSocket;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
public final class LanLoopbackSmoke {
  static final class Probe implements LanSocket.Listener {
    final CountDownLatch connected = new CountDownLatch(1), message = new CountDownLatch(1);
    final AtomicReference<String> received = new AtomicReference<>();
    public void onConnected(){connected.countDown();}
    public void onMessage(String line){received.set(line);message.countDown();}
    public void onClosed(String reason){}
  }
  private static void check(boolean value, String detail){if(!value)throw new AssertionError(detail);}
  public static void main(String[] args) throws Exception {
    int port;
    try(ServerSocket reservation = new ServerSocket(0)){port=reservation.getLocalPort();}
    Probe a=new Probe(),b=new Probe();
    LanSocket host=new LanSocket(a),guest=new LanSocket(b);
    try {
      host.host(port);guest.join("127.0.0.1",port);
      check(a.connected.await(5,TimeUnit.SECONDS)&&b.connected.await(5,TimeUnit.SECONDS),"Conexión TCP");
      host.send("{\"t\":\"hello\",\"v\":13}");
      guest.send("{\"t\":\"ping\",\"at\":1}");
      check(a.message.await(5,TimeUnit.SECONDS)&&b.message.await(5,TimeUnit.SECONDS),"Intercambio");
      check(a.received.get().contains("ping")&&b.received.get().contains("hello"),"Mensajes íntegros");
      System.out.println("OK Java TCP: conexión y comunicación bidireccional por loopback.");
    } finally {host.close();guest.close();}
  }
}
