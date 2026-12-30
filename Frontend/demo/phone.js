// The simulated phone: ringer, camera, microphone and notifications.
import { ringtone } from "./sound.js";

const $ = (id) => document.getElementById(id);
const CALL_LENGTH = 6000;
const DEMO_CALL_LENGTH = 3000;

export class Phone {
  constructor({ onLog, soundOn }) {
    this.onLog = onLog;
    this.soundOn = soundOn;
    this.limits = { silent: null, camera: null, mic: null };
    this.screen = "home";
    this.photos = 0;

    $("open-camera").addEventListener("click", () => this.openCamera());
    $("close-camera").addEventListener("click", () => this.show("home"));
    $("shutter").addEventListener("click", () => this.takePhoto());
    $("decline").addEventListener("click", () => this.endCall());
    $("real-camera").addEventListener("click", () => this.useRealCamera());
    this.render();
  }

  /** Apply the rules of the zones the phone is in. Each value is a zone name or null. */
  setLimits(limits) {
    const before = this.limits;
    this.limits = limits;
    if (limits.camera && !before.camera) {
      this.stopRealCamera();
      if (this.screen === "camera") this.onLog(`Camera closed by ${limits.camera}`, "block");
    }
    if (limits.silent && !before.silent && this.screen === "call") {
      ringtone.stop();
      this.onLog(`Ringing stopped by ${limits.silent}`, "block");
    }
    if (!limits.silent && before.silent && this.screen === "call" && this.audible) ringtone.start();
    this.render();
  }

  show(screen) {
    if (this.screen === "camera" && screen !== "camera") this.stopRealCamera();
    this.screen = screen;
    this.render();
  }

  render() {
    const { silent, camera, mic } = this.limits;
    const phone = $("phone");
    phone.dataset.screen = this.screen;
    phone.dataset.silent = Boolean(silent);
    phone.dataset.camera = camera ? "blocked" : "allowed";
    phone.dataset.mic = mic ? "blocked" : "allowed";
    phone.dataset.ringing = this.screen === "call" && !silent;

    $("ringer-state").textContent = silent ? "Silent" : "On";
    $("camera-state").textContent = camera ? "Blocked" : "Allowed";
    $("mic-state").textContent = mic ? "Blocked" : "Allowed";
    $("blocked-by").textContent = camera ? `${camera} doesn't allow photos. The camera works again when you leave.` : "";
    $("call-state").textContent = silent ? `Kept silent by ${silent}` : "Ringing";
    $("home-screen").inert = this.screen !== "home";
    $("camera-screen").inert = this.screen !== "camera";
    $("call-screen").inert = this.screen !== "call";
    $("shutter").disabled = Boolean(camera);
    $("real-camera").hidden = Boolean(camera) || Boolean(this.stream);
  }

  notify(title, body, blocked) {
    const card = document.createElement("li");
    card.className = blocked ? "blocked" : "";
    const heading = document.createElement("strong");
    heading.textContent = title;
    const text = document.createElement("span");
    text.textContent = body;
    card.append(heading, text);
    $("notifications").prepend(card);
    while ($("notifications").children.length > 2) $("notifications").lastChild.remove();
  }

  openCamera() {
    if (this.screen === "call") return;
    this.show("camera");
    this.onLog(this.limits.camera ? `Camera refused by ${this.limits.camera}` : "Camera opened", this.limits.camera && "block");
  }

  takePhoto() {
    if (this.limits.camera) return;
    this.photos++;
    $("photo-count").textContent = this.photos === 1 ? "1 photo" : `${this.photos} photos`;
    $("flash").getAnimations().forEach((animation) => animation.cancel());
    $("flash").animate([{ opacity: 0.9 }, { opacity: 0 }], { duration: 350 });
    this.onLog("Photo taken");
  }

  async useRealCamera() {
    $("camera-help").textContent = "";
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false });
      // The phone may have entered a zone while the browser was asking.
      if (this.screen !== "camera" || this.limits.camera) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      this.stream = stream;
      $("video").srcObject = stream;
      $("video").hidden = false;
      this.render();
    } catch {
      $("camera-help").textContent = "Your camera didn't open. Allow it in the browser's site settings.";
    }
  }

  stopRealCamera() {
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = null;
    $("video").srcObject = null;
    $("video").hidden = true;
    $("camera-help").textContent = "";
  }

  /** `audible` is false for the calls the demo makes by itself. */
  ring(audible) {
    if (this.screen === "call") return;
    this.audible = audible && this.soundOn();
    this.show("call");
    const { silent } = this.limits;
    if (!silent && this.audible) ringtone.start();
    this.onLog(silent ? `Call kept silent by ${silent}` : "Phone rang", silent && "block");
    clearTimeout(this.callTimer);
    this.callTimer = setTimeout(() => this.endCall(), audible ? CALL_LENGTH : DEMO_CALL_LENGTH);
  }

  endCall() {
    clearTimeout(this.callTimer);
    ringtone.stop();
    if (this.screen === "call") this.show("home");
  }
}
