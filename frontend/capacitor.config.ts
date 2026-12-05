import type { CapacitorConfig } from "@capacitor/cli";

/**
 * The phone app is the built website packed into an Android app.
 * Settle `appId` before the first Play Store upload: it can never be changed after that.
 */
const config: CapacitorConfig = {
  appId: "app.exam.prep",
  appName: "Exam",
  webDir: "dist",
  android: { backgroundColor: "#f7f5f0" },
};

export default config;
