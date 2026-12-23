import type { Metadata } from "next";
import { Poppins, Roboto } from "next/font/google";
import ActivityHeader from "../activity-header";
import SpeedTest from "./speed-test";

// Web fonts offered in the speed test's "Font style" setting.
// They are only downloaded when the user picks them (preload: false).
const roboto = Roboto({ subsets: ["latin"], variable: "--font-roboto", preload: false });
const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-poppins",
  preload: false,
});

export const metadata: Metadata = {
  title: "Speed test — TypingPro",
  description: "Check your typing speed with a 30 second to 5 minute test.",
};

export default function SpeedTestPage() {
  return (
    <main className={`learn-page wide-page speed-page ${roboto.variable} ${poppins.variable}`}>
      <ActivityHeader
        backHref="/learn"
        backLabel="Levels"
        eyebrow="HOW FAST ARE YOU?"
        title="Speed test"
        description="Type the text as fast and as accurately as you can. Mistakes stay red until you fix them with Backspace. Your speed counts only correct characters."
      />
      <SpeedTest />
    </main>
  );
}
