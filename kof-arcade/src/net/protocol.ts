/** Súbelo si cambia el combate o los mensajes: dos APK distintas no deben mezclarse. */
export const PROTOCOL = 11;

export type NetMessage =
  | { t: "hello"; v: number }
  | { t: "pick"; team: string[] }
  | { t: "start"; match: number; teams: [string[], string[]]; stage: string; delay: number }
  | { t: "in"; m: number; f: number; h: number; p: number }
  | { t: "hash"; m: number; f: number; x: string }
  | { t: "ping"; at: number }
  | { t: "pong"; at: number }
  | { t: "rematch" }
  | { t: "lobby" }
  | { t: "bye" };
