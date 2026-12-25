import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.glystv.kofarcade",
  appName: "Magic Battle Arena",
  webDir: "dist",
  bundledWebRuntime: false,
  android: {
    backgroundColor: "#000000",
    allowMixedContent: false
  }
};

export default config;
