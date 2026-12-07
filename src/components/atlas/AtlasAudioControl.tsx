"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  AudioLinesIcon,
  LoaderCircleIcon,
  RotateCcwIcon,
  SquareIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  useAtlasPlayback,
  type AudioControlState,
} from "@/components/atlas/AtlasPlaybackProvider";
import { cn } from "@/lib/utils";

export type AtlasAudioLabels = {
  play: string;
  pause: string;
  loading: string;
  retry: string;
  unavailable: string;
};

const noopSubscribe = () => () => {};
const getIdleState = (): AudioControlState => "idle";

export function AtlasAudioControl({
  slug,
  audioUrl,
  available,
  labels,
  showTooltip = true,
  className,
  onPlayRequest,
  onPause,
  onEnded,
  onError,
  onAudioElement,
}: {
  slug?: string;
  audioUrl?: string;
  available: boolean;
  labels: AtlasAudioLabels;
  showTooltip?: boolean;
  className?: string;
  onPlayRequest?: (audio: HTMLAudioElement) => void;
  onPause?: () => void;
  onEnded?: () => void;
  onError?: () => void;
  onAudioElement?: (audio: HTMLAudioElement | null) => void;
}) {
  const playback = useAtlasPlayback();
  const useSharedPlayer = Boolean(
    playback &&
      slug &&
      !onPlayRequest &&
      !onPause &&
      !onEnded &&
      !onError &&
      !onAudioElement,
  );

  const sharedState = useSyncExternalStore(
    useCallback(
      (listener) =>
        useSharedPlayer && playback && slug
          ? playback.subscribe(slug, listener)
          : noopSubscribe(),
      [playback, slug, useSharedPlayer],
    ),
    useCallback(
      () =>
        useSharedPlayer && playback && slug
          ? playback.getState(slug)
          : getIdleState(),
      [playback, slug, useSharedPlayer],
    ),
    getIdleState,
  );

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const onAudioElementRef = useRef(onAudioElement);
  const playAttempt = useRef(0);
  const [localState, setLocalState] = useState<AudioControlState>("idle");

  useEffect(() => {
    onAudioElementRef.current = onAudioElement;
  }, [onAudioElement]);

  const registerAudio = useCallback((audio: HTMLAudioElement | null) => {
    audioRef.current = audio;
    onAudioElementRef.current?.(audio);
  }, []);

  useEffect(() => {
    if (useSharedPlayer && playback && slug) {
      return () => {
        playback.stopIfActive(slug);
      };
    }
    return () => {
      const audio = audioRef.current;
      if (audio && (audio.getAttribute("src") || !audio.paused)) {
        playAttempt.current += 1;
        audio.pause();
        audio.currentTime = 0;
        audio.removeAttribute("src");
        audio.load();
      }
      onAudioElementRef.current?.(null);
    };
  }, [playback, slug, useSharedPlayer]);

  const resetSource = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.pause();
    audio.currentTime = 0;
    audio.removeAttribute("src");
    audio.load();
  }, []);

  const state = useSharedPlayer ? sharedState : localState;

  const handleClick = useCallback(async () => {
    if (!available || !audioUrl || state === "loading") return;

    if (useSharedPlayer && playback && slug) {
      await playback.toggle(slug, audioUrl);
      return;
    }

    const audio = audioRef.current;
    if (!audio) return;

    if (state === "playing") {
      playAttempt.current += 1;
      audio.pause();
      setLocalState("paused");
      onPause?.();
      return;
    }

    if (state === "error") {
      resetSource();
      setLocalState("idle");
    }

    onPlayRequest?.(audio);
    if (!audio.getAttribute("src")) {
      audio.src = audioUrl;
      audio.load();
    }
    const attempt = ++playAttempt.current;
    setLocalState("loading");
    try {
      await audio.play();
      if (playAttempt.current === attempt) setLocalState("playing");
    } catch {
      if (playAttempt.current === attempt) {
        setLocalState("error");
        onError?.();
      }
    }
  }, [
    audioUrl,
    available,
    onError,
    onPause,
    onPlayRequest,
    playback,
    resetSource,
    slug,
    state,
    useSharedPlayer,
  ]);

  const unavailable = !available || !audioUrl;
  const label = unavailable
    ? labels.unavailable
    : state === "loading"
      ? labels.loading
      : state === "error"
        ? labels.retry
        : state === "playing"
          ? labels.pause
          : labels.play;
  const Icon =
    unavailable
      ? AudioLinesIcon
      : state === "loading"
        ? LoaderCircleIcon
        : state === "error"
          ? RotateCcwIcon
          : state === "playing"
            ? SquareIcon
            : AudioLinesIcon;

  const button = (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      disabled={unavailable || state === "loading"}
      aria-label={label}
      aria-busy={state === "loading"}
      title={showTooltip ? undefined : label}
      onClick={() => void handleClick()}
      className={cn("size-10 text-ink-soft hover:text-ink", className)}
    >
      <Icon
        aria-hidden
        className={
          state === "loading"
            ? "animate-[spin_650ms_linear_infinite] motion-reduce:animate-[spin_1500ms_linear_infinite]"
            : undefined
        }
      />
    </Button>
  );

  const audio = useSharedPlayer ? null : (
    <audio
      ref={registerAudio}
      preload="none"
      aria-hidden="true"
      onPlaying={() => setLocalState("playing")}
      onPause={() => {
        playAttempt.current += 1;
        setLocalState("paused");
      }}
      onEnded={() => {
        playAttempt.current += 1;
        const el = audioRef.current;
        if (el) {
          el.currentTime = 0;
          el.removeAttribute("src");
          el.load();
        }
        setLocalState("idle");
        onEnded?.();
      }}
      onError={() => {
        playAttempt.current += 1;
        setLocalState("error");
        onError?.();
      }}
    />
  );

  if (!showTooltip) {
    return (
      <>
        {button}
        {audio}
      </>
    );
  }

  return (
    <>
      <Tooltip>
        <TooltipTrigger render={<span className="inline-flex" />}>
          {button}
        </TooltipTrigger>
        <TooltipContent>{label}</TooltipContent>
      </Tooltip>
      {audio}
    </>
  );
}
