'use client';

import { Paragraph } from '@heroui/react';
import jsQR from 'jsqr';
import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'use-intl';

/** Often enough to feel instant, and few enough that a cheap phone stays cool. */
const FRAME_MS = 120;
const MAX_WIDTH = 720;

/** What each refusal the browser gives for the camera is called in `camera`. */
const CAMERA_PROBLEMS = { NotAllowedError: 'blocked', NotFoundError: 'missing' } as const;

type CameraProblem = 'blocked' | 'missing' | 'failed';

const isKnownRefusal = (name: string): name is keyof typeof CAMERA_PROBLEMS =>
  name in CAMERA_PROBLEMS;

export type CameraReaderProps = {
  isPaused: boolean;
  onCode: (code: string) => void;
};

/** Reads QR codes from the back camera, until `isPaused` while a result is on screen. */
export function CameraReader({ isPaused, onCode }: CameraReaderProps) {
  const t = useTranslations('camera');
  const video = useRef<HTMLVideoElement>(null);
  const paused = useRef(isPaused);
  const latestOnCode = useRef(onCode);
  const [problem, setProblem] = useState<CameraProblem | null>(null);

  useEffect(() => {
    paused.current = isPaused;
    latestOnCode.current = onCode;
  });

  useEffect(() => {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d', { willReadFrequently: true });
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let isStopped = false;

    function read() {
      const element = video.current;

      if (!isStopped && !paused.current && context && element && element.videoWidth > 0) {
        const scale = Math.min(1, MAX_WIDTH / element.videoWidth);

        canvas.width = Math.round(element.videoWidth * scale);
        canvas.height = Math.round(element.videoHeight * scale);
        context.drawImage(element, 0, 0, canvas.width, canvas.height);

        const { data, width, height } = context.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(data, width, height, { inversionAttempts: 'dontInvert' });

        if (code?.data) {
          latestOnCode.current(code.data);
        }
      }

      if (!isStopped) {
        timer = setTimeout(read, FRAME_MS);
      }
    }

    async function start() {
      try {
        const opened = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
          audio: false,
        });

        if (isStopped) {
          opened.getTracks().forEach((track) => {
            track.stop();
          });
          return;
        }

        stream = opened;

        if (video.current) {
          video.current.srcObject = opened;
          await video.current.play();
        }

        read();
      } catch (error) {
        // `mediaDevices` doesn't exist at all on a plain http address.
        setProblem(
          error instanceof DOMException && isKnownRefusal(error.name)
            ? CAMERA_PROBLEMS[error.name]
            : 'failed',
        );
      }
    }

    void start();

    return () => {
      isStopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((track) => {
        track.stop();
      });
    };
  }, []);

  return (
    <div className="relative min-h-0 flex-1 overflow-hidden bg-background">
      <video
        ref={video}
        aria-label={t('view')}
        className="absolute inset-0 size-full object-cover"
        muted
        playsInline
      />
      {problem ? (
        <Paragraph className="absolute inset-0 flex items-center justify-center p-6 text-center text-lg">
          {t(problem)}
        </Paragraph>
      ) : (
        <div
          aria-hidden
          className="absolute top-1/2 left-1/2 aspect-square w-3/5 max-w-72 -translate-x-1/2 -translate-y-1/2 rounded-2xl border-4 border-white/80"
        />
      )}
    </div>
  );
}
