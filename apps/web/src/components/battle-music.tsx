import { useEffect, useRef, useState } from 'react';
import './battle-music.css';
import { useLocation } from 'react-router-dom';

/** Kept above the routes so a track continues between battles. */
export function BattleMusic() {
  const { pathname } = useLocation();
  const audio = useRef<HTMLAudioElement>(null);
  const [track, setTrack] = useState<{ url: string; name: string } | null>(null);
  const [error, setError] = useState(false);
  const inBattle = /^\/summit(?:-|\/|$)/.test(pathname);
  useEffect(() => {
    if (!track) return;
    return () => URL.revokeObjectURL(track.url);
  }, [track]);
  useEffect(() => {
    if (!inBattle) audio.current?.pause();
  }, [inBattle]);
  return (
    <details className="battle-music" hidden={!inBattle}>
      <summary className="encore-focus-ring">Battle music{track ? `: ${track.name}` : ''}</summary>
      <p>Choose a track from your device. It loops across battles while you browse Summit.</p>
      <label>
        Choose music
        <input
          type="file"
          accept="audio/*"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            setError(false);
            setTrack({ url: URL.createObjectURL(file), name: file.name });
          }}
        />
      </label>
      <audio
        ref={audio}
        aria-label="Battle music playback"
        src={track?.url}
        controls
        loop
        onError={() => setError(true)}
      />
      {error ? <p role="alert">This track could not play. Try another audio file.</p> : null}
      <p>Music stays on your device. Encore's soundtrack will be selected later.</p>
    </details>
  );
}
