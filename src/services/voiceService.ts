import type { LocaleCode } from "../types";

export type VoiceErrorKind = "unsupported" | "denied" | "no-device" | "error";

export interface VoiceCallbacks {
  onStart: () => void;
  onInterim: (text: string) => void;
  onFinal: (text: string) => void;
  onLevel: (rms: number) => void;
  onStop: () => void;
  onError: (kind: VoiceErrorKind) => void;
}

interface SpeechRecognitionEventLike {
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [altIndex: number]: { transcript: string };
    };
  };
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

const LANG_MAP: Record<LocaleCode, string> = {
  "zh-CN": "zh-CN",
  "zh-TW": "zh-TW",
  en: "en-US",
  ja: "ja-JP",
};

/**
 * 浏览器原生语音输入与实时声波分析（Web Speech API + Web Audio API）。
 * 合规底线：仅在用户主动点击后启动，随时可停止，拒绝/无设备/不支持时平滑降级文本输入。
 */
export class VoiceInputService {
  private recognition: SpeechRecognitionLike | null = null;
  private audioCtx: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private levelTimer: number | undefined;
  private active = false;

  get isListening(): boolean {
    return this.active;
  }

  get isSupported(): boolean {
    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    return Boolean(win.SpeechRecognition || win.webkitSpeechRecognition);
  }

  async start(locale: LocaleCode, cb: VoiceCallbacks): Promise<void> {
    if (this.active) {
      this.stop();
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const RecognitionCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!RecognitionCtor) {
      cb.onError("unsupported");
      return;
    }

    // Request microphone explicitly on user gesture for real waveform + permission check
    if (navigator.mediaDevices?.getUserMedia) {
      try {
        this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        this.startAudioMeter(this.stream, cb.onLevel);
      } catch (err) {
        const name = (err as { name?: string })?.name ?? "";
        if (name === "NotAllowedError" || name === "PermissionDeniedError" || name === "SecurityError") {
          cb.onError("denied");
        } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
          cb.onError("no-device");
        } else {
          cb.onError("error");
        }
        this.cleanupMedia();
        return;
      }
    }

    try {
      const rec = new RecognitionCtor();
      rec.lang = LANG_MAP[locale];
      rec.interimResults = true;
      rec.continuous = false;
      rec.maxAlternatives = 1;

      rec.onstart = () => {
        this.active = true;
        cb.onStart();
      };

      rec.onresult = (event) => {
        let interim = "";
        let finalText = "";
        for (let i = 0; i < event.results.length; i++) {
          const item = event.results[i];
          const text = item?.[0]?.transcript ?? "";
          if (item.isFinal) finalText += text;
          else interim += text;
        }
        if (interim) cb.onInterim(interim);
        if (finalText.trim()) cb.onFinal(finalText.trim());
      };

      rec.onerror = (event) => {
        const code = event.error ?? "";
        this.cleanupAll();
        if (code === "not-allowed" || code === "service-not-allowed") {
          cb.onError("denied");
        } else if (code === "audio-capture") {
          cb.onError("no-device");
        } else if (code !== "aborted") {
          cb.onError("error");
        }
        cb.onStop();
      };

      rec.onend = () => {
        const wasActive = this.active;
        this.cleanupAll();
        if (wasActive) cb.onStop();
      };

      this.recognition = rec;
      rec.start();
    } catch {
      this.cleanupAll();
      cb.onError("error");
    }
  }

  stop(): void {
    const rec = this.recognition;
    this.cleanupAll();
    try {
      rec?.stop();
    } catch {
      // Ignore already stopped
    }
  }

  private startAudioMeter(stream: MediaStream, onLevel: (rms: number) => void): void {
    try {
      const ctx = new AudioContext();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      this.audioCtx = ctx;
      this.levelTimer = window.setInterval(() => {
        if (!this.active) return;
        analyser.getByteTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) {
          const v = (data[i] - 128) / 128;
          sum += v * v;
        }
        const rms = Math.min(1, Math.sqrt(sum / data.length) * 3.5);
        onLevel(rms);
      }, 60);
    } catch {
      // Audio meter is enhancement only
    }
  }

  private cleanupMedia(): void {
    if (this.levelTimer !== undefined) {
      clearInterval(this.levelTimer);
      this.levelTimer = undefined;
    }
    if (this.stream) {
      for (const track of this.stream.getTracks()) track.stop();
      this.stream = null;
    }
    if (this.audioCtx) {
      void this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
  }

  private cleanupAll(): void {
    this.active = false;
    this.recognition = null;
    this.cleanupMedia();
  }
}
