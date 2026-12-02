import { useState } from "react";

const clockPattern = /^(?:\d{1,2}:)?\d{2}:\d{2}$/;

function displayedSeconds(value: string) {
  return value.split(":").reduce((seconds, part) => seconds * 60 + Number(part), 0);
}

type Frame = {
  value: string;
  playing: boolean;
  previous?: string;
};

export function FlipClock({ value, playing, id }: {
  value: string;
  playing: boolean;
  id?: string;
}) {
  const [frame, setFrame] = useState<Frame>({ value, playing });
  const numeric = clockPattern.test(value);
  if (frame.value !== value || frame.playing !== playing) {
    const tick = playing && frame.playing && numeric &&
      value.length === frame.value.length && clockPattern.test(frame.value) &&
      displayedSeconds(frame.value) - displayedSeconds(value) === 1;
    setFrame({ value, playing, previous: tick ? frame.value : undefined });
  }

  if (!numeric) return <span id={id} className="flip-clock-plain">{value}</span>;

  return (
    <span className="flip-clock" data-value={value}>
      <i id={id} className="flip-clock-readable">{value}</i>
      <i className="flip-clock-face" aria-hidden="true">
        {Array.from(value, (digit, index) => {
          if (digit === ":") return <i key={index} className="flip-clock-separator" />;
          const previous = frame.previous?.[index];
          return (
            <i key={index} className="flip-clock-digit" data-digit={digit}>
              {previous && previous !== digit && (
                <i key={value} className="flip-clock-turn" data-previous={previous}>
                  <i className="flip-clock-leaf" data-previous={previous} data-next={digit} />
                </i>
              )}
            </i>
          );
        })}
      </i>
    </span>
  );
}
