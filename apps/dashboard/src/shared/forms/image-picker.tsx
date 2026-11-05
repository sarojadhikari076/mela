'use client';

import { ArrowUpFromLine, Picture, TrashBin } from '@gravity-ui/icons';
import { Button, Paragraph, Spinner } from '@heroui/react';
import { IMAGE_CONTENT_TYPES, MAX_IMAGE_BYTES } from '@ticketpulse/contracts';
import Image from 'next/image';
import { useState, type ReactNode } from 'react';
import { DropZone, FileTrigger, isFileDropItem } from 'react-aria-components';

import { ImageUploadError } from '../../lib/browser/upload-image';

const UNREACHABLE = "We couldn't save that. Check your connection and try again.";
const LIMITS = `JPEG, PNG or WebP, up to ${String(MAX_IMAGE_BYTES / (1024 * 1024))} MB`;

export type PickButtonProps = {
  children: ReactNode;
  isDisabled: boolean;
  onFile: (file: File) => void;
};

function PickButton({ children, isDisabled, onFile }: PickButtonProps) {
  return (
    <FileTrigger
      acceptedFileTypes={[...IMAGE_CONTENT_TYPES]}
      onSelect={(files) => {
        const file = files?.[0];

        if (file) {
          onFile(file);
        }
      }}
    >
      <Button isDisabled={isDisabled} size="sm" variant="secondary">
        <ArrowUpFromLine aria-hidden />
        {children}
      </Button>
    </FileTrigger>
  );
}

export type ImagePickerProps = {
  label: string;
  description: string;
  imageUrl: string | null;
  /** The preview's height. It follows the image's use, such as a square for a logo. */
  previewClassName?: string;
  onFile: (file: File) => Promise<void>;
  onRemove: () => Promise<void>;
};

/**
 * One image, by dragging or choosing a file. `onFile` and `onRemove` do the saving, and this shows
 * how that went. Follows the layout of HeroUI Pro's Drop Zone.
 */
export function ImagePicker({
  label,
  description,
  imageUrl,
  previewClassName = 'h-32',
  onFile,
  onRemove,
}: ImagePickerProps) {
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(work: () => Promise<void>) {
    setIsBusy(true);
    setError(null);

    try {
      await work();
    } catch (problem) {
      setError(problem instanceof ImageUploadError ? problem.message : UNREACHABLE);
    } finally {
      setIsBusy(false);
    }
  }

  const pick = (file: File) => {
    void run(() => onFile(file));
  };

  return (
    <div className="flex flex-col gap-2" role="group" aria-label={label}>
      <div className="flex flex-col gap-0.5">
        <span className="text-sm font-medium">{label}</span>
        <span className="text-xs text-muted">{description}</span>
      </div>

      <DropZone
        aria-label={`Drop ${label}`}
        className="relative flex flex-col items-center justify-center gap-2 overflow-hidden rounded-2xl border border-dashed border-separator p-4 text-center data-[drop-target]:border-accent"
        getDropOperation={(types) =>
          IMAGE_CONTENT_TYPES.some((type) => types.has(type)) ? 'copy' : 'cancel'
        }
        isDisabled={isBusy}
        onDrop={({ items }) => {
          void items.find(isFileDropItem)?.getFile().then(pick);
        }}
      >
        {imageUrl ? (
          <div className={`relative w-full ${previewClassName}`}>
            <Image fill unoptimized alt={label} className="object-contain" src={imageUrl} />
          </div>
        ) : (
          <>
            <Picture aria-hidden className="text-muted" />
            <Paragraph size="sm" className="text-muted">
              Drag an image here. {LIMITS}.
            </Paragraph>
          </>
        )}
        <div className="flex items-center gap-2">
          <PickButton isDisabled={isBusy} onFile={pick}>
            {imageUrl ? 'Replace' : 'Choose image'}
          </PickButton>
          {imageUrl && (
            <Button
              isDisabled={isBusy}
              size="sm"
              variant="ghost"
              onPress={() => {
                void run(onRemove);
              }}
            >
              <TrashBin aria-hidden />
              Remove
            </Button>
          )}
          {isBusy && <Spinner aria-label="Uploading" size="sm" />}
        </div>
      </DropZone>

      {error && (
        <Paragraph size="sm" className="text-danger" role="alert">
          {error}
        </Paragraph>
      )}
    </div>
  );
}
