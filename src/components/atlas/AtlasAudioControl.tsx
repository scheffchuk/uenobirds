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
  type AtlasPlayback,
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

type AtlasAudioControlProps = {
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
};

const getIdleState = (): AudioControlState => "idle";

const STATE_ICONS = {
  idle: AudioLinesIcon,
  paused: AudioLinesIcon,
  loading: LoaderCircleIcon,
  error: RotateCcwIcon,
  playing: SquareIcon,
} as const;

function resolveAudioPresentation(
  unavailable: boolean,
  state: AudioControlState,
  labels: AtlasAudioLabels,
) {
  if (unavailable) {
    return { label: labels.unavailable, Icon: AudioLinesIcon };
  }
  const labelByState: Record<AudioControlState, string> = {
    idle: labels.play,
    paused: labels.play,
    loading: labels.loading,
    error: labels.retry,
    playing: labels.pause,
  };
  return { label: labelByState[state], Icon: STATE_ICONS[state] };
}

function resetAudioElement(audio: HTMLAudioElement): void {
  audio.pause();
  audio.currentTime = 0;
  audio.removeAttribute("src");
  audio.load();
}

function AudioTriggerButton({
  state,
  unavailable,
  labels,
  showTooltip,
  className,
  onClick,
}: {
  state: AudioControlState;
  unavailable: boolean;
  labels: AtlasAudioLabels;
  showTooltip: boolean;
  className?: string;
  onClick: () => void;
}) {
  const { label, Icon } = resolveAudioPresentation(unavailable, state, labels);
  const button = (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      disabled={unavailable || state === "loading"}
      aria-label={label}
      aria-busy={state === "loading"}
      title={showTooltip ? undefined : label}
      onClick={onClick}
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

  if (!showTooltip) return button;

  return (
    <Tooltip>
      <TooltipTrigger render={<span className="inline-flex" />}>
        {button}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

function SharedAtlasAudioControl({
  playback,
  slug,
  audioUrl,
  available,
  labels,
  showTooltip,
  className,
}: {
  playback: AtlasPlayback;
  slug: string;
  audioUrl?: string;
  available: boolean;
  labels: AtlasAudioLabels;
  showTooltip: boolean;
  className?: string;
}) {
  const state = useSyncExternalStore(
    useCallback(
      (listener) => playback.subscribe(slug, listener),
      [playback, slug],
    ),
    useCallback(() => playback.getState(slug), [playback, slug]),
    getIdleState,
  );

  useEffect(() => {
    return () => {
      playback.stopIfActive(slug);
    };
  }, [playback, slug]);

  const unavailable = !available || !audioUrl;
  const handleClick = useCallback(() => {
    if (unavailable || state === "loading") return;
    void playback.toggle(slug, audioUrl);
  }, [audioUrl, playback, slug, state, unavailable]);

  return (
    <AudioTriggerButton
      state={state}
      unavailable={unavailable}
      labels={labels}
      showTooltip={showTooltip}
      className={className}
      onClick={handleClick}
    />
  );
}

function LocalAtlasAudioControl({
  audioUrl,
  available,
  labels,
  showTooltip,
  className,
  onPlayRequest,
  onPause,
  onEnded,
  onError,
  onAudioElement,
}: {
  audioUrl?: string;
  available: boolean;
  labels: AtlasAudioLabels;
  showTooltip: boolean;
  className?: string;
  onPlayRequest?: (audio: HTMLAudioElement) => void;
  onPause?: () => void;
  onEnded?: () => void;
  onError?: () => void;
  onAudioElement?: (audio: HTMLAudioElement | null) => void;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const onAudioElementRef = useRef(onAudioElement);
  const playAttempt = useRef(0);
  const [state, setState] = useState<AudioControlState>("idle");

  useEffect(() => {
    onAudioElementRef.current = onAudioElement;
  }, [onAudioElement]);

  const registerAudio = useCallback((audio: HTMLAudioElement | null) => {
    audioRef.current = audio;
    onAudioElementRef.current?.(audio);
  }, []);

  useEffect(() => {
    return () => {
      const audio = audioRef.current;
      if (audio && (audio.getAttribute("src") || !audio.paused)) {
        playAttempt.current += 1;
        resetAudioElement(audio);
      }
      onAudioElementRef.current?.(null);
    };
  }, []);

  const unavailable = !available || !audioUrl;

  const handleClick = useCallback(async () => {
    const audio = audioRef.current;
    if (unavailable || state === "loading" || !audio) return;

    if (state === "playing") {
      playAttempt.current += 1;
      audio.pause();
      setState("paused");
      onPause?.();
      return;
    }

    if (state === "error") {
      resetAudioElement(audio);
      setState("idle");
    }

    onPlayRequest?.(audio);
    if (!audio.getAttribute("src")) {
      audio.src = audioUrl;
      audio.load();
    }
    const attempt = ++playAttempt.current;
    setState("loading");
    try {
      await audio.play();
      if (playAttempt.current === attempt) setState("playing");
    } catch {
      if (playAttempt.current === attempt) {
        setState("error");
        onError?.();
      }
    }
  }, [audioUrl, onError, onPause, onPlayRequest, state, unavailable]);

  return (
    <>
      <AudioTriggerButton
        state={state}
        unavailable={unavailable}
        labels={labels}
        showTooltip={showTooltip}
        className={className}
        onClick={() => void handleClick()}
      />
      <audio
        ref={registerAudio}
        preload="none"
        aria-hidden="true"
        onPlaying={() => setState("playing")}
        onPause={() => {
          playAttempt.current += 1;
          setState("paused");
        }}
        onEnded={() => {
          playAttempt.current += 1;
          const el = audioRef.current;
          if (el) {
            el.currentTime = 0;
            el.removeAttribute("src");
            el.load();
          }
          setState("idle");
          onEnded?.();
        }}
        onError={() => {
          playAttempt.current += 1;
          setState("error");
          onError?.();
        }}
      />
    </>
  );
}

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
}: AtlasAudioControlProps) {
  const playback = useAtlasPlayback();
  const hasLocalCallbacks = Boolean(
    onPlayRequest || onPause || onEnded || onError || onAudioElement,
  );

  if (playback && slug && !hasLocalCallbacks) {
    return (
      <SharedAtlasAudioControl
        playback={playback}
        slug={slug}
        audioUrl={audioUrl}
        available={available}
        labels={labels}
        showTooltip={showTooltip}
        className={className}
      />
    );
  }

  return (
    <LocalAtlasAudioControl
      audioUrl={audioUrl}
      available={available}
      labels={labels}
      showTooltip={showTooltip}
      className={className}
      onPlayRequest={onPlayRequest}
      onPause={onPause}
      onEnded={onEnded}
      onError={onError}
      onAudioElement={onAudioElement}
    />
  );
}
