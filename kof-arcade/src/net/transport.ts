/** Acceso al plugin nativo LanLink (ver native/android). */
import { Capacitor, registerPlugin } from "@capacitor/core";

interface LanEvent {
  session: number;
  type: "open" | "data" | "close";
  data: string;
}

interface LanLinkPlugin {
  host(o: { session: number }): Promise<{ ips: string[] }>;
  join(o: { session: number; ip: string }): Promise<void>;
  send(o: { data: string }): Promise<void>;
  close(): Promise<void>;
  addListener(name: "lan", cb: (e: LanEvent) => void): Promise<{ remove: () => Promise<void> }>;
}

const LanLink = registerPlugin<LanLinkPlugin>("LanLink");

/** Solo la APK puede abrir una sala: un navegador no puede recibir conexiones. */
export const lanAvailable = () => Capacitor.isNativePlatform();

export interface Transport {
  host(): Promise<string[]>;
  join(ip: string): Promise<void>;
  send(data: string): void;
  close(): void;
}

export interface TransportEvents {
  onOpen: () => void;
  onData: (data: string) => void;
  onClose: (reason: string) => void;
}

let nextSession = 1;

export function createTransport(events: TransportEvents): Transport {
  const session = nextSession++;
  let closed = false;
  const listener = LanLink.addListener("lan", (e) => {
    if (closed || e.session !== session) return;
    if (e.type === "open") events.onOpen();
    else if (e.type === "data") events.onData(e.data);
    else events.onClose(e.data);
  });
  return {
    async host() {
      await listener;
      return (await LanLink.host({ session })).ips;
    },
    async join(ip) {
      await listener;
      await LanLink.join({ session, ip });
    },
    send(data) {
      if (!closed) void LanLink.send({ data });
    },
    close() {
      if (closed) return;
      closed = true;
      void LanLink.close();
      void listener.then((l) => l.remove());
    },
  };
}
