import { zodResolver } from '@hookform/resolvers/zod';
import { confirmPasswordSchema, totpCodeSchema } from '@mela/contracts';
import { confirm } from '@mela/native/action-menu';
import { Text } from '@mela/native/text';
import { FieldRow, FormGroup } from '@mela/native/ui/form-group';
import { Icon } from '@mela/native/ui/icon';
import { IconTile } from '@mela/native/ui/icon-tile';
import { Notice } from '@mela/native/ui/notice';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { SettingsPage } from '@mela/native/ui/settings-page';
import { usePreventRemove } from 'expo-router';
import { Button, Card } from 'heroui-native';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { FormField, Notice as Problem } from '../../shared/form-parts';

/** What turning it on hands back: the authenticator's link and the codes for a lost phone. */
export type TwoStepSetup = { totpURI: string; backupCodes: string[] };

type Answer<T> = { problem: string } | { value: T };

export type TwoStepScreenProps = {
  isEnabled: boolean;
  /** A role of theirs needs it, so turning it off asks for it again (decision 1017). */
  isRequired: boolean;
  onEnable: (password: string) => Promise<Answer<TwoStepSetup>>;
  /** Null once the code proves the app holds the key, which turns it on. */
  onVerify: (code: string) => Promise<string | null>;
  onDisable: (password: string) => Promise<string | null>;
  onNewCodes: (password: string) => Promise<Answer<string[]>>;
  onOpenAuthenticator: (totpURI: string) => void;
  onShareCodes: (codes: readonly string[]) => void;
  onDone: () => void;
};

/** Where the page is: what it is, asking for the password before a change, setting up, the codes. */
type Step =
  | { name: 'home' }
  | { name: 'password'; purpose: 'enable' | 'disable' | 'codes' }
  | { name: 'scan'; setup: TwoStepSetup }
  | { name: 'codes'; codes: readonly string[] };

/** The key inside the authenticator's link, in fours as an app shows one to type. */
function keyOf(totpURI: string): string {
  const secret = /[?&]secret=([^&]+)/.exec(totpURI)?.[1] ?? '';

  return (secret.match(/.{1,4}/g) ?? []).join(' ');
}

/**
 * Settings › Security › Two-step verification (decision 1017), as the dashboard sets it up, on a
 * phone: the authenticator is on the same phone, so rather than a QR code to scan, its link opens
 * the app (iOS's own Passwords takes it too), the key is there to type, and the six digits it
 * shows turn it on. The backup codes then go to the share sheet, to Notes or a password manager.
 * Every change asks for the password first. Its fields are rows of groups (decision 1080).
 */
export function TwoStepScreen(props: TwoStepScreenProps) {
  const [step, setStep] = useState<Step>({ name: 'home' });

  return (
    <SettingsPage>
      {step.name === 'home' && (
        <Home
          {...props}
          onStart={(purpose) => {
            setStep({ name: 'password', purpose });
          }}
        />
      )}
      {step.name === 'password' && (
        <PasswordStep
          onConfirm={async (password) => {
            if (step.purpose === 'disable') {
              const problem = await props.onDisable(password);

              if (problem === null) {
                props.onDone();
              }

              return problem;
            }

            const answer =
              step.purpose === 'enable'
                ? await props.onEnable(password)
                : await props.onNewCodes(password);

            if ('problem' in answer) {
              return answer.problem;
            }

            setStep(
              'totpURI' in answer.value
                ? { name: 'scan', setup: answer.value }
                : { name: 'codes', codes: answer.value },
            );

            return null;
          }}
          purpose={step.purpose}
        />
      )}
      {step.name === 'scan' && (
        <ScanStep
          onOpenAuthenticator={props.onOpenAuthenticator}
          onVerify={async (code) => {
            const problem = await props.onVerify(code);

            if (problem === null) {
              setStep({ name: 'codes', codes: step.setup.backupCodes });
            }

            return problem;
          }}
          setup={step.setup}
        />
      )}
      {step.name === 'codes' && (
        <CodesStep codes={step.codes} onDone={props.onDone} onShare={props.onShareCodes} />
      )}
    </SettingsPage>
  );
}

type HomeProps = TwoStepScreenProps & {
  onStart: (purpose: 'enable' | 'disable' | 'codes') => void;
};

/** How it stands, and what can be done: set it up, or make new codes and turn it off. */
function Home({ isEnabled, isRequired, onStart }: HomeProps) {
  const t = useTranslations('security.twoFactor');

  if (!isEnabled) {
    return (
      <View className="gap-5">
        <Notice
          description={isRequired ? t('introRequired') : t('needsApp')}
          icon="shield"
          title={t('description')}
          tone={isRequired ? 'warning' : 'accent'}
        />
        <Button
          onPress={() => {
            onStart('enable');
          }}
        >
          <Icon name="shield" size={17} tone="accent-foreground" />
          <Button.Label>{t('setUp')}</Button.Label>
        </Button>
      </View>
    );
  }

  return (
    <Section footer={isRequired ? t('enabledRequired') : t('description')} title={t('turnedOn')}>
      <ListCard inset="leading" look="inset">
        <ListRow
          leading={<IconTile name="key" />}
          onPress={() => {
            onStart('codes');
          }}
          title={t('newCodes')}
        />
        <ListRow
          isDestructive
          leading={<IconTile name="close" tone="danger" />}
          onPress={() => {
            onStart('disable');
          }}
          title={t('turnOff')}
        />
      </ListCard>
    </Section>
  );
}

