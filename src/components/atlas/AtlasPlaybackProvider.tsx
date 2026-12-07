"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

export type AudioControlState =
  | "idle"
  | "loading"
  | "playing"
  | "paused"
  | "error";

export type AtlasPlayback = {
  subscribe: (slug: string, listener: () => void) => () => void;
  getState: (slug: string) => AudioControlState;
  toggle: (slug: string, audioUrl: string) => Promise<void>;
  stopIfActive: (slug: string) => void;
};

const AtlasPlaybackContext = createContext<AtlasPlayback | null>(null);

function resetAudioElement(audio: HTMLAudioElement): void {
  if (!audio.getAttribute("src") && audio.paused) return;
  audio.pause();
  audio.currentTime = 0;
  audio.removeAttribute("src");
  audio.load();
}

/**
 * Owns a single shared `<audio>` element for the entire Atlas list instead of
 * mounting one `<audio>` DOM node per bird card. Per-slug subscriptions ensure
 * playing/pausing only re-renders the 1–2 affected cards.
 */
class SharedAtlasAudioStore implements AtlasPlayback {
  private audio: HTMLAudioElement | null = null;
  private activeSlug: string | null = null;
  private activeState: AudioControlState = "idle";
  private playAttempt = 0;
  private resetting = false;
  private readonly listeners = new Map<string, Set<() => void>>();

  setAudioElement(audio: HTMLAudioElement | null): void {
    this.audio = audio;
  }

  subscribe = (slug: string, listener: () => void): (() => void) => {
    let bucket = this.listeners.get(slug);
    if (!bucket) {
      bucket = new Set();
      this.listeners.set(slug, bucket);
    }
    bucket.add(listener);
    return () => {
      bucket.delete(listener);
      if (bucket.size === 0) this.listeners.delete(slug);
    };
  };

  getState = (slug: string): AudioControlState => {
    return this.activeSlug === slug ? this.activeState : "idle";
  };

  private notify(slug: string | null): void {
    if (!slug) return;
    const bucket = this.listeners.get(slug);
    if (!bucket) return;
    for (const listener of bucket) listener();
  }

  private setActive(
    nextSlug: string | null,
    nextState: AudioControlState,
  ): void {
    const prevSlug = this.activeSlug;
    const prevState = this.activeState;
    if (prevSlug === nextSlug && prevState === nextState) return;
    this.activeSlug = nextSlug;
    this.activeState = nextState;
    if (prevSlug && prevSlug !== nextSlug) {
      this.notify(prevSlug);
    }
    this.notify(nextSlug);
  }

  private reset(audio: HTMLAudioElement): void {
    if (!audio.getAttribute("src") && audio.paused) return;
    this.resetting = true;
    try {
      resetAudioElement(audio);
    } finally {
      this.resetting = false;
    }
  }

  toggle = async (slug: string, audioUrl: string): Promise<void> => {
    const audio = this.audio;
    if (!audio) return;

    if (this.activeSlug === slug && this.activeState === "loading") return;

    if (this.activeSlug === slug && this.activeState === "playing") {
      this.playAttempt += 1;
      audio.pause();
      this.setActive(slug, "paused");
      return;
    }

    if (this.activeSlug === slug && this.activeState === "paused") {
      if (audio.getAttribute("src") !== audioUrl) {
        audio.src = audioUrl;
        audio.load();
      }
      const attempt = ++this.playAttempt;
      this.setActive(slug, "loading");
      try {
        await audio.play();
        if (this.playAttempt === attempt) {
          this.setActive(slug, "playing");
        }
      } catch {
        if (this.playAttempt === attempt) {
          this.setActive(slug, "error");
        }
      }
      return;
    }

    this.playAttempt += 1;
    this.reset(audio);
    audio.src = audioUrl;
    audio.load();
    const attempt = ++this.playAttempt;
    this.setActive(slug, "loading");
    try {
      await audio.play();
      if (this.playAttempt === attempt) {
        this.setActive(slug, "playing");
      }
    } catch {
      if (this.playAttempt === attempt) {
        this.setActive(slug, "error");
      }
    }
  };

  stopIfActive = (slug: string): void => {
    if (this.activeSlug !== slug) return;
    this.playAttempt += 1;
    if (this.audio) this.reset(this.audio);
    this.setActive(null, "idle");
  };

  handlePlaying = (): void => {
    if (this.activeSlug) {
      this.setActive(this.activeSlug, "playing");
    }
  };

  handlePause = (): void => {
    if (this.resetting) return;
    if (this.activeSlug && this.activeState === "playing") {
      this.playAttempt += 1;
      this.setActive(this.activeSlug, "paused");
    }
  };

  handleEnded = (): void => {
    this.playAttempt += 1;
    if (this.audio) this.reset(this.audio);
    this.setActive(null, "idle");
  };

  handleError = (): void => {
    if (this.resetting || !this.activeSlug) return;
    this.playAttempt += 1;
    this.setActive(this.activeSlug, "error");
  };

  dispose(): void {
    this.playAttempt += 1;
    if (this.audio) this.reset(this.audio);
    this.activeSlug = null;
    this.activeState = "idle";
  }
}

export function AtlasPlaybackProvider({ children }: { children: ReactNode }) {
  const [store] = useState(() => new SharedAtlasAudioStore());

  useEffect(() => {
    return () => {
      store.dispose();
    };
  }, [store]);

  return (
    <AtlasPlaybackContext.Provider value={store}>
      {children}
      <audio
        ref={(el) => store.setAudioElement(el)}
        preload="none"
        aria-hidden="true"
        onPlaying={store.handlePlaying}
        onPause={store.handlePause}
        onEnded={store.handleEnded}
        onError={store.handleError}
      />
    </AtlasPlaybackContext.Provider>
  );
}

export function useAtlasPlayback(): AtlasPlayback | null {
  return useContext(AtlasPlaybackContext);
}
