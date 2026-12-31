/** Una sala: saludo, latido, ping y reparto de mensajes. El anfitrión es el jugador 1. */
import { Lockstep } from "./lockstep";
import { PROTOCOL, parseNetMessage, type NetMessage } from "./protocol";
import { createTransport, type Transport } from "./transport";

export type LinkStatus = "idle" | "waiting" | "connecting" | "connected" | "closed";

export class LanSession {
  status: LinkStatus = "idle";
  role: 0 | 1 = 0;
  ips: string[] = [];
  error = "";
  pingMs = 0;
  lockstep: Lockstep | null = null;
  onChange: () => void = () => {};
  onMessage: (msg: NetMessage) => void = () => {};
  private transport: Transport | null = null;
  private beat: ReturnType<typeof setInterval> | null = null;
  /** Pasos que llegan antes de que este teléfono termine de abrir el combate. */
  private early: NetMessage[] = [];
  private lastPacket = 0;

  async host() {
    this.role = 0;
    this.open("waiting");
    try {
      this.ips = await this.transport!.host();
      this.onChange();
    } catch (e) {
      this.end(e instanceof Error ? e.message : "No se pudo crear la sala");
    }
  }

  async join(ip: string) {
    this.role = 1;
    this.open("connecting");
    try {
      await this.transport!.join(ip.trim().replace(/,/g, "."));
    } catch (e) {
      this.end(e instanceof Error ? e.message : "No se pudo unir");
    }
  }

  private open(status: LinkStatus) {
    this.close();
    this.status = status;
    this.error = "";
    this.ips = [];
    this.transport = createTransport({
      onOpen: () => {
        this.lastPacket=Date.now();
        this.send({ t: "hello", v: PROTOCOL });
        this.beat = setInterval(() => {
          if(Date.now()-this.lastPacket>30000){this.end("Sin respuesta del otro dispositivo. Vuelve a conectar.");return;}
          this.send({ t: "ping", at: Date.now() });
        }, 1000);
      },
      onData: (data) => this.receive(data),
      onClose: (reason) => this.end(reason),
    });
    this.onChange();
  }

  private receive(data: string) {
    const msg=parseNetMessage(data);
    if(!msg)return;
    if(this.status!=="connected"&&msg.t!=="hello"&&msg.t!=="bye")return;
    this.lastPacket=Date.now();
    if (msg.t === "hello") {
      if (msg.v !== PROTOCOL) return this.end("Los dos teléfonos deben tener la misma versión de la APK");
      this.status = "connected";
      this.onChange();
    } else if (msg.t === "ping") this.send({ t: "pong", at: msg.at });
    else if (msg.t === "pong") {
      this.pingMs = Math.max(0, Math.min(30000, Date.now() - msg.at));
      this.onChange();
    } else if (msg.t === "bye") this.end("El otro jugador salió de la sala");
    else if (msg.t === "in" || msg.t === "hash") {
      if (this.lockstep && this.lockstep.match === msg.m) this.lockstep.receive(msg);
      else if(!this.lockstep || msg.m>this.lockstep.match) {
        if(this.early.length<256)this.early.push(msg);
      }
    } else this.onMessage(msg);
  }

  send(msg: NetMessage) {
    this.transport?.send(JSON.stringify(msg));
  }

  /** Prepara la sincronización de un combate nuevo (mismo número y retraso en ambos). */
  startMatch(match: number, delay: number) {
    this.lockstep = new Lockstep(this.role, match, delay, (m) => this.send(m));
    for (const msg of this.early) this.lockstep.receive(msg);
    this.early = [];
  }

  endMatch() {
    this.lockstep = null;
    this.early = [];
  }

  /** Retraso de controles según la red: mínimo 4 pasos (~50 ms), máximo 12. */
  inputDelay(): number {
    return Math.max(4, Math.min(12, Math.ceil(this.pingMs / 2 / 13) + 3));
  }

  private end(reason: string) {
    this.close();
    this.status = "closed";
    this.error = reason;
    this.onChange();
  }

  close() {
    if (this.beat) clearInterval(this.beat);
    this.beat = null;
    this.transport?.close();
    this.transport = null;
    this.endMatch();
    this.status = "idle";
  }

  leave() {
    this.send({ t: "bye" });
    this.close();
  }
}