const PASSWORD_RESOLVER = zodResolver(confirmPasswordSchema);

type PasswordStepProps = {
  purpose: 'enable' | 'disable' | 'codes';
  onConfirm: (password: string) => Promise<string | null>;
};

/** The password, so nobody holding an unlocked phone can change how the account signs in. */
function PasswordStep({ purpose, onConfirm }: PasswordStepProps) {
  const t = useTranslations('security.twoFactor');
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm({
    resolver: PASSWORD_RESOLVER,
    defaultValues: { password: '' },
  });
  const submit = handleSubmit(async ({ password }) => {
    setProblem(null);
    setProblem(await onConfirm(password));
  });
  const label = { enable: t('continue'), disable: t('turnOff'), codes: t('makeCodes') }[purpose];

  return (
    <View className="gap-5">
      {problem !== null && <Problem status="danger" title={problem} />}
      <FormGroup footer={t('passwordHint')}>
        <FormField
          autoFocus
          control={control}
          kind="password"
          label={t('passwordLabel')}
          name="password"
          onReturn={{ send: () => void submit() }}
        />
      </FormGroup>
      <Button
        isDisabled={formState.isSubmitting}
        onPress={() => {
          void submit();
        }}
        variant={purpose === 'disable' ? 'danger' : 'primary'}
      >
        {label}
      </Button>
    </View>
  );
}

const CODE_RESOLVER = zodResolver(totpCodeSchema);

type ScanStepProps = {
  setup: TwoStepSetup;
  onOpenAuthenticator: (totpURI: string) => void;
  onVerify: (code: string) => Promise<string | null>;
};

/** Mela into the authenticator, by its link or its key, then the six digits it shows back. */
function ScanStep({ setup, onOpenAuthenticator, onVerify }: ScanStepProps) {
  const t = useTranslations('security.scan');
  const words = useTranslations('securityApp');
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm({
    resolver: CODE_RESOLVER,
    defaultValues: { code: '' },
  });
  const submit = handleSubmit(async ({ code }) => {
    setProblem(null);
    setProblem(await onVerify(code));
  });

  return (
    <View className="gap-5">
      <Section footer={words('openNote')} title={words('addTitle')}>
        <Button
          onPress={() => {
            onOpenAuthenticator(setup.totpURI);
          }}
          variant="secondary"
        >
          <Icon name="link" size={17} tone="accent-soft-foreground" />
          <Button.Label>{words('openInApp')}</Button.Label>
        </Button>
        <FormGroup>
          <FieldRow isStacked label={t('key')}>
            <Text
              className="pb-1 text-base font-medium tracking-wider tabular-nums text-foreground"
              selectable
            >
              {keyOf(setup.totpURI)}
            </Text>
          </FieldRow>
        </FormGroup>
      </Section>
      <View className="gap-5">
        {problem !== null && <Problem status="danger" title={problem} />}
        <FormGroup footer={t('step3')}>
          <FormField
            control={control}
            kind="code"
            label={t('codeLabel')}
            name="code"
            onReturn={{ send: () => void submit() }}
            placeholder="123 456"
          />
        </FormGroup>
        <Button
          isDisabled={formState.isSubmitting}
          onPress={() => {
            void submit();
          }}
        >
          {t('submit')}
        </Button>
      </View>
    </View>
  );
}

type CodesStepProps = {
  codes: readonly string[];
  onShare: (codes: readonly string[]) => void;
  onDone: () => void;
};

/**
 * Asks before leaving the backup codes by a swipe, the back button or Android's back key (decision
 * 1063): they are shown once, and a swipe used to take them with no word.
 */
function useKeepCodesUntilSaved(): () => void {
  const t = useTranslations('securityApp');
  const release = useRef<() => void>(() => undefined);
  const letGo = usePreventRemove(true, ({ repeat }) => {
    confirm({
      title: t('leaveCodesTitle'),
      message: t('leaveCodesBody'),
      yes: t('leaveCodes'),
      no: t('stayOnCodes'),
      onYes: () => {
        release.current();
        repeat();
      },
    });
  });

  useEffect(() => {
    release.current = letGo;
  }, [letGo]);

  return letGo;
}

/** The backup codes, shown once, two to a line, to share somewhere safe before leaving. */
function CodesStep({ codes, onShare, onDone }: CodesStepProps) {
  const t = useTranslations('security.backup');
  const words = useTranslations('securityApp');

  const letGo = useKeepCodesUntilSaved();

  return (
    <Section footer={t('intro')} title={words('codesTitle')}>
      <Card className="flex-row flex-wrap gap-y-2.5 p-4">
        {codes.map((code) => (
          <Text
            className="w-1/2 text-center text-base font-medium tracking-wider tabular-nums text-foreground"
            key={code}
            selectable
          >
            {code}
          </Text>
        ))}
      </Card>
      <View className="gap-3 pt-2">
        <Button
          onPress={() => {
            onShare(codes);
          }}
          variant="secondary"
        >
          <Icon name="share" size={17} tone="accent-soft-foreground" />
          <Button.Label>{words('shareCodes')}</Button.Label>
        </Button>
        <Button
          onPress={() => {
            letGo();
            onDone();
          }}
        >
          {t('saved')}
        </Button>
      </View>
    </Section>
  );
}
