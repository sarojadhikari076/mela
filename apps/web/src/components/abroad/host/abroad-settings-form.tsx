'use client';

import {
  Button,
  Description,
  FieldError,
  Form,
  Input,
  Label,
  Switch,
  TextArea,
  TextField,
} from '@heroui/react';
import { attempt, familyAbroadControllerSave } from '@mela/api-client';
import {
  SAGUN_NOTE_MAX_LENGTH,
  STREAM_URL_MAX_LENGTH,
  abroadSettingsSchema,
  streamUrlOf,
  type AbroadSettings,
} from '@mela/contracts';
import { Problem } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { browserApi } from '../../../lib/browser-api';
import { useProblemText } from '../../../lib/use-problem-text';
import { familyHeaders } from '../../family/family-session';

export type AbroadSettingsFormProps = {
  bookingId: string;
  token: string;
  settings: AbroadSettings;
  onSaved: (settings: AbroadSettings) => void;
};

/** Whether the page is open, the stream's link and how to send sagun, saved together. */
export function AbroadSettingsForm({
  bookingId,
  token,
  settings,
  onSaved,
}: AbroadSettingsFormProps) {
  const t = useTranslations('abroad.host');
  const problemText = useProblemText();
  const [isOpen, setOpen] = useState(settings.isOpen);
  const [stream, setStream] = useState(settings.streamUrl ?? '');
  const [note, setNote] = useState(settings.sagunNote ?? '');
  const [said, setSaid] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [isPending, setPending] = useState(false);
  const isStreamBad = stream.trim() !== '' && streamUrlOf(stream) === null;

  async function save() {
    if (isStreamBad) {
      return;
    }

    setPending(true);
    setSaid('');

    const body = { isOpen, streamUrl: stream.trim(), sagunNote: note };
    const result = await attempt(() =>
      familyAbroadControllerSave({
        client: browserApi,
        path: { bookingId },
        headers: familyHeaders(token),
        body,
      }),
    );

    setPending(false);

    if (result.ok) {
      setProblem(null);
      setSaid(t('saved'));
      onSaved(abroadSettingsSchema.parse(result.data));
    } else {
      setProblem(problemText(result));
    }
  }

  return (
    <Form
      aria-label={t('settings')}
      className="flex flex-col gap-4"
      validationBehavior="aria"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <Switch isSelected={isOpen} onChange={setOpen}>
        <Switch.Content>
          <Switch.Control>
            <Switch.Thumb />
          </Switch.Control>
          <Label>{t('open')}</Label>
        </Switch.Content>
        <Description>{t('openHint')}</Description>
      </Switch>
      <TextField
        isInvalid={isStreamBad}
        maxLength={STREAM_URL_MAX_LENGTH}
        value={stream}
        onChange={setStream}
      >
        <Label>{t('stream')}</Label>
        <Input inputMode="url" placeholder="https://www.youtube.com/live/…" type="url" />
        <Description>{t('streamHint')}</Description>
        <FieldError>{t('streamError')}</FieldError>
      </TextField>
      <TextField maxLength={SAGUN_NOTE_MAX_LENGTH} value={note} onChange={setNote}>
        <Label>{t('sagunNote')}</Label>
        <TextArea rows={4} />
        <Description>{t('sagunNoteHint')}</Description>
      </TextField>
      {problem && <Problem message={problem} />}
      <div className="flex flex-wrap items-center gap-3">
        <Button isPending={isPending} type="submit">
          {t('save')}
        </Button>
        {said && (
          <span className="text-sm text-muted" role="status">
            {said}
          </span>
        )}
      </div>
    </Form>
  );
}
