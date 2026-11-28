export const VOICE_EVENT = "profile-voice";

export type VoiceTrack = {
  id: string;
  label: string;
  target: string;
  text: string;
};

export const voiceTracks: VoiceTrack[] = [
  {
    id: "intro",
    label: "Intro",
    target: "#top",
    text: "I'm Sai Chakravarthi, a software engineer at bigbasket in Bengaluru. I build backend systems, mostly in Python, Django, and Node.",
  },
  {
    id: "work",
    label: "Work",
    target: "#work",
    text: "Three pieces of work. Stitch is the report engine I lead. It runs thousands of reports a day, and keeps access with the right people. Vision is five production services I look after. Notifications send each finished report by email and push.",
  },
  {
    id: "about",
    label: "About",
    target: "#about",
    text: "I build the systems behind real-time decisions for vendors across India's largest online grocery. Seven years at bigbasket. Five services. Thousands of report runs a day.",
  },
  {
    id: "experience",
    label: "Experience",
    target: "#experience",
    text: "I joined bigbasket in 2019, on the business side. Then technical operations. Since 2023, I have been building Stitch and the Vision services.",
  },
  {
    id: "contact",
    label: "Contact",
    target: "#contact",
    text: "I'm open to backend roles, and to a quiet conversation. Email me, or find me on LinkedIn.",
  },
];

export function requestVoice(id = "intro") {
  window.dispatchEvent(new CustomEvent(VOICE_EVENT, { detail: { id } }));
}

export function stopVoice() {
  window.dispatchEvent(new CustomEvent(VOICE_EVENT, { detail: { id: "stop" } }));
}
